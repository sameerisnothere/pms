import { Alert, Badge, Button, Divider, Group, Loader, Modal, SimpleGrid, Stack, Text } from "@mantine/core";
import { IconAlertTriangle } from "@tabler/icons-react";
import dayjs from "dayjs";
import { useTranslation } from "react-i18next";
import { useHistory, usePatient } from "../hooks/queries.js";
import { HistoryAddForm } from "./HistoryAddModal.jsx";
import { ScreeningBadges } from "./IntakeFields.jsx";

function Fact({ label, value }) {
  return (
    <div>
      <Text size="xs" c="dimmed" fw={600}>
        {label}
      </Text>
      <Text size="sm">{value || "—"}</Text>
    </div>
  );
}

// What the doctor sees the first time they click a highlighted patient.
export default function ArrivalReviewModal({ opened, patient: row, onClose, onAddVisit, onOpenChart }) {
  const { t } = useTranslation();
  const { data } = usePatient(row.id);
  const { data: allergies = [], isLoading } = useHistory("allergies", row.id);
  const patient = data ?? row;
  const vitals = data?.latest_vitals;
  const allergyDetailsNeeded = patient.has_allergies === true && !isLoading && allergies.length === 0;

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      size="lg"
      title={row.is_new_patient ? t("review.titleNew") : t("review.titleReturning")}
    >
      <Stack gap="md">
        <div>
          <Text fw={700} size="lg">
            {patient.first_name} {patient.last_name}
          </Text>
          <Group gap="xs" mt={4}>
            <Badge variant="light" color="brand" ff="monospace">
              {patient.mrn}
            </Badge>
            {patient.gender && <Badge variant="light">{t(`enums.gender.${patient.gender}`, patient.gender)}</Badge>}
            {patient.date_of_birth && (
              <Badge variant="light" color="gray">
                {t("detail.years", { count: dayjs().diff(dayjs(patient.date_of_birth), "year") })}
              </Badge>
            )}
          </Group>
        </div>

        <SimpleGrid cols={{ base: 2, sm: 3 }} spacing="md">
          <Fact label={t("detail.field.cnic")} value={patient.cnic} />
          <Fact label={t("detail.field.phone")} value={patient.phone} />
          <Fact label={t("detail.field.cityProvince")} value={patient.city} />
          <Fact label={t("intake.short.weight")} value={vitals?.weight_kg && `${Number(vitals.weight_kg)} kg`} />
          <Fact label={t("intake.short.height")} value={vitals?.height_cm && `${Number(vitals.height_cm)} cm`} />
          <Fact label={t("intake.bmi")} value={vitals?.bmi && Number(vitals.bmi).toFixed(1)} />
        </SimpleGrid>

        <ScreeningBadges patient={patient} />

        <Divider />

        <Text fw={600}>{t("detail.history.allergies")}</Text>
        {allergyDetailsNeeded && (
          <Alert color="red" icon={<IconAlertTriangle size={18} />} p="xs">
            {t("review.allergyDetailsNeeded")}
          </Alert>
        )}
        {isLoading ? (
          <Loader size="sm" />
        ) : (
          allergies.map((a) => (
            <Group key={a.id} gap="xs">
              <Text size="sm" fw={500}>
                {a.allergen}
              </Text>
              <Text size="xs" c="dimmed">
                {[a.severity && t(`enums.severity.${a.severity}`, a.severity), a.reaction].filter(Boolean).join(" · ")}
              </Text>
            </Group>
          ))
        )}
        <HistoryAddForm type="allergies" patientId={row.id} />

        <Divider />

        <Group justify="flex-end">
          <Button variant="default" onClick={onOpenChart}>
            {t("review.openChart")}
          </Button>
          <Button onClick={onAddVisit}>{t("review.addVisit")}</Button>
        </Group>
      </Stack>
    </Modal>
  );
}
