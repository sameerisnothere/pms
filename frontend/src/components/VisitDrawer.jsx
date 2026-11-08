import { useState } from "react";
import { ActionIcon, Badge, Button, Center, Divider, Drawer, Group, Loader, SimpleGrid, Stack, Text } from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { IconPencil, IconPlus, IconTrash } from "@tabler/icons-react";
import dayjs from "dayjs";
import { useTranslation } from "react-i18next";
import { useAuth } from "../auth/AuthContext.jsx";
import { useDiagnosisMutations, usePrescriptionMutations, useVisitFull } from "../hooks/queries.js";
import AddVisitModal from "./AddVisitModal.jsx";
import { InvestigationModal, InvestigationSections } from "./Investigations.jsx";
import SurgeryModal from "./SurgeryModal.jsx";
import { DiagnosisModal, PrescriptionModal } from "./VisitDetailEntry.jsx";

function Note({ label, value }) {
  if (!value) return null;
  return (
    <div>
      <Text size="xs" c="dimmed" fw={600}>
        {label}
      </Text>
      <Text size="sm" style={{ whiteSpace: "pre-wrap" }}>
        {value}
      </Text>
    </div>
  );
}

function Section({ title, onAdd, addLabel, children }) {
  return (
    <div>
      <Group justify="space-between" mb="xs">
        <Text fw={600}>{title}</Text>
        {onAdd && (
          <Button size="compact-xs" variant="light" leftSection={<IconPlus size={12} />} onClick={onAdd}>
            {addLabel}
          </Button>
        )}
      </Group>
      {children}
    </div>
  );
}

function Empty() {
  const { t } = useTranslation();
  return (
    <Text size="sm" c="dimmed">
      {t("common.none")}
    </Text>
  );
}

