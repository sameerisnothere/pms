import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Title,
  Text,
  Group,
  Stack,
  Paper,
  Tabs,
  Badge,
  Button,
  SimpleGrid,
  Avatar,
  Anchor,
  Loader,
  Center,
  Alert,
  Timeline,
  Table,
} from "@mantine/core";
import {
  IconArrowLeft,
  IconUser,
  IconClipboardHeart,
  IconHeartbeat,
  IconFlask,
  IconPlus,
  IconPencil,
  IconAlertCircle,
} from "@tabler/icons-react";
import { notifications } from "@mantine/notifications";
import dayjs from "dayjs";
import { useTranslation } from "react-i18next";
import {
  usePatient,
  useVisits,
  useLabResults,
  useHistory,
  usePatientMutations,
} from "../hooks/queries.js";
import { useAuth } from "../auth/AuthContext.jsx";
import AddVisitModal from "../components/AddVisitModal.jsx";
import HistoryAddModal from "../components/HistoryAddModal.jsx";
import PatientFormModal from "../components/PatientFormModal.jsx";

function age(dob) {
  if (!dob) return null;
  return dayjs().diff(dayjs(dob), "year");
}

function Field({ label, value }) {
  return (
    <div>
      <Text size="xs" c="dimmed" tt="uppercase" fw={600} lts={0.4}>
        {label}
      </Text>
      <Text size="sm">{value || "—"}</Text>
    </div>
  );
}

const HISTORY_TYPES = [
  { type: "allergies", titleKey: "allergies", primary: "allergen", meta: (r, t) => [r.severity && t(`enums.severity.${r.severity}`, r.severity), r.reaction] },
  { type: "conditions", titleKey: "conditions", primary: "condition", meta: (r, t) => [r.status && t(`enums.conditionStatus.${r.status}`, r.status), r.since && dayjs(r.since).format("YYYY")] },
  { type: "surgical", titleKey: "surgical", primary: "procedure", meta: (r) => [r.performed_on && dayjs(r.performed_on).format("DD MMM YYYY"), r.hospital] },
  { type: "family", titleKey: "family", primary: "condition", meta: (r) => [r.relation, r.notes] },
];

function HistorySection({ type, titleKey, primary, meta, patientId, onAdd }) {
  const { t } = useTranslation();
  const { data = [], isLoading } = useHistory(type, patientId);
  return (
    <Paper withBorder radius="lg" p="lg">
      <Group justify="space-between" mb="sm">
        <Text fw={600}>{t(`detail.history.${titleKey}`)}</Text>
        <Button size="compact-sm" variant="light" leftSection={<IconPlus size={14} />} onClick={() => onAdd(type)}>
          {t("common.add")}
        </Button>
      </Group>
      {isLoading ? (
        <Loader size="sm" />
      ) : data.length ? (
        <Stack gap="xs">
          {data.map((r) => (
            <Group key={r.id} gap="xs" wrap="nowrap">
              <Text size="sm" fw={500}>
                {r[primary]}
              </Text>
              <Text size="xs" c="dimmed">
                {meta(r, t).filter(Boolean).join(" · ")}
              </Text>
            </Group>
          ))}
        </Stack>
      ) : (
        <Text size="sm" c="dimmed">
          {t("common.none")}
        </Text>
      )}
    </Paper>
  );
}

