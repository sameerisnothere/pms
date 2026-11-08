import { useState } from "react";
import {
  ActionIcon,
  Badge,
  Button,
  Checkbox,
  Group,
  Loader,
  Modal,
  Paper,
  SegmentedControl,
  Select,
  Stack,
  Table,
  Text,
  Textarea,
  TextInput,
} from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { IconPlus, IconTrash } from "@tabler/icons-react";
import dayjs from "dayjs";
import { useTranslation } from "react-i18next";
import { useInvestigationMutations, useInvestigations, useLabTests, useVisits } from "../hooks/queries.js";

const SECTIONS = ["radiology", "lab"];
const FLAGS = ["normal", "high", "low", "abnormal", "critical"];
const FLAG_COLOR = { normal: "teal", high: "red", low: "orange", abnormal: "orange", critical: "red" };
const OTHER_TEST = "__other__";

function InvestigationRow({ row, onEnterResult, onDelete, onOpenVisit }) {
  const { t } = useTranslation();
  const pending = !row.result_id;
  const value = row.result_numeric ?? row.result_text;
  return (
    <Table.Tr>
      <Table.Td style={{ whiteSpace: "nowrap" }}>
        {onOpenVisit && row.visit_id ? (
          <Text
            component="button"
            type="button"
            size="sm"
            c="brand"
            bg="transparent"
            bd={0}
            p={0}
            style={{ cursor: "pointer" }}
            onClick={() => onOpenVisit(row.visit_id)}
          >
            {dayjs(row.result_date ?? row.order_date).format("DD MMM YYYY")}
          </Text>
        ) : (
          dayjs(row.result_date ?? row.order_date).format("DD MMM YYYY")
        )}
      </Table.Td>
      <Table.Td>
        <Text size="sm" fw={500}>
          {row.test_name}
        </Text>
      </Table.Td>
      <Table.Td style={{ whiteSpace: "pre-wrap" }}>
        {pending ? (
          <Button size="compact-xs" variant="light" onClick={() => onEnterResult(row)}>
            {t("investigations.enterResult")}
          </Button>
        ) : (
          <Text size="sm" className={row.result_numeric !== null ? "mono-num" : undefined} span>
            {value}
            {row.unit ? ` ${row.unit}` : ""}
          </Text>
        )}
        {row.comments && (
          <Text size="xs" c="dimmed">
            {row.comments}
          </Text>
        )}
      </Table.Td>
      <Table.Td>{row.reference_range || "—"}</Table.Td>
      <Table.Td>
        {pending ? (
          <Badge size="sm" variant="light" color="gray">
            {t("investigations.pending")}
          </Badge>
        ) : row.flag ? (
          <Badge size="sm" variant="light" color={FLAG_COLOR[row.flag] || "gray"}>
            {t(`enums.flag.${row.flag}`, row.flag)}
          </Badge>
        ) : (
          "—"
        )}
      </Table.Td>
      <Table.Td w={40}>
        <ActionIcon variant="subtle" color="red" aria-label={t("common.delete")} onClick={() => onDelete(row)}>
          <IconTrash size={16} />
        </ActionIcon>
      </Table.Td>
    </Table.Tr>
  );
}