// Everything recorded against one visit, opened from the patient's timeline.
export default function VisitDrawer({ visitId, patient, onClose }) {
  const { t } = useTranslation();
  const { can } = useAuth();
  const { data: visit, isLoading } = useVisitFull(visitId);
  const diagnosis = useDiagnosisMutations(patient.id);
  const prescription = usePrescriptionMutations(patient.id);
  const [dialog, setDialog] = useState(null);
  const closeDialog = () => setDialog(null);

  function confirmDelete(message, mutation, id) {
    modals.openConfirmModal({
      title: t("common.delete"),
      children: <Text size="sm">{message}</Text>,
      labels: { confirm: t("common.delete"), cancel: t("common.cancel") },
      confirmProps: { color: "red" },
      onConfirm: () =>
        mutation.mutate(id, {
          onError: (err) => notifications.show({ color: "red", title: t("common.error"), message: err.message }),
        }),
    });
  }

  const vitals = visit?.vitals?.[0];
  const hasNotes =
    visit?.chief_complaint || visit?.history_present_illness || visit?.examination_findings || visit?.treatment_plan;

  return (
    <Drawer opened onClose={onClose} position="right" size="xl" title={t("visitDetail.title")}>
      {isLoading || !visit ? (
        <Center py="xl">
          <Loader color="brand" />
        </Center>
      ) : (
        <Stack gap="lg">
          <Group justify="space-between">
            <div>
              <Text fw={700}>{dayjs(visit.visit_date).format("DD MMM YYYY, HH:mm")}</Text>
              <Group gap={6} mt={4}>
                <Badge variant="light">{t(`enums.visitType.${visit.visit_type}`, visit.visit_type)}</Badge>
                {visit.doctor_name && (
                  <Text size="xs" c="dimmed">
                    {visit.doctor_name}
                  </Text>
                )}
              </Group>
            </div>
            <Button size="compact-sm" variant="light" leftSection={<IconPencil size={14} />} onClick={() => setDialog("notes")}>
              {t("visitDetail.editNotes")}
            </Button>
          </Group>

          <Stack gap="sm">
            {hasNotes ? (
              <>
                <Note label={t("visitModal.chiefComplaint")} value={visit.chief_complaint} />
                <Note label={t("visitModal.hpi")} value={visit.history_present_illness} />
                <Note label={t("visitModal.exam")} value={visit.examination_findings} />
                <Note label={t("visitModal.plan")} value={visit.treatment_plan} />
              </>
            ) : (
              <Text size="sm" c="dimmed">
                {t("detail.visits.noNotes")}
              </Text>
            )}
            {visit.follow_up_date && (
              <Badge variant="light" w="fit-content">
                {t("detail.visits.followUp", { date: dayjs(visit.follow_up_date).format("DD MMM YYYY") })}
              </Badge>
            )}
          </Stack>

          <Divider />
          <Section title={t("visitDetail.vitals")}>
            {vitals ? (
              <SimpleGrid cols={3}>
                <Note label={t("intake.short.weight")} value={vitals.weight_kg && `${Number(vitals.weight_kg)} kg`} />
                <Note label={t("intake.short.height")} value={vitals.height_cm && `${Number(vitals.height_cm)} cm`} />
                <Note label={t("intake.bmi")} value={vitals.bmi && Number(vitals.bmi).toFixed(1)} />
              </SimpleGrid>
            ) : (
              <Empty />
            )}
          </Section>

          <Divider />
          <Section title={t("visitDetail.diagnoses")} addLabel={t("common.add")} onAdd={() => setDialog("diagnosis")}>
            {visit.diagnoses.length ? (
              <Stack gap={4}>
                {visit.diagnoses.map((d) => (
                  <Group key={d.id} justify="space-between" wrap="nowrap">
                    <Text size="sm">
                      {d.description}
                      {d.icd10_code ? ` (${d.icd10_code})` : ""}{" "}
                      <Badge size="xs" variant="light" color="gray">
                        {t(`enums.diagnosisType.${d.diagnosis_type}`, d.diagnosis_type)}
                      </Badge>
                    </Text>
                    <ActionIcon variant="subtle" color="red" aria-label={t("common.delete")} onClick={() => confirmDelete(t("visitDetail.deleteConfirm"), diagnosis.remove, d.id)}>
                      <IconTrash size={16} />
                    </ActionIcon>
                  </Group>
                ))}
              </Stack>
            ) : (
              <Empty />
            )}
          </Section>

          <Divider />
          <Section title={t("visitDetail.prescriptions")} addLabel={t("common.add")} onAdd={() => setDialog("prescription")}>
            {visit.prescriptions.length ? (
              <Stack gap="sm">
                {visit.prescriptions.map((p) => (
                  <Group key={p.id} justify="space-between" align="flex-start" wrap="nowrap">
                    <div>
                      {p.items.map((item) => (
                        <Text key={item.id} size="sm">
                          <Text span fw={500}>
                            {item.drug_name}
                          </Text>{" "}
                          {[item.strength, item.dosage, item.frequency, item.duration].filter(Boolean).join(" · ")}
                          {item.instructions ? ` (${item.instructions})` : ""}
                        </Text>
                      ))}
                      {p.notes && (
                        <Text size="xs" c="dimmed">
                          {p.notes}
                        </Text>
                      )}
                    </div>
                    <ActionIcon variant="subtle" color="red" aria-label={t("common.delete")} onClick={() => confirmDelete(t("visitDetail.deleteConfirm"), prescription.remove, p.id)}>
                      <IconTrash size={16} />
                    </ActionIcon>
                  </Group>
                ))}
              </Stack>
            ) : (
              <Empty />
            )}
          </Section>

          {can("labs.manage") && (
            <>
              <Divider />
              <Section title={t("investigations.title")} addLabel={t("common.add")} onAdd={() => setDialog("investigation")}>
                <InvestigationSections rows={visit.investigations} patientId={patient.id} />
              </Section>
            </>
          )}

          <Divider />
          <Section title={t("surgery.title")} addLabel={t("surgery.schedule")} onAdd={() => setDialog("surgery")}>
            {visit.surgeries.length ? (
              <Stack gap={4}>
                {visit.surgeries.map((s) => (
                  <Group key={s.id} gap="xs">
                    <Badge variant="light" color="blue">
                      {dayjs(s.scheduled_at).format("DD MMM YYYY, HH:mm")}
                    </Badge>
                    <Text size="sm">{s.procedure}</Text>
                    <Text size="xs" c="dimmed">
                      {t(`enums.apptStatus.${s.status}`, s.status)}
                    </Text>
                  </Group>
                ))}
              </Stack>
            ) : (
              <Empty />
            )}
          </Section>
        </Stack>
      )}

      {dialog === "notes" && <AddVisitModal opened patientId={patient.id} visit={visit} onClose={closeDialog} />}
      {dialog === "diagnosis" && <DiagnosisModal opened visitId={visit.id} patientId={patient.id} onClose={closeDialog} />}
      {dialog === "prescription" && <PrescriptionModal opened visitId={visit.id} patientId={patient.id} onClose={closeDialog} />}
      {dialog === "investigation" && <InvestigationModal opened visitId={String(visit.id)} patientId={patient.id} onClose={closeDialog} />}
      {dialog === "surgery" && <SurgeryModal opened patient={patient} visitId={visit.id} onClose={closeDialog} />}
    </Drawer>
  );
}
