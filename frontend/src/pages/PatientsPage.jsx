import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDebouncedValue } from "@mantine/hooks";
import {
  Title,
  Text,
  Group,
  TextInput,
  Button,
  Paper,
  Center,
  Loader,
  Alert,
} from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { IconSearch, IconPlus, IconAlertCircle } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { usePatients, usePatientMutations, useMarkSeen } from "../hooks/queries.js";
import { useAuth } from "../auth/AuthContext.jsx";
import PatientsTable from "../components/PatientsTable.jsx";
import PatientFormModal from "../components/PatientFormModal.jsx";
import PatientLookupModal from "../components/PatientLookupModal.jsx";
import CheckInModal from "../components/CheckInModal.jsx";
import ArrivalReviewModal from "../components/ArrivalReviewModal.jsx";
import AddVisitModal from "../components/AddVisitModal.jsx";

export default function PatientsPage() {
  const { can } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [debounced] = useDebouncedValue(search, 300);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [lookupOpen, setLookupOpen] = useState(false);
  const [prefillCnic, setPrefillCnic] = useState("");
  const [checkInId, setCheckInId] = useState(null);
  const [reviewing, setReviewing] = useState(null);
  const [fillingVisit, setFillingVisit] = useState(null);

  const { data: patients = [], isLoading, isError, error } = usePatients(debounced);
  const { create, update, remove } = usePatientMutations();
  const markSeen = useMarkSeen();

  // The doctor's first click on a highlighted patient opens the review popup
  // and clears the highlight. Every other click goes to the patient's record.
  function handleRowClick(patient) {
    if (patient.waiting_visit_id && can("records.manage")) {
      setReviewing(patient);
      markSeen.mutate(patient.waiting_visit_id);
    } else {
      navigate(`/patients/${patient.id}`);
    }
  }

  async function handleSave(data) {
    try {
      if (editing) {
        await update.mutateAsync({ id: editing.id, data });
        notifications.show({ color: "teal", message: t("patients.updated") });
      } else {
        await create.mutateAsync(data);
        notifications.show({ color: "teal", message: t("patients.added") });
      }
      setFormOpen(false);
      setEditing(null);
    } catch (err) {
      notifications.show({ color: "red", title: t("common.error"), message: err.message });
      throw err;
    }
  }

  function confirmDelete(patient) {
    modals.openConfirmModal({
      title: t("patients.deleteTitle"),
      children: (
        <Text size="sm">
          {t("patients.deleteConfirm", {
            name: `${patient.first_name} ${patient.last_name}`,
            mrn: patient.mrn,
          })}
        </Text>
      ),
      labels: { confirm: t("common.delete"), cancel: t("common.cancel") },
      confirmProps: { color: "red" },
      onConfirm: async () => {
        try {
          await remove.mutateAsync(patient.id);
          notifications.show({ color: "teal", message: t("patients.deleted") });
        } catch (err) {
          notifications.show({ color: "red", title: t("common.error"), message: err.message });
        }
      },
    });
  }

  return (
    <>
      <Group justify="space-between" mb="lg" wrap="nowrap">
        <div>
          <Title order={2}>{t("patients.title")}</Title>
          <Text c="dimmed" size="sm">
            {t("patients.records", { count: patients.length })}
          </Text>
        </div>
        {can("patients.create") && (
          <Button
            leftSection={<IconPlus size={18} />}
            onClick={() => setLookupOpen(true)}
          >
            {t("patients.add")}
          </Button>
        )}
      </Group>

      <TextInput
        mb="md"
        maw={440}
        placeholder={t("patients.searchPlaceholder")}
        leftSection={<IconSearch size={16} />}
        value={search}
        onChange={(e) => setSearch(e.currentTarget.value)}
      />

      {isError && (
        <Alert color="red" icon={<IconAlertCircle size={18} />} mb="md">
          {error.message}
        </Alert>
      )}

      <Paper withBorder radius="lg">
        {isLoading ? (
          <Center py="xl">
            <Loader color="brand" />
          </Center>
        ) : (
          <PatientsTable
            patients={patients}
            canEdit={can("patients.update")}
            canDelete={can("patients.delete")}
            canCheckIn={can("visits.checkin")}
            onView={handleRowClick}
            onCheckIn={(p) => setCheckInId(p.id)}
            onEdit={(p) => {
              setEditing(p);
              setFormOpen(true);
            }}
            onDelete={confirmDelete}
          />
        )}
      </Paper>

      {formOpen && (
        <PatientFormModal
          opened={formOpen}
          initial={editing}
          prefillCnic={prefillCnic}
          onSave={handleSave}
          onClose={() => {
            setFormOpen(false);
            setEditing(null);
          }}
        />
      )}

      {lookupOpen && (
        <PatientLookupModal
          opened={lookupOpen}
          onClose={() => setLookupOpen(false)}
          onRegister={(cnic) => {
            setLookupOpen(false);
            setEditing(null);
            setPrefillCnic(cnic);
            setFormOpen(true);
          }}
          onCheckIn={(p) => {
            setLookupOpen(false);
            setCheckInId(p.id);
          }}
        />
      )}

      {checkInId && (
        <CheckInModal opened={!!checkInId} patientId={checkInId} onClose={() => setCheckInId(null)} />
      )}

      {reviewing && (
        <ArrivalReviewModal
          opened={!!reviewing}
          patient={reviewing}
          onClose={() => setReviewing(null)}
          onOpenChart={() => navigate(`/patients/${reviewing.id}`)}
          onAddVisit={() => {
            setFillingVisit({
              patientId: reviewing.id,
              visit: { id: reviewing.waiting_visit_id, visit_type: reviewing.waiting_visit_type },
            });
            setReviewing(null);
          }}
        />
      )}

      {fillingVisit && (
        <AddVisitModal
          opened={!!fillingVisit}
          patientId={fillingVisit.patientId}
          visit={fillingVisit.visit}
          onClose={() => setFillingVisit(null)}
        />
      )}
    </>
  );
}
