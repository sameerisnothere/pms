import { useState } from "react";
import { Modal, TextInput, Select, Button, Group, SimpleGrid, Badge, Stack } from "@mantine/core";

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
  const [form, setForm] = useState(() => toFormState(initial));
  const [busy, setBusy] = useState(false);
  const set = (field) => (val) => setForm((f) => ({ ...f, [field]: val }));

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
      title={initial ? "Edit patient" : "Add patient"}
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
            <TextInput label="First name" required value={form.first_name} onChange={(e) => set("first_name")(e.currentTarget.value)} />
            <TextInput label="Last name" required value={form.last_name} onChange={(e) => set("last_name")(e.currentTarget.value)} />
            <TextInput label="Guardian name" value={s(form.guardian_name)} onChange={(e) => set("guardian_name")(e.currentTarget.value)} />
            <Select label="Guardian relation" clearable data={["Father", "Husband", "Mother", "Guardian"]} value={s(form.guardian_relation)} onChange={set("guardian_relation")} />
            <TextInput label="CNIC" placeholder="35202-1234567-1" value={s(form.cnic)} onChange={(e) => set("cnic")(e.currentTarget.value)} />
            <TextInput label="Date of birth" type="date" value={s(form.date_of_birth)} onChange={(e) => set("date_of_birth")(e.currentTarget.value)} />
            <Select label="Gender" clearable data={["Male", "Female", "Other"]} value={s(form.gender)} onChange={set("gender")} />
            <Select label="Marital status" clearable data={["Single", "Married", "Divorced", "Widowed"]} value={s(form.marital_status)} onChange={set("marital_status")} />
            <TextInput label="Phone" placeholder="0300-1234567" value={s(form.phone)} onChange={(e) => set("phone")(e.currentTarget.value)} />
            <TextInput label="Alternate phone" value={s(form.alternate_phone)} onChange={(e) => set("alternate_phone")(e.currentTarget.value)} />
            <TextInput label="Email" type="email" value={s(form.email)} onChange={(e) => set("email")(e.currentTarget.value)} />
            <Select label="Blood group" clearable data={BLOOD} value={s(form.blood_group)} onChange={set("blood_group")} />
            <TextInput label="City" value={s(form.city)} onChange={(e) => set("city")(e.currentTarget.value)} />
            <Select label="Province" clearable searchable data={PROVINCES} value={s(form.province)} onChange={set("province")} />
            <TextInput label="Occupation" value={s(form.occupation)} onChange={(e) => set("occupation")(e.currentTarget.value)} />
          </SimpleGrid>

          <TextInput label="Address" value={s(form.address)} onChange={(e) => set("address")(e.currentTarget.value)} />

          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
            <TextInput label="Emergency contact name" value={s(form.emergency_contact_name)} onChange={(e) => set("emergency_contact_name")(e.currentTarget.value)} />
            <TextInput label="Emergency contact phone" value={s(form.emergency_contact_phone)} onChange={(e) => set("emergency_contact_phone")(e.currentTarget.value)} />
          </SimpleGrid>

          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={onClose} type="button">
              Cancel
            </Button>
            <Button type="submit" loading={busy}>
              Save
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
