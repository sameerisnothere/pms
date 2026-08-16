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
import { usePatients, usePatientMutations } from "../hooks/queries.js";
import { useAuth } from "../auth/AuthContext.jsx";
import PatientsTable from "../components/PatientsTable.jsx";
import PatientFormModal from "../components/PatientFormModal.jsx";

export default function PatientsPage() {
  const { can } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [debounced] = useDebouncedValue(search, 300);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const { data: patients = [], isLoading, isError, error } = usePatients(debounced);
  const { create, update, remove } = usePatientMutations();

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
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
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
            onView={(p) => navigate(`/patients/${p.id}`)}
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
          onSave={handleSave}
          onClose={() => {
            setFormOpen(false);
            setEditing(null);
          }}
        />
      )}
    </>
  );
}
