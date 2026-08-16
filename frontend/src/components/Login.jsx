import { useState } from "react";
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
} from "@mantine/core";
import { IconStethoscope } from "@tabler/icons-react";
import { login } from "../api.js";
import ColorSchemeToggle from "./ColorSchemeToggle.jsx";

export default function Login({ onLoggedIn }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      onLoggedIn(await login(email, password));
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
          "light-dark(linear-gradient(160deg, var(--mantine-color-brand-0), var(--mantine-color-gray-0)), var(--mantine-color-dark-8))",
      }}
    >
      <Group justify="flex-end" p="md">
        <ColorSchemeToggle />
      </Group>

      <Center px="md" pt={40}>
        <Paper withBorder shadow="md" radius="lg" p="xl" w={400} maw="100%">
          <Stack gap="lg">
            <Stack gap={6} align="center">
              <ThemeIcon size={56} radius="md" variant="light" color="brand">
                <IconStethoscope size={30} />
              </ThemeIcon>
              <Title order={3} ta="center">
                Patient Management System
              </Title>
              <Text c="dimmed" size="sm" ta="center">
                Sign in to continue
              </Text>
            </Stack>

            <form onSubmit={submit}>
              <Stack gap="md">
                <TextInput
                  label="Email"
                  placeholder="you@clinic.local"
                  value={email}
                  onChange={(e) => setEmail(e.currentTarget.value)}
                  error={error || undefined}
                  required
                  autoFocus
                />
                <PasswordInput
                  label="Password"
                  placeholder="Your password"
                  value={password}
                  onChange={(e) => setPassword(e.currentTarget.value)}
                  required
                />
                <Button type="submit" fullWidth loading={busy} mt="xs">
                  Sign in
                </Button>
              </Stack>
            </form>
          </Stack>
        </Paper>
      </Center>
    </Box>
  );
}
