import { useState } from "react";
import { Modal, TextInput, Select, Button, Group, SimpleGrid, Badge, Stack } from "@mantine/core";
import { useTranslation } from "react-i18next";

const EMPTY = {
  first_name: "",
  last_name: "",
  guardian_name: "",
  guardian_relation: "",
  cnic: "",
  date_of_birth: "",
  gender: "",
  marital_status: "",
  phone: "",
  alternate_phone: "",
  email: "",
  address: "",
  city: "",
  province: "",
  blood_group: "",
  occupation: "",
  emergency_contact_name: "",
  emergency_contact_phone: "",
};

const PROVINCES = [
  "Punjab",
  "Sindh",
  "Khyber Pakhtunkhwa",
  "Balochistan",
  "Gilgit-Baltistan",
  "Azad Jammu & Kashmir",
  "Islamabad Capital Territory",
];
const BLOOD = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

function toFormState(patient) {
  if (!patient) return EMPTY;
  return {
    ...EMPTY,
    ...patient,
    date_of_birth: patient.date_of_birth ? patient.date_of_birth.slice(0, 10) : "",
  };
}

// Small helper so <Select> null values don't crash controlled inputs.
const s = (v) => v ?? "";

export default function PatientFormModal({ opened, initial, onSave, onClose }) {
  const { t } = useTranslation();
  const [form, setForm] = useState(() => toFormState(initial));
  const [busy, setBusy] = useState(false);
  const set = (field) => (val) => setForm((f) => ({ ...f, [field]: val }));

  // Options keep their English `value` (stored in the DB) with a translated label.
  const opt = (group, values) => values.map((v) => ({ value: v, label: t(`enums.${group}.${v}`, v) }));
  const relationData = opt("relation", ["Father", "Husband", "Mother", "Guardian"]);
  const genderData = opt("gender", ["Male", "Female", "Other"]);
  const maritalData = opt("marital", ["Single", "Married", "Divorced", "Widowed"]);
  const provinceData = opt("province", PROVINCES);
  const bloodData = BLOOD.map((v) => ({ value: v, label: v }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const cleaned = Object.fromEntries(
        Object.entries(form).map(([k, v]) => [k, v === "" ? null : v])
      );
      await onSave(cleaned);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={initial ? t("form.editTitle") : t("form.addTitle")}
      size="lg"
    >
      {initial?.mrn && (
        <Badge variant="light" color="brand" mb="md" style={{ fontFamily: "var(--mantine-font-family-monospace)" }}>
          {initial.mrn}
        </Badge>
      )}

      <form onSubmit={submit}>
        <Stack gap="md">
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
            <TextInput label={t("form.firstName")} required value={form.first_name} onChange={(e) => set("first_name")(e.currentTarget.value)} />
            <TextInput label={t("form.lastName")} required value={form.last_name} onChange={(e) => set("last_name")(e.currentTarget.value)} />
            <TextInput label={t("form.guardianName")} value={s(form.guardian_name)} onChange={(e) => set("guardian_name")(e.currentTarget.value)} />
            <Select label={t("form.guardianRelation")} clearable data={relationData} value={s(form.guardian_relation)} onChange={set("guardian_relation")} />
            <TextInput label={t("form.cnic")} placeholder="35202-1234567-1" value={s(form.cnic)} onChange={(e) => set("cnic")(e.currentTarget.value)} />
            <TextInput label={t("form.dob")} type="date" value={s(form.date_of_birth)} onChange={(e) => set("date_of_birth")(e.currentTarget.value)} />
            <Select label={t("form.gender")} clearable data={genderData} value={s(form.gender)} onChange={set("gender")} />
            <Select label={t("form.maritalStatus")} clearable data={maritalData} value={s(form.marital_status)} onChange={set("marital_status")} />
            <TextInput label={t("form.phone")} placeholder="0300-1234567" value={s(form.phone)} onChange={(e) => set("phone")(e.currentTarget.value)} />
            <TextInput label={t("form.altPhone")} value={s(form.alternate_phone)} onChange={(e) => set("alternate_phone")(e.currentTarget.value)} />
            <TextInput label={t("form.email")} type="email" value={s(form.email)} onChange={(e) => set("email")(e.currentTarget.value)} />
            <Select label={t("form.bloodGroup")} clearable data={bloodData} value={s(form.blood_group)} onChange={set("blood_group")} />
            <TextInput label={t("form.city")} value={s(form.city)} onChange={(e) => set("city")(e.currentTarget.value)} />
            <Select label={t("form.province")} clearable searchable data={provinceData} value={s(form.province)} onChange={set("province")} />
            <TextInput label={t("form.occupation")} value={s(form.occupation)} onChange={(e) => set("occupation")(e.currentTarget.value)} />
          </SimpleGrid>

          <TextInput label={t("form.address")} value={s(form.address)} onChange={(e) => set("address")(e.currentTarget.value)} />

          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
            <TextInput label={t("form.emergencyName")} value={s(form.emergency_contact_name)} onChange={(e) => set("emergency_contact_name")(e.currentTarget.value)} />
            <TextInput label={t("form.emergencyPhone")} value={s(form.emergency_contact_phone)} onChange={(e) => set("emergency_contact_phone")(e.currentTarget.value)} />
          </SimpleGrid>

          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={onClose} type="button">
              {t("common.cancel")}
            </Button>
            <Button type="submit" loading={busy}>
              {t("common.save")}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
