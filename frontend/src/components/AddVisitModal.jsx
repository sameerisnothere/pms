import { useState } from "react";
import { Modal, Stack, Select, Textarea, TextInput, Group, Button } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";
import { useSaveVisit } from "../hooks/queries.js";
import { useAuth } from "../auth/AuthContext.jsx";

const orEmpty = (v) => v ?? "";

// With `visit`, fills in that existing visit (such as the one the assistant
// created at check-in) instead of adding another to the timeline.
export default function AddVisitModal({ opened, onClose, patientId, visit }) {
  const { user } = useAuth();
  const { t } = useTranslation();
  const saveVisit = useSaveVisit(patientId);
  const visitTypeData = ["consultation", "follow_up", "procedure", "emergency"].map((v) => ({
    value: v,
    label: t(`enums.visitType.${v}`, v),
  }));
  const [form, setForm] = useState({
    visit_type: visit?.visit_type ?? "consultation",
    chief_complaint: orEmpty(visit?.chief_complaint),
    history_present_illness: orEmpty(visit?.history_present_illness),
    examination_findings: orEmpty(visit?.examination_findings),
    treatment_plan: orEmpty(visit?.treatment_plan),
    follow_up_date: orEmpty(visit?.follow_up_date).slice(0, 10),
  });
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e) {
    e.preventDefault();
    try {
      const fields = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v === "" ? null : v]));
      const data = visit ? fields : { patient_id: patientId, doctor_id: user.id, ...fields };
      await saveVisit.mutateAsync({ id: visit?.id, data });
      notifications.show({ color: "teal", message: t("visitModal.saved") });
      onClose();
    } catch (err) {
      notifications.show({ color: "red", title: t("common.error"), message: err.message });
    }
  }

  return (
    <Modal opened={opened} onClose={onClose} title={t("visitModal.title")} size="lg">
      <form onSubmit={submit}>
        <Stack gap="md">
          <Select
            label={t("visitModal.type")}
            data={visitTypeData}
            value={form.visit_type}
            allowDeselect={false}
            onChange={set("visit_type")}
          />
          <Textarea label={t("visitModal.chiefComplaint")} autosize minRows={2} value={form.chief_complaint} onChange={(e) => set("chief_complaint")(e.currentTarget.value)} />
          <Textarea label={t("visitModal.hpi")} autosize minRows={2} value={form.history_present_illness} onChange={(e) => set("history_present_illness")(e.currentTarget.value)} />
          <Textarea label={t("visitModal.exam")} autosize minRows={2} value={form.examination_findings} onChange={(e) => set("examination_findings")(e.currentTarget.value)} />
          <Textarea label={t("visitModal.plan")} autosize minRows={2} value={form.treatment_plan} onChange={(e) => set("treatment_plan")(e.currentTarget.value)} />
          <TextInput label={t("visitModal.followUpDate")} type="date" value={form.follow_up_date} onChange={(e) => set("follow_up_date")(e.currentTarget.value)} />
          <Group justify="flex-end">
            <Button variant="default" type="button" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" loading={saveVisit.isPending}>
              {t("visitModal.save")}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