// The Radiology and Lab headings, each with its own table.
export function InvestigationSections({ rows, patientId, onOpenVisit }) {
  const { t } = useTranslation();
  const { remove } = useInvestigationMutations(patientId);
  const [entering, setEntering] = useState(null);

  function confirmDelete(row) {
    modals.openConfirmModal({
      title: t("common.delete"),
      children: <Text size="sm">{t("investigations.deleteConfirm", { name: row.test_name })}</Text>,
      labels: { confirm: t("common.delete"), cancel: t("common.cancel") },
      confirmProps: { color: "red" },
      onConfirm: () =>
        remove.mutate(row.order_id, {
          onError: (err) => notifications.show({ color: "red", title: t("common.error"), message: err.message }),
        }),
    });
  }

  return (
    <Stack gap="lg">
      {SECTIONS.map((section) => {
        const sectionRows = rows.filter((r) => r.section === section);
        return (
          <div key={section}>
            <Text fw={600} mb="xs">
              {t(`investigations.${section}`)}
            </Text>
            {sectionRows.length ? (
              <Table.ScrollContainer minWidth={560}>
                <Table verticalSpacing="xs">
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>{t("investigations.date")}</Table.Th>
                      <Table.Th>{t("investigations.test")}</Table.Th>
                      <Table.Th>{t(section === "radiology" ? "investigations.report" : "investigations.result")}</Table.Th>
                      <Table.Th>{t("investigations.reference")}</Table.Th>
                      <Table.Th>{t("investigations.flag")}</Table.Th>
                      <Table.Th />
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {sectionRows.map((row) => (
                      <InvestigationRow
                        key={row.item_id}
                        row={row}
                        onEnterResult={setEntering}
                        onDelete={confirmDelete}
                        onOpenVisit={onOpenVisit}
                      />
                    ))}
                  </Table.Tbody>
                </Table>
              </Table.ScrollContainer>
            ) : (
              <Text size="sm" c="dimmed">
                {t("investigations.none")}
              </Text>
            )}
          </div>
        );
      })}
      {entering && (
        <InvestigationModal opened patientId={patientId} pendingRow={entering} onClose={() => setEntering(null)} />
      )}
    </Stack>
  );
}