export default function PatientDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { can } = useAuth();
  const { t } = useTranslation();
  const { data: p, isLoading, isError, error } = usePatient(id);
  const { update } = usePatientMutations();

  const [visitOpen, setVisitOpen] = useState(false);
  const [historyType, setHistoryType] = useState(null);
  const [editOpen, setEditOpen] = useState(false);

  async function handleEditSave(data) {
    try {
      await update.mutateAsync({ id, data });
      notifications.show({ color: "teal", message: t("patients.updated") });
      setEditOpen(false);
    } catch (err) {
      notifications.show({ color: "red", title: t("common.error"), message: err.message });
      throw err;
    }
  }

  if (isLoading) {
    return (
      <Center py="xl">
        <Loader color="brand" />
      </Center>
    );
  }
  if (isError) {
    return (
      <Alert color="red" icon={<IconAlertCircle size={18} />} title={t("detail.loadError")}>
        {error.message}
      </Alert>
    );
  }

  return (
    <Stack gap="lg">
      <Group justify="space-between">
        <Anchor onClick={() => navigate("/patients")} size="sm">
          <Group gap={4}>
            <IconArrowLeft size={16} /> {t("detail.back")}
          </Group>
        </Anchor>
        {can("patients.update") && (
          <Button
            variant="light"
            size="compact-sm"
            leftSection={<IconPencil size={14} />}
            onClick={() => setEditOpen(true)}
          >
            {t("detail.edit")}
          </Button>
        )}
      </Group>

      <Paper withBorder radius="lg" p="lg">
        <Group justify="space-between" wrap="wrap">
          <Group>
            <Avatar color="brand" radius="xl" size={56}>
              {p.first_name?.[0]}
              {p.last_name?.[0]}
            </Avatar>
            <div>
              <Title order={3}>
                {p.first_name} {p.last_name}
              </Title>
              <Group gap="xs" mt={4}>
                <Badge variant="light" color="brand" ff="monospace">
                  {p.mrn}
                </Badge>
                {p.gender && <Badge variant="light">{t(`enums.gender.${p.gender}`, p.gender)}</Badge>}
                {age(p.date_of_birth) != null && <Badge variant="light" color="gray">{t("detail.years", { count: age(p.date_of_birth) })}</Badge>}
                {p.blood_group && <Badge variant="light" color="red">{p.blood_group}</Badge>}
              </Group>
            </div>
          </Group>
          <Stack gap={2} align="flex-end">
            {p.phone && <Anchor href={`tel:${p.phone}`} size="sm">{p.phone}</Anchor>}
            {p.city && <Text size="sm" c="dimmed">{p.city}{p.province ? `, ${p.province}` : ""}</Text>}
          </Stack>
        </Group>
      </Paper>

      <Tabs defaultValue="overview" variant="outline">
        <Tabs.List>
          <Tabs.Tab value="overview" leftSection={<IconUser size={16} />}>
            {t("detail.tab.overview")}
          </Tabs.Tab>
          {can("records.manage") && (
            <>
              <Tabs.Tab value="history" leftSection={<IconClipboardHeart size={16} />}>
                {t("detail.tab.history")}
              </Tabs.Tab>
              <Tabs.Tab value="visits" leftSection={<IconHeartbeat size={16} />}>
                {t("detail.tab.visits")}
              </Tabs.Tab>
            </>
          )}
          {can("labs.manage") && (
            <Tabs.Tab value="lab" leftSection={<IconFlask size={16} />}>
              {t("detail.tab.lab")}
            </Tabs.Tab>
          )}
        </Tabs.List>

        <Tabs.Panel value="overview" pt="lg">
          <Paper withBorder radius="lg" p="lg">
            <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="lg">
              <Field label={t("detail.field.guardian")} value={p.guardian_name && `${p.guardian_relation ? t(`enums.relation.${p.guardian_relation}`, p.guardian_relation) : ""} ${p.guardian_name}`.trim()} />
              <Field label={t("detail.field.cnic")} value={p.cnic} />
              <Field label={t("detail.field.dob")} value={p.date_of_birth && dayjs(p.date_of_birth).format("DD MMM YYYY")} />
              <Field label={t("detail.field.marital")} value={p.marital_status && t(`enums.marital.${p.marital_status}`, p.marital_status)} />
              <Field label={t("detail.field.phone")} value={p.phone} />
              <Field label={t("detail.field.altPhone")} value={p.alternate_phone} />
              <Field label={t("detail.field.email")} value={p.email} />
              <Field label={t("detail.field.occupation")} value={p.occupation} />
              <Field label={t("detail.field.bloodGroup")} value={p.blood_group} />
              <Field label={t("detail.field.address")} value={p.address} />
              <Field label={t("detail.field.cityProvince")} value={[p.city, p.province && t(`enums.province.${p.province}`, p.province)].filter(Boolean).join(", ")} />
              <Field label={t("detail.field.emergency")} value={p.emergency_contact_name && `${p.emergency_contact_name} (${p.emergency_contact_phone || "—"})`} />
            </SimpleGrid>
          </Paper>
        </Tabs.Panel>

        {can("records.manage") && (
          <>
            <Tabs.Panel value="history" pt="lg">
              <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
                {HISTORY_TYPES.map((h) => (
                  <HistorySection key={h.type} {...h} patientId={id} onAdd={setHistoryType} />
                ))}
              </SimpleGrid>
            </Tabs.Panel>

            <Tabs.Panel value="visits" pt="lg">
              <VisitsPanel patientId={id} onAdd={() => setVisitOpen(true)} />
            </Tabs.Panel>
          </>
        )}

        {can("labs.manage") && (
          <Tabs.Panel value="lab" pt="lg">
            <LabPanel patientId={id} />
          </Tabs.Panel>
        )}
      </Tabs>

      {visitOpen && (
        <AddVisitModal opened={visitOpen} onClose={() => setVisitOpen(false)} patientId={id} />
      )}
      {historyType && (
        <HistoryAddModal
          opened={!!historyType}
          type={historyType}
          patientId={id}
          onClose={() => setHistoryType(null)}
        />
      )}
      {editOpen && (
        <PatientFormModal
          opened={editOpen}
          initial={p}
          onSave={handleEditSave}
          onClose={() => setEditOpen(false)}
        />
      )}
    </Stack>
  );
}

