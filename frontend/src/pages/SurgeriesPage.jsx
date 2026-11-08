import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Alert, Anchor, Badge, Button, Center, Group, Loader, Paper, SegmentedControl, Stack, Text, Title } from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { IconAlertCircle, IconPlus } from "@tabler/icons-react";
import dayjs from "dayjs";
import { useTranslation } from "react-i18next";
import { useAuth } from "../auth/AuthContext.jsx";
import { useSurgeries, useSurgeryMutations } from "../hooks/queries.js";
import SurgeryModal from "../components/SurgeryModal.jsx";

const OPEN_STATUSES = ["scheduled", "confirmed", "checked_in"];
const STATUS_COLOR = { scheduled: "blue", confirmed: "teal", checked_in: "grape", completed: "green", cancelled: "red" };
const NEXT_STATUS = { scheduled: "confirmed", confirmed: "checked_in" };

// Surgery risk factors worth seeing at a glance; only positives are shown.
function RiskBadges({ surgery }) {
  const { t } = useTranslation();
  const risks = [
    surgery.has_allergies && "allergies",
    surgery.has_htn && "htn",
    surgery.has_dm && "dm",
    surgery.has_ihd && "ihd",
  ].filter(Boolean);
  return risks.map((key) => (
    <Badge key={key} size="sm" color="red">
      {t(`intake.short.${key}`)}
    </Badge>
  ));
}

function dayHeading(date, t) {
  const today = dayjs().startOf("day");
  if (date.isBefore(today)) return `${t("surgery.overdue")} · ${date.format("ddd, DD MMM YYYY")}`;
  if (date.isSame(today)) return t("surgery.today");
  if (date.isSame(today.add(1, "day"))) return t("surgery.tomorrow");
  return date.format("ddd, DD MMM YYYY");
}

function SurgeryCard({ surgery, onEdit }) {
  const { t } = useTranslation();
  const { can } = useAuth();
  const navigate = useNavigate();
  const { update, cancel, complete } = useSurgeryMutations();
  const isOpen = OPEN_STATUSES.includes(surgery.status);
  const next = NEXT_STATUS[surgery.status];
  const name = `${surgery.first_name} ${surgery.last_name}`;
  const onError = (err) => notifications.show({ color: "red", title: t("common.error"), message: err.message });

  function confirm(titleKey, messageKey, color, mutation) {
    modals.openConfirmModal({
      title: t(titleKey),
      children: <Text size="sm">{t(messageKey, { name, procedure: surgery.procedure })}</Text>,
      labels: { confirm: t(titleKey), cancel: t("surgery.keep") },
      confirmProps: { color },
      onConfirm: () => mutation.mutate(surgery.id, { onError }),
    });
  }

  const details = [
    surgery.side && t(`enums.side.${surgery.side}`, surgery.side),
    surgery.anesthesia && t(`enums.anesthesia.${surgery.anesthesia}`, surgery.anesthesia),
    surgery.hospital,
    `${surgery.duration_min} ${t("surgery.minutes")}`,
  ].filter(Boolean);

  return (
    <Paper withBorder radius="md" p="md">
      <Group justify="space-between" align="flex-start" wrap="wrap">
        <div>
          <Group gap="xs">
            <Badge variant="filled" color="brand" className="mono-num">
              {dayjs(surgery.scheduled_at).format("HH:mm")}
            </Badge>
            <Text fw={600}>{surgery.procedure}</Text>
            <Badge variant="light" color={STATUS_COLOR[surgery.status] || "gray"}>
              {t(`enums.apptStatus.${surgery.status}`, surgery.status)}
            </Badge>
          </Group>
          <Group gap="xs" mt={6}>
            <Anchor size="sm" onClick={() => navigate(`/patients/${surgery.patient_id}`)}>
              {name}
            </Anchor>
            <Text size="xs" c="dimmed" ff="monospace">
              {surgery.mrn}
            </Text>
            <RiskBadges surgery={surgery} />
          </Group>
          <Text size="xs" c="dimmed" mt={6}>
            {details.join(" · ")}
          </Text>
          {surgery.admission_at && (
            <Text size="xs" c="dimmed">
              {t("surgery.admission")}: {dayjs(surgery.admission_at).format("DD MMM, HH:mm")}
            </Text>
          )}
          {surgery.pre_op_notes && (
            <Text size="sm" mt={6} style={{ whiteSpace: "pre-wrap" }}>
              {surgery.pre_op_notes}
            </Text>
          )}
        </div>
        {isOpen && (
          <Group gap="xs">
            {next && (
              <Button
                size="compact-sm"
                variant="light"
                loading={update.isPending}
                onClick={() => update.mutate({ id: surgery.id, data: { status: next } }, { onError })}
              >
                {t(`surgery.moveTo.${next}`)}
              </Button>
            )}
            <Button size="compact-sm" variant="default" onClick={() => onEdit(surgery)}>
              {t("common.edit")}
            </Button>
            {can("records.manage") && (
              <Button size="compact-sm" color="green" variant="light" onClick={() => confirm("surgery.complete", "surgery.completeConfirm", "green", complete)}>
                {t("surgery.complete")}
              </Button>
            )}
            {can("surgeries.cancel") && (
              <Button size="compact-sm" color="red" variant="subtle" onClick={() => confirm("surgery.cancel", "surgery.cancelConfirm", "red", cancel)}>
                {t("surgery.cancel")}
              </Button>
            )}
          </Group>
        )}
      </Group>
    </Paper>
  );
}