// Adds an investigation, or with `pendingRow` enters the report for one already
// ordered. `visitId` locks it to a visit; otherwise the user picks one.
export function InvestigationModal({ opened, onClose, patientId, visitId, pendingRow }) {
  const { t } = useTranslation();
  const { data: tests = [] } = useLabTests();
  const { data: visits = [] } = useVisits(patientId, { enabled: !visitId && !pendingRow });
  const { create, addResult } = useInvestigationMutations(patientId);

  const [section, setSection] = useState(pendingRow?.section ?? "lab");
  const [testId, setTestId] = useState("");
  const [otherName, setOtherName] = useState("");
  const [chosenVisit, setChosenVisit] = useState(null);
  const [resultReady, setResultReady] = useState(true);
  const [result, setResult] = useState("");
  const [flag, setFlag] = useState("");
  const [resultDate, setResultDate] = useState(dayjs().format("YYYY-MM-DD"));
  const [comments, setComments] = useState("");
  const [showErrors, setShowErrors] = useState(false);

  const targetVisit = visitId ?? chosenVisit ?? (visits[0] ? String(visits[0].id) : null);
  const isOther = testId === OTHER_TEST;
  const needsResult = !!pendingRow || resultReady;
  const testChosen = !!pendingRow || (isOther ? !!otherName.trim() : !!testId);
  const valid = testChosen && (!!pendingRow || !!targetVisit) && (!needsResult || !!result.trim());

  const testOptions = [
    ...tests.filter((x) => x.section === section).map((x) => ({ value: String(x.id), label: x.name })),
    { value: OTHER_TEST, label: t("investigations.otherTest") },
  ];
  const visitOptions = visits.map((v) => ({
    value: String(v.id),
    label: `${dayjs(v.visit_date).format("DD MMM YYYY")} · ${t(`enums.visitType.${v.visit_type}`, v.visit_type)}`,
  }));
  const flagOptions = FLAGS.map((v) => ({ value: v, label: t(`enums.flag.${v}`, v) }));
  const saving = create.isPending || addResult.isPending;

  async function submit(e) {
    e.preventDefault();
    setShowErrors(true);
    if (!valid) return;
    const resultFields = needsResult
      ? { result, flag: flag || null, comments: comments || null, result_date: resultDate || null }
      : {};
    try {
      if (pendingRow) {
        await addResult.mutateAsync({ itemId: pendingRow.item_id, data: resultFields });
      } else {
        await create.mutateAsync({
          patient_id: Number(patientId),
          visit_id: Number(targetVisit),
          ...(isOther ? { new_test: { name: otherName.trim(), section } } : { lab_test_id: Number(testId) }),
          ...resultFields,
        });
      }
      notifications.show({ color: "teal", message: t("investigations.saved") });
      onClose();
    } catch (err) {
      notifications.show({ color: "red", title: t("common.error"), message: err.message });
    }
  }

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={pendingRow ? pendingRow.test_name : t("investigations.add")}
      size="lg"
    >
      <form onSubmit={submit} noValidate>
        <Stack gap="md">
          {!pendingRow && (
            <>
              <SegmentedControl
                value={section}
                onChange={(v) => {
                  setSection(v);
                  setTestId("");
                }}
                data={SECTIONS.map((s) => ({ value: s, label: t(`investigations.${s}`) }))}
              />
              {!visitId && (
                <Select
                  label={t("investigations.visit")}
                  data={visitOptions}
                  value={targetVisit}
                  allowDeselect={false}
                  onChange={setChosenVisit}
                  error={showErrors && !targetVisit ? t("investigations.noVisits") : undefined}
                />
              )}
              <Select
                label={t("investigations.test")}
                searchable
                data={testOptions}
                value={testId}
                onChange={(v) => setTestId(v ?? "")}
                error={showErrors && !testId ? t("form.required") : undefined}
              />
              {isOther && (
                <TextInput
                  label={t("investigations.testName")}
                  value={otherName}
                  onChange={(e) => setOtherName(e.currentTarget.value)}
                  error={showErrors && !otherName.trim() ? t("form.required") : undefined}
                />
              )}
              <Checkbox
                label={t("investigations.resultReady")}
                checked={resultReady}
                onChange={(e) => setResultReady(e.currentTarget.checked)}
              />
            </>
          )}

          {needsResult && (
            <>
              {section === "radiology" ? (
                <Textarea
                  label={t("investigations.report")}
                  autosize
                  minRows={4}
                  value={result}
                  onChange={(e) => setResult(e.currentTarget.value)}
                  error={showErrors && !result.trim() ? t("form.required") : undefined}
                />
              ) : (
                <TextInput
                  label={t("investigations.result")}
                  value={result}
                  onChange={(e) => setResult(e.currentTarget.value)}
                  error={showErrors && !result.trim() ? t("form.required") : undefined}
                />
              )}
              <Group grow>
                <Select
                  label={t("investigations.flag")}
                  placeholder={t("investigations.flagAuto")}
                  clearable
                  data={flagOptions}
                  value={flag}
                  onChange={(v) => setFlag(v ?? "")}
                />
                <TextInput
                  label={t("investigations.date")}
                  type="date"
                  value={resultDate}
                  onChange={(e) => setResultDate(e.currentTarget.value)}
                />
              </Group>
              <Textarea
                label={t("investigations.comments")}
                autosize
                minRows={2}
                value={comments}
                onChange={(e) => setComments(e.currentTarget.value)}
              />
            </>
          )}

          <Group justify="flex-end">
            <Button variant="default" type="button" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" loading={saving}>
              {t("common.save")}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

export function InvestigationsPanel({ patientId, onOpenVisit }) {
  const { t } = useTranslation();
  const { data = [], isLoading } = useInvestigations(patientId);
  const [adding, setAdding] = useState(false);
  return (
    <Paper withBorder radius="lg" p="lg">
      <Group justify="space-between" mb="md">
        <Text fw={600}>{t("investigations.title")}</Text>
        <Button size="compact-sm" variant="light" leftSection={<IconPlus size={14} />} onClick={() => setAdding(true)}>
          {t("investigations.add")}
        </Button>
      </Group>
      {isLoading ? <Loader size="sm" /> : <InvestigationSections rows={data} patientId={patientId} onOpenVisit={onOpenVisit} />}
      {adding && <InvestigationModal opened patientId={patientId} onClose={() => setAdding(false)} />}
    </Paper>
  );
}