function VisitsPanel({ patientId, onAdd }) {
  const { t } = useTranslation();
  const { data = [], isLoading } = useVisits(patientId);
  return (
    <Paper withBorder radius="lg" p="lg">
      <Group justify="space-between" mb="md">
        <Text fw={600}>{t("detail.visits.title")}</Text>
        <Button size="compact-sm" variant="light" leftSection={<IconPlus size={14} />} onClick={onAdd}>
          {t("detail.visits.new")}
        </Button>
      </Group>
      {isLoading ? (
        <Loader size="sm" />
      ) : data.length ? (
        <Timeline active={data.length} bulletSize={18} lineWidth={2}>
          {data.map((v) => (
            <Timeline.Item key={v.id} title={v.chief_complaint || t(`enums.visitType.${v.visit_type}`, v.visit_type)}>
              <Text size="xs" c="dimmed">
                {dayjs(v.visit_date).format("DD MMM YYYY, HH:mm")} · {t(`enums.visitType.${v.visit_type}`, v.visit_type)}
              </Text>
              {v.treatment_plan && (
                <Text size="sm" mt={4}>
                  {v.treatment_plan}
                </Text>
              )}
              {v.follow_up_date && (
                <Badge size="xs" variant="light" mt={6}>
                  {t("detail.visits.followUp", { date: dayjs(v.follow_up_date).format("DD MMM YYYY") })}
                </Badge>
              )}
            </Timeline.Item>
          ))}
        </Timeline>
      ) : (
        <Text size="sm" c="dimmed">
          {t("detail.visits.none")}
        </Text>
      )}
    </Paper>
  );
}

const flagColor = { normal: "teal", high: "red", low: "orange", abnormal: "orange", critical: "red" };

function LabPanel({ patientId }) {
  const { t } = useTranslation();
  const { data = [], isLoading } = useLabResults(patientId);
  if (isLoading) return <Loader size="sm" />;
  return (
    <Paper withBorder radius="lg" p={0}>
      {data.length ? (
        <Table.ScrollContainer minWidth={520}>
          <Table verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t("detail.lab.date")}</Table.Th>
                <Table.Th>{t("detail.lab.result")}</Table.Th>
                <Table.Th>{t("detail.lab.unit")}</Table.Th>
                <Table.Th>{t("detail.lab.reference")}</Table.Th>
                <Table.Th>{t("detail.lab.flag")}</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {data.map((r) => (
                <Table.Tr key={r.id}>
                  <Table.Td>{dayjs(r.result_date).format("DD MMM YYYY")}</Table.Td>
                  <Table.Td className="mono-num">{r.result_numeric ?? r.result_text ?? "—"}</Table.Td>
                  <Table.Td>{r.unit || "—"}</Table.Td>
                  <Table.Td>{r.reference_range || "—"}</Table.Td>
                  <Table.Td>
                    {r.flag ? (
                      <Badge size="sm" variant="light" color={flagColor[r.flag] || "gray"}>
                        {r.flag}
                      </Badge>
                    ) : (
                      "—"
                    )}
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      ) : (
        <Text size="sm" c="dimmed" p="lg">
          {t("detail.lab.none")}
        </Text>
      )}
    </Paper>
  );
}
