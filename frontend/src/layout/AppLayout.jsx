import { Outlet, useNavigate, useLocation, Link } from "react-router-dom";
import {
  AppShell,
  Group,
  Burger,
  ThemeIcon,
  Text,
  NavLink,
  Menu,
  Avatar,
  UnstyledButton,
  Badge,
  Stack,
  Divider,
  Box,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { useTranslation } from "react-i18next";
import {
  IconStethoscope,
  IconLayoutDashboard,
  IconUsers,
  IconCalendarEvent,
  IconCalendarPlus,
  IconLogout,
  IconChevronDown,
} from "@tabler/icons-react";
import { useAuth } from "../auth/AuthContext.jsx";
import ColorSchemeToggle from "../components/ColorSchemeToggle.jsx";
import LanguageToggle from "../components/LanguageToggle.jsx";

const roleColor = { doctor: "brand", assistant: "gray" };

export default function AppLayout() {
  const [opened, { toggle, close }] = useDisclosure();
  const { user, logout, can } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();

  const nav = [
    { label: t("nav.dashboard"), to: "/", icon: IconLayoutDashboard, show: true, exact: true },
    { label: t("nav.patients"), to: "/patients", icon: IconUsers, show: can("patients.read") },
    {
      label: t("nav.appointments"),
      to: "/appointments",
      icon: IconCalendarEvent,
      show: can("records.manage"),
    },
    {
      label: t("nav.surgeries"),
      to: "/surgeries",
      icon: IconCalendarPlus,
      show: can("surgeries.schedule"),
    },
  ].filter((n) => n.show);

  const isActive = (to, exact) =>
    exact ? location.pathname === to : location.pathname.startsWith(to);

  return (
    <AppShell
      header={{ height: 60 }}
      navbar={{ width: 250, breakpoint: "sm", collapsed: { mobile: !opened } }}
      padding="lg"
    >
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between">
          <Group gap="sm">
            <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" />
            <Group gap="xs">
              <ThemeIcon size={34} radius="md" variant="light" color="brand">
                <IconStethoscope size={20} />
              </ThemeIcon>
              <Text fw={700} ff="heading" fz="lg" visibleFrom="xs">
                UroCare
              </Text>
            </Group>
          </Group>

          <Group gap="sm">
            <LanguageToggle />
            <ColorSchemeToggle />
            <Menu shadow="md" width={220} position="bottom-end">
              <Menu.Target>
                <UnstyledButton>
                  <Group gap="xs" wrap="nowrap">
                    <Avatar color="brand" radius="xl" size={34}>
                      {user?.full_name?.[0] || "U"}
                    </Avatar>
                    <Box visibleFrom="sm" style={{ lineHeight: 1.15 }}>
                      <Text size="sm" fw={600} lh={1.1}>
                        {user?.full_name}
                      </Text>
                      <Badge size="xs" variant="light" color={roleColor[user?.role] || "gray"}>
                        {t(`enums.role.${user?.role}`, user?.role)}
                      </Badge>
                    </Box>
                    <IconChevronDown size={16} />
                  </Group>
                </UnstyledButton>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Label>{user?.email}</Menu.Label>
                <Menu.Item
                  color="red"
                  leftSection={<IconLogout size={16} />}
                  onClick={() => {
                    logout();
                    navigate("/login");
                  }}
                >
                  {t("common.signOut")}
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="md">
        <Stack gap={4}>
          {nav.map((item) => (
            <NavLink
              key={item.to}
              component={Link}
              to={item.to}
              label={item.label}
              leftSection={<item.icon size={20} stroke={1.6} />}
              active={isActive(item.to, item.exact)}
              onClick={close}
              variant="light"
            />
          ))}
        </Stack>

        <Divider my="md" />
        <Text size="xs" c="dimmed" px="sm">
          {t("common.tagline")}
        </Text>
      </AppShell.Navbar>

      <AppShell.Main>
        <Outlet />
      </AppShell.Main>
    </AppShell>
  );
}