export default function SurgeriesPage() {
  const { t } = useTranslation();
  const { data = [], isLoading, isError, error } = useSurgeries();
  const [view, setView] = useState("open");
  const [editor, setEditor] = useState(null);

  // Open surgeries read soonest-first; past ones read most-recent-first.
  const visible =
    view === "open"
      ? data.filter((s) => OPEN_STATUSES.includes(s.status))
      : data.filter((s) => !OPEN_STATUSES.includes(s.status)).reverse();

  const days = [];
  for (const surgery of visible) {
    const key = dayjs(surgery.scheduled_at).format("YYYY-MM-DD");
    const last = days[days.length - 1];
    if (last?.key === key) last.surgeries.push(surgery);
    else days.push({ key, surgeries: [surgery] });
  }

  return (
    <>
      <Group justify="space-between" mb="lg" wrap="nowrap">
        <Title order={2}>{t("surgery.title")}</Title>
        <Button leftSection={<IconPlus size={18} />} onClick={() => setEditor({})}>
          {t("surgery.schedule")}
        </Button>
      </Group>

      <SegmentedControl
        mb="lg"
        value={view}
        onChange={setView}
        data={[
          { value: "open", label: t("surgery.upcoming") },
          { value: "past", label: t("surgery.past") },
        ]}
      />

      {isError && (
        <Alert color="red" icon={<IconAlertCircle size={18} />} mb="md">
          {error.message}
        </Alert>
      )}

      {isLoading ? (
        <Center py="xl">
          <Loader color="brand" />
        </Center>
      ) : days.length ? (
        <Stack gap="lg">
          {days.map((day) => (
            <div key={day.key}>
              <Text fw={700} mb="xs">
                {view === "open" ? dayHeading(dayjs(day.key), t) : dayjs(day.key).format("ddd, DD MMM YYYY")}
              </Text>
              <Stack gap="sm">
                {day.surgeries.map((s) => (
                  <SurgeryCard key={s.id} surgery={s} onEdit={(surgery) => setEditor({ surgery })} />
                ))}
              </Stack>
            </div>
          ))}
        </Stack>
      ) : (
        <Text c="dimmed" ta="center" py="xl">
          {t("surgery.none")}
        </Text>
      )}

      {editor && <SurgeryModal opened surgery={editor.surgery} onClose={() => setEditor(null)} />}
    </>
  );
}
