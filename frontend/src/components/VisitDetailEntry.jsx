import { useState } from "react";
import { ActionIcon, Button, Divider, Group, Modal, Select, SimpleGrid, Stack, Textarea, TextInput } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconPlus, IconTrash } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { useDiagnosisMutations, usePrescriptionMutations } from "../hooks/queries.js";

export function DiagnosisModal({ opened, onClose, visitId, patientId }) {
  const { t } = useTranslation();
  const { create } = useDiagnosisMutations(patientId);
  const [form, setForm] = useState({ description: "", icd10_code: "", diagnosis_type: "provisional" });
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const types = ["provisional", "final"].map((v) => ({ value: v, label: t(`enums.diagnosisType.${v}`, v) }));

  async function submit(e) {
    e.preventDefault();
    try {
      await create.mutateAsync({
        visit_id: visitId,
        patient_id: Number(patientId),
        ...form,
        icd10_code: form.icd10_code || null,
      });
      notifications.show({ color: "teal", message: t("historyModal.saved") });
      onClose();
    } catch (err) {
      notifications.show({ color: "red", title: t("common.error"), message: err.message });
    }
  }

  return (
    <Modal opened={opened} onClose={onClose} title={t("visitDetail.addDiagnosis")}>
      <form onSubmit={submit}>
        <Stack gap="md">
          <TextInput label={t("visitDetail.diagnosis")} required value={form.description} onChange={(e) => set("description")(e.currentTarget.value)} />
          <SimpleGrid cols={2}>
            <TextInput label={t("visitDetail.icd10")} value={form.icd10_code} onChange={(e) => set("icd10_code")(e.currentTarget.value)} />
            <Select label={t("visitDetail.diagnosisType")} data={types} value={form.diagnosis_type} allowDeselect={false} onChange={set("diagnosis_type")} />
          </SimpleGrid>
          <Group justify="flex-end">
            <Button variant="default" type="button" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" loading={create.isPending}>
              {t("common.save")}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

const EMPTY_DRUG = { drug_name: "", strength: "", dosage: "", frequency: "", duration: "", instructions: "" };
const DRUG_FIELDS = ["strength", "dosage", "frequency", "duration"];

export function PrescriptionModal({ opened, onClose, visitId, patientId }) {
  const { t } = useTranslation();
  const { create } = usePrescriptionMutations(patientId);
  const [drugs, setDrugs] = useState([{ ...EMPTY_DRUG }]);
  const [notes, setNotes] = useState("");

  const setDrug = (index, field, value) =>
    setDrugs((list) => list.map((d, i) => (i === index ? { ...d, [field]: value } : d)));

  async function submit(e) {
    e.preventDefault();
    const items = drugs.filter((d) => d.drug_name.trim());
    if (!items.length) {
      notifications.show({ color: "red", title: t("common.error"), message: t("visitDetail.drugRequired") });
      return;
    }
    try {
      await create.mutateAsync({ visit_id: visitId, patient_id: Number(patientId), notes: notes || null, items });
      notifications.show({ color: "teal", message: t("historyModal.saved") });
      onClose();
    } catch (err) {
      notifications.show({ color: "red", title: t("common.error"), message: err.message });
    }
  }

  return (
    <Modal opened={opened} onClose={onClose} title={t("visitDetail.addPrescription")} size="lg">
      <form onSubmit={submit}>
        <Stack gap="md">
          {drugs.map((drug, i) => (
            <Stack key={i} gap="xs">
              {i > 0 && <Divider />}
              <Group align="flex-end" wrap="nowrap">
                <TextInput style={{ flex: 1 }} label={t("visitDetail.drug")} value={drug.drug_name} onChange={(e) => setDrug(i, "drug_name", e.currentTarget.value)} />
                {drugs.length > 1 && (
                  <ActionIcon variant="subtle" color="red" size="lg" aria-label={t("common.delete")} onClick={() => setDrugs((list) => list.filter((_, n) => n !== i))}>
                    <IconTrash size={16} />
                  </ActionIcon>
                )}
              </Group>
              <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="xs">
                {DRUG_FIELDS.map((f) => (
                  <TextInput key={f} label={t(`visitDetail.${f}`)} value={drug[f]} onChange={(e) => setDrug(i, f, e.currentTarget.value)} />
                ))}
              </SimpleGrid>
              <TextInput label={t("visitDetail.instructions")} value={drug.instructions} onChange={(e) => setDrug(i, "instructions", e.currentTarget.value)} />
            </Stack>
          ))}
          <Button variant="subtle" size="compact-sm" leftSection={<IconPlus size={14} />} style={{ alignSelf: "flex-start" }} onClick={() => setDrugs((list) => [...list, { ...EMPTY_DRUG }])}>
            {t("visitDetail.addDrug")}
          </Button>
          <Textarea label={t("historyModal.notes")} autosize minRows={2} value={notes} onChange={(e) => setNotes(e.currentTarget.value)} />
          <Group justify="flex-end">
            <Button variant="default" type="button" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" loading={create.isPending}>
              {t("common.save")}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
