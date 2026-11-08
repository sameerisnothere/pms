import { useState } from "react";
import { Badge, Button, Center, Divider, Group, Loader, Modal, Select, Stack, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";
import { useCheckIn, usePatient } from "../hooks/queries.js";
import { ScreeningFields, VitalsFields, screeningComplete, screeningFrom } from "./IntakeFields.jsx";

function CheckInForm({ patient, onClose }) {
  const { t } = useTranslation();
  const checkIn = useCheckIn();
  const [showErrors, setShowErrors] = useState(false);
  const [form, setForm] = useState({
    ...screeningFrom(patient),
    visit_type: "follow_up",
    weight_kg: "",
    // Adult height rarely changes, so start from the last recorded value.
    height_cm: patient.latest_vitals?.height_cm ?? "",
  });
  const set = (field) => (value) => setForm((f) => ({ ...f, [field]: value }));

  const visitTypes = ["consultation", "follow_up", "emergency"].map((v) => ({
    value: v,
    label: t(`enums.visitType.${v}`, v),
  }));

  async function submit(e) {
    e.preventDefault();
    setShowErrors(true);
    if (!screeningComplete(form)) return;
    try {
      await checkIn.mutateAsync({
        patient_id: patient.id,
        ...form,
        dm_type: form.has_dm ? form.dm_type || null : null,
      });
      notifications.show({ color: "teal", message: t("intake.checkedIn") });
      onClose();
    } catch (err) {
      notifications.show({ color: "red", title: t("common.error"), message: err.message });
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <Stack gap="md">
        <Group gap="xs">
          <Text fw={600}>
            {patient.first_name} {patient.last_name}
          </Text>
          <Badge variant="light" color="brand" ff="monospace">
            {patient.mrn}
          </Badge>
        </Group>
        <Select
          label={t("visitModal.type")}
          data={visitTypes}
          value={form.visit_type}
          allowDeselect={false}
          onChange={set("visit_type")}
        />
        <Divider />
        <ScreeningFields form={form} set={set} showErrors={showErrors} />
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
        <Group justify="flex-end">
          <Button variant="default" type="button" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" loading={checkIn.isPending}>
            {t("patients.checkIn")}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}

export default function CheckInModal({ opened, patientId, onClose }) {
  const { t } = useTranslation();
  const { data } = usePatient(patientId);
  return (
    <Modal opened={opened} onClose={onClose} title={t("intake.checkInTitle")} size="lg">
      {data ? (
        <CheckInForm patient={data} onClose={onClose} />
      ) : (
        <Center py="xl">
          <Loader color="brand" />
        </Center>
      )}
    </Modal>
  );
}
