import { useState } from "react";
import { Alert, Button, Group, Modal, Select, SimpleGrid, Stack, Text, Textarea, TextInput } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconAlertTriangle } from "@tabler/icons-react";
import dayjs from "dayjs";
import { useTranslation } from "react-i18next";
import { usePatients, useSurgeries, useSurgeryMutations } from "../hooks/queries.js";

const CLOSED = ["completed", "cancelled"];
const toLocalInput = (value) => (value ? dayjs(value).format("YYYY-MM-DDTHH:mm") : "");
const toIso = (value) => (value ? new Date(value).toISOString() : null);

// Other open surgeries whose time overlaps [start, start + minutes).
function findClash(surgeries, currentId, start, minutes) {
  if (!start || !(minutes > 0)) return null;
  const from = dayjs(start);
  const to = from.add(minutes, "minute");
  return surgeries.find((s) => {
    if (s.id === currentId || CLOSED.includes(s.status)) return false;
    const otherFrom = dayjs(s.scheduled_at);
    const otherTo = otherFrom.add(s.duration_min ?? 0, "minute");
    return from.isBefore(otherTo) && otherFrom.isBefore(to);
  });
}

// Books a surgery, or edits one when `surgery` is given. `patient` locks the
// patient; `visitId` records which visit the decision was made at.
export default function SurgeryModal({ opened, onClose, surgery, patient, visitId }) {
  const { t } = useTranslation();
  const { data: patients = [] } = usePatients("");
  const { data: surgeries = [] } = useSurgeries();
  const { create, update } = useSurgeryMutations();
  const [showErrors, setShowErrors] = useState(false);
  const [form, setForm] = useState({
    patient_id: surgery ? String(surgery.patient_id) : patient ? String(patient.id) : "",
    scheduled_at: toLocalInput(surgery?.scheduled_at),
    duration_min: surgery?.duration_min ?? 60,
    procedure: surgery?.procedure ?? "",
    side: surgery?.side ?? "",
    hospital: surgery?.hospital ?? "",
    anesthesia: surgery?.anesthesia ?? "",
    admission_at: toLocalInput(surgery?.admission_at),
    pre_op_notes: surgery?.pre_op_notes ?? "",
  });
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v ?? "" }));
  const onText = (k) => (e) => set(k)(e.currentTarget.value);

  const opt = (group, values) => values.map((v) => ({ value: v, label: t(`enums.${group}.${v}`, v) }));
  const patientOptions = patients.map((p) => ({
    value: String(p.id),
    label: `${p.first_name} ${p.last_name} · ${p.mrn}${p.cnic ? ` · ${p.cnic}` : ""}`,
  }));
  const clash = findClash(surgeries, surgery?.id, form.scheduled_at, Number(form.duration_min));
  const locked = !!surgery || !!patient;
  const saving = create.isPending || update.isPending;

  const required = (value) => (showErrors && !String(value).trim() ? t("form.required") : undefined);

  async function submit(e) {
    e.preventDefault();
    setShowErrors(true);
    if (!form.patient_id || !form.scheduled_at || !form.procedure.trim() || !(Number(form.duration_min) > 0)) return;
    const data = {
      scheduled_at: toIso(form.scheduled_at),
      duration_min: Number(form.duration_min),
      procedure: form.procedure.trim(),
      side: form.side || null,
      hospital: form.hospital || null,
      anesthesia: form.anesthesia || null,
      admission_at: toIso(form.admission_at),
      pre_op_notes: form.pre_op_notes || null,
    };
    try {
      if (surgery) {
        await update.mutateAsync({ id: surgery.id, data });
      } else {
        await create.mutateAsync({ ...data, patient_id: Number(form.patient_id), decided_visit_id: visitId ?? null });
      }
      notifications.show({ color: "teal", message: t("surgery.saved") });
      onClose();
    } catch (err) {
      notifications.show({ color: "red", title: t("common.error"), message: err.message });
    }
  }

  return (
    <Modal opened={opened} onClose={onClose} title={surgery ? t("surgery.editTitle") : t("surgery.schedule")} size="lg">
      <form onSubmit={submit} noValidate>
        <Stack gap="md">
          {locked ? (
            <Text fw={600}>
              {surgery ? `${surgery.first_name} ${surgery.last_name}` : `${patient.first_name} ${patient.last_name}`}
            </Text>
          ) : (
            <Select
              label={t("surgery.patient")}
              required
              searchable
              data={patientOptions}
              value={form.patient_id}
              onChange={set("patient_id")}
              error={required(form.patient_id)}
            />
          )}
          <TextInput label={t("surgery.procedure")} required value={form.procedure} onChange={onText("procedure")} error={required(form.procedure)} />
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
            <TextInput label={t("surgery.when")} type="datetime-local" required value={form.scheduled_at} onChange={onText("scheduled_at")} error={required(form.scheduled_at)} />
            <TextInput label={t("surgery.duration")} type="number" min={1} required value={form.duration_min} onChange={onText("duration_min")} error={required(form.duration_min)} />
            <Select label={t("surgery.side")} clearable data={opt("side", ["Left", "Right", "Bilateral", "Not applicable"])} value={form.side} onChange={set("side")} />
            <Select label={t("surgery.anesthesia")} clearable data={opt("anesthesia", ["General", "Spinal", "Local", "Sedation"])} value={form.anesthesia} onChange={set("anesthesia")} />
            <TextInput label={t("surgery.hospital")} value={form.hospital} onChange={onText("hospital")} />
            <TextInput label={t("surgery.admission")} type="datetime-local" value={form.admission_at} onChange={onText("admission_at")} />
          </SimpleGrid>
          <Textarea label={t("surgery.preOp")} autosize minRows={2} value={form.pre_op_notes} onChange={onText("pre_op_notes")} />

          {clash && (
            <Alert color="orange" icon={<IconAlertTriangle size={18} />} p="xs">
              {t("surgery.clash", {
                name: `${clash.first_name} ${clash.last_name}`,
                time: dayjs(clash.scheduled_at).format("DD MMM, HH:mm"),
              })}
            </Alert>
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
