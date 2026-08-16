import { useState } from "react";
import { useNavigate, Navigate } from "react-router-dom";
import {
  Paper,
  TextInput,
  PasswordInput,
  Button,
  Title,
  Text,
  Stack,
  Group,
  ThemeIcon,
  Center,
  Box,
  Alert,
} from "@mantine/core";
import { IconStethoscope, IconAlertCircle } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../auth/AuthContext.jsx";
import ColorSchemeToggle from "../components/ColorSchemeToggle.jsx";
import LanguageToggle from "../components/LanguageToggle.jsx";

export default function LoginPage() {
  const { user, login } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(email, password);
      navigate("/");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Box
      mih="100vh"
      style={{
        background:
          "light-dark(radial-gradient(1200px 600px at 100% 0%, var(--mantine-color-brand-0), var(--mantine-color-gray-0)), radial-gradient(1200px 600px at 100% 0%, var(--mantine-color-dark-6), var(--mantine-color-dark-8)))",
      }}
    >
      <Group justify="flex-end" p="md" gap="sm">
        <LanguageToggle />
        <ColorSchemeToggle />
      </Group>

      <Center px="md" pt={50}>
        <Paper withBorder shadow="md" radius="lg" p="xl" w={400} maw="100%">
          <Stack gap="lg">
            <Stack gap={6} align="center">
              <ThemeIcon size={56} radius="md" variant="light" color="brand">
                <IconStethoscope size={30} />
              </ThemeIcon>
              <Title order={3} ta="center">
                {t("common.appName")}
              </Title>
              <Text c="dimmed" size="sm" ta="center">
                {t("login.subtitle")}
              </Text>
            </Stack>

            {error && (
              <Alert color="red" icon={<IconAlertCircle size={18} />} variant="light" py="xs">
                {error}
              </Alert>
            )}

            <form onSubmit={submit}>
              <Stack gap="md">
                <TextInput
                  label={t("login.email")}
                  placeholder="you@clinic.local"
                  value={email}
                  onChange={(e) => setEmail(e.currentTarget.value)}
                  required
                  autoFocus
                />
                <PasswordInput
                  label={t("login.password")}
                  placeholder={t("login.passwordPlaceholder")}
                  value={password}
                  onChange={(e) => setPassword(e.currentTarget.value)}
                  required
                />
                <Button type="submit" fullWidth loading={busy} mt="xs">
                  {busy ? t("login.signingIn") : t("login.signIn")}
                </Button>
              </Stack>
            </form>
          </Stack>
        </Paper>
      </Center>
    </Box>
  );
}
