import { useState } from "react";
import { Modal, TextInput, Select, Button, Group, SimpleGrid, Badge, Stack, Divider, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import {
  ScreeningFields,
  VitalsFields,
  formatCnic,
  isAdult,
  isValidCnic,
  screeningComplete,
  screeningFrom,
} from "./IntakeFields.jsx";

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
  weight_kg: "",
  height_cm: "",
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

function toFormState(patient, prefillCnic) {
  if (!patient) return { ...EMPTY, ...screeningFrom(null), cnic: prefillCnic || "" };
  return {
    ...EMPTY,
    ...patient,
    ...screeningFrom(patient),
    date_of_birth: patient.date_of_birth ? patient.date_of_birth.slice(0, 10) : "",
  };
}

// Small helper so <Select> null values don't crash controlled inputs.
const s = (v) => v ?? "";

export default function PatientFormModal({ opened, initial, prefillCnic, onSave, onClose }) {
  const { t } = useTranslation();
  const [form, setForm] = useState(() => toFormState(initial, prefillCnic));
  const [busy, setBusy] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const set = (field) => (val) => setForm((f) => ({ ...f, [field]: val }));
  const isNew = !initial;

  // Options keep their English `value` (stored in the DB) with a translated label.
  const opt = (group, values) => values.map((v) => ({ value: v, label: t(`enums.${group}.${v}`, v) }));
  const relationData = opt("relation", ["Father", "Husband", "Mother", "Guardian"]);
  const genderData = opt("gender", ["Male", "Female", "Other"]);
  const maritalData = opt("marital", ["Single", "Married", "Divorced", "Widowed"]);
  const provinceData = opt("province", PROVINCES);
  const bloodData = BLOOD.map((v) => ({ value: v, label: v }));

  const adult = isAdult(form.date_of_birth);
  const cnic = s(form.cnic);
  let cnicError;
  if (cnic && !isValidCnic(cnic)) cnicError = t("form.cnicInvalid");
  else if (!cnic && adult) cnicError = t("form.cnicRequired");

  const dobError = form.date_of_birth ? undefined : t("form.dobRequired");
  const valid = !cnicError && !dobError && (!isNew || screeningComplete(form));

  async function submit(e) {
    e.preventDefault();
    setShowErrors(true);
    if (!valid) return;
    setBusy(true);
    try {
      const cleaned = Object.fromEntries(
        Object.entries(form).map(([k, v]) => [k, v === "" ? null : v])
      );
      if (cleaned.has_dm !== true) cleaned.dm_type = null;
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

      <form onSubmit={submit} noValidate>
        <Stack gap="md">
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
            <TextInput label={t("form.firstName")} required value={form.first_name} onChange={(e) => set("first_name")(e.currentTarget.value)} error={showErrors && !form.first_name ? t("form.required") : undefined} />
            <TextInput label={t("form.lastName")} required value={form.last_name} onChange={(e) => set("last_name")(e.currentTarget.value)} error={showErrors && !form.last_name ? t("form.required") : undefined} />
            <TextInput label={t("form.dob")} type="date" required max={new Date().toISOString().slice(0, 10)} value={s(form.date_of_birth)} onChange={(e) => set("date_of_birth")(e.currentTarget.value)} error={showErrors ? dobError : undefined} />
            <TextInput
              label={t("form.cnic")}
              placeholder="35202-1234567-1"
              withAsterisk={adult}
              description={form.date_of_birth && !adult ? t("form.cnicMinorHint") : undefined}
              value={cnic}
              onChange={(e) => set("cnic")(formatCnic(e.currentTarget.value))}
              error={showErrors ? cnicError : undefined}
            />
            <TextInput label={t("form.guardianName")} value={s(form.guardian_name)} onChange={(e) => set("guardian_name")(e.currentTarget.value)} />
            <Select label={t("form.guardianRelation")} clearable data={relationData} value={s(form.guardian_relation)} onChange={set("guardian_relation")} />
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

          <Divider />
          <ScreeningFields form={form} set={set} showErrors={showErrors && isNew} />

          {isNew && (
            <>
              <Divider />
              <Text fw={600} size="sm">
                {t("intake.vitalsTitle")}
              </Text>
              <VitalsFields
                weight={form.weight_kg}
                height={form.height_cm}
                onWeight={set("weight_kg")}
                onHeight={set("height_cm")}
              />
            </>
          )}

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
