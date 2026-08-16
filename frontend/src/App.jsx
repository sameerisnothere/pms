import { useEffect, useState, useCallback } from "react";
import {
  AppShell,
  Group,
  Title,
  TextInput,
  Button,
  Badge,
  Menu,
  Avatar,
  Text,
  UnstyledButton,
  ThemeIcon,
  Loader,
  Center,
  Container,
  Paper,
} from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import {
  IconStethoscope,
  IconSearch,
  IconPlus,
  IconLogout,
  IconChevronDown,
} from "@tabler/icons-react";
import {
  getPatients,
  createPatient,
  updatePatient,
  deletePatient,
  getMe,
  logout as apiLogout,
  getToken,
} from "./api.js";
import Login from "./components/Login.jsx";
import PatientsTable from "./components/PatientsTable.jsx";
import PatientFormModal from "./components/PatientFormModal.jsx";
import ColorSchemeToggle from "./components/ColorSchemeToggle.jsx";

const roleColor = { doctor: "brand", assistant: "gray" };

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const can = (perm) => user?.permissions?.includes(perm);

  useEffect(() => {
    (async () => {
      if (getToken()) {
        try {
          setUser(await getMe());
        } catch {
          apiLogout();
        }
      }
      setAuthChecked(true);
    })();
  }, []);

  const load = useCallback(async (term = "") => {
    setLoading(true);
    try {
      setPatients(await getPatients(term));
    } catch (err) {
      notifications.show({ color: "red", title: "Error", message: err.message });
      if (!getToken()) setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  useEffect(() => {
    if (!user) return;
    const t = setTimeout(() => load(search), 300);
    return () => clearTimeout(t);
  }, [search, user, load]);

  async function handleSave(data) {
    try {
      if (editing) {
        await updatePatient(editing.id, data);
        notifications.show({ color: "teal", message: "Patient updated" });
      } else {
        await createPatient(data);
        notifications.show({ color: "teal", message: "Patient added" });
      }
      setFormOpen(false);
      setEditing(null);
      await load(search);
    } catch (err) {
      notifications.show({ color: "red", title: "Error", message: err.message });
      throw err; // keep the modal open so the user can retry
    }
  }

  function confirmDelete(patient) {
    modals.openConfirmModal({
      title: "Delete patient",
      children: (
        <Text size="sm">
          Delete <b>{patient.first_name} {patient.last_name}</b> ({patient.mrn})? This
          also removes their history, visits, and lab records. This cannot be undone.
        </Text>
      ),
      labels: { confirm: "Delete", cancel: "Cancel" },
      confirmProps: { color: "red" },
      onConfirm: async () => {
        try {
          await deletePatient(patient.id);
          notifications.show({ color: "teal", message: "Patient deleted" });
          await load(search);
        } catch (err) {
          notifications.show({ color: "red", title: "Error", message: err.message });
        }
      },
    });
  }

  function handleLogout() {
    apiLogout();
    setUser(null);
    setPatients([]);
  }

  if (!authChecked) {
    return (
      <Center h="100vh">
        <Loader color="brand" />
      </Center>
    );
  }

  if (!user) return <Login onLoggedIn={setUser} />;

  return (
    <AppShell header={{ height: 64 }} padding="md">
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between">
          <Group gap="sm">
            <ThemeIcon size={36} radius="md" variant="light" color="brand">
              <IconStethoscope size={22} />
            </ThemeIcon>
            <Title order={4} visibleFrom="xs">
              Patient Management System
            </Title>
          </Group>

          <Group gap="sm">
            <ColorSchemeToggle />
            <Menu shadow="md" width={200} position="bottom-end">
              <Menu.Target>
                <UnstyledButton>
                  <Group gap="xs">
                    <Avatar color="brand" radius="xl" size={34}>
                      {user.full_name?.[0] || "U"}
                    </Avatar>
                    <div style={{ lineHeight: 1.1 }}>
                      <Text size="sm" fw={600} visibleFrom="sm">
                        {user.full_name}
                      </Text>
                      <Badge size="xs" variant="light" color={roleColor[user.role] || "gray"}>
                        {user.role}
                      </Badge>
                    </div>
                    <IconChevronDown size={16} />
                  </Group>
                </UnstyledButton>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Label>{user.email}</Menu.Label>
                <Menu.Item
                  color="red"
                  leftSection={<IconLogout size={16} />}
                  onClick={handleLogout}
                >
                  Sign out
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Main>
        <Container size="lg" px={0}>
          <Group justify="space-between" mb="md" wrap="nowrap">
            <TextInput
              flex={1}
              maw={420}
              placeholder="Search by name, CNIC, MRN, or phone…"
              leftSection={<IconSearch size={16} />}
              value={search}
              onChange={(e) => setSearch(e.currentTarget.value)}
            />
            {can("patients.create") && (
              <Button
                leftSection={<IconPlus size={18} />}
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                Add Patient
              </Button>
            )}
          </Group>

          <Paper withBorder radius="lg" p={0}>
            {loading ? (
              <Center py="xl">
                <Loader color="brand" />
              </Center>
            ) : (
              <PatientsTable
                patients={patients}
                canEdit={can("patients.update")}
                canDelete={can("patients.delete")}
                onEdit={(p) => {
                  setEditing(p);
                  setFormOpen(true);
                }}
                onDelete={confirmDelete}
              />
            )}
          </Paper>
        </Container>
      </AppShell.Main>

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
    </AppShell>
  );
}
