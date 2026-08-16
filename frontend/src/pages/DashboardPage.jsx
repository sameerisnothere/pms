import { useNavigate } from "react-router-dom";
import {
  Title,
  Text,
  SimpleGrid,
  Grid,
  Paper,
  Group,
  Stack,
  Badge,
  Avatar,
  UnstyledButton,
  Alert,
  Center,
} from "@mantine/core";
import { DonutChart } from "@mantine/charts";
import {
  IconUsers,
  IconUserPlus,
  IconCalendarEvent,
  IconClipboardHeart,
  IconFlask,
  IconAlertCircle,
} from "@tabler/icons-react";
import dayjs from "dayjs";
import { useTranslation } from "react-i18next";
import { useSummary } from "../hooks/queries.js";
import { useAuth } from "../auth/AuthContext.jsx";
import StatCard from "../components/StatCard.jsx";

const GENDER_COLORS = { Male: "blue.6", Female: "pink.5", Other: "grape.5", Unknown: "gray.5" };

export default function DashboardPage() {
  const { user, can } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data, isLoading, isError, error } = useSummary();

  const firstName = user?.full_name?.replace(/^Dr\.?\s*/i, "").split(" ")[0] || "";
  const genderData =
    data?.patients_by_gender?.map((g) => ({
      name: t(`enums.gender.${g.gender}`, g.gender),
      value: g.count,
      color: GENDER_COLORS[g.gender] || "gray.5",
    })) || [];

  return (
    <Stack gap="lg">
      <div>
        <Title order={2}>{t("dashboard.welcome", { name: firstName })}</Title>
        <Text c="dimmed" size="sm">
          {t("dashboard.subtitle")}
        </Text>
      </div>

      {isError && (
        <Alert color="red" icon={<IconAlertCircle size={18} />} title={t("dashboard.loadError")}>
          {error.message}
        </Alert>
      )}

      <SimpleGrid cols={{ base: 1, xs: 2, lg: 4 }} spacing="lg">
        <StatCard
          label={t("dashboard.totalPatients")}
          value={data?.patients}
          hint={data?.new_patients_30d != null ? t("dashboard.newInDays", { count: data.new_patients_30d }) : undefined}
          icon={IconUsers}
          loading={isLoading}
        />
        {can("records.manage") && (
          <>
            <StatCard
              label={t("dashboard.appointmentsToday")}
              value={data?.appointments_today}
              icon={IconCalendarEvent}
              color="blue"
              loading={isLoading}
            />
            <StatCard
              label={t("dashboard.totalVisits")}
              value={data?.visits_total}
              icon={IconClipboardHeart}
              color="teal"
              loading={isLoading}
            />
          </>
        )}
        {can("labs.manage") && (
          <StatCard
            label={t("dashboard.pendingLabOrders")}
            value={data?.pending_lab_orders}
            icon={IconFlask}
            color="orange"
            loading={isLoading}
          />
        )}
        {!can("records.manage") && (
          <StatCard
            label={t("dashboard.newThisMonth")}
            value={data?.new_patients_30d}
            icon={IconUserPlus}
            color="teal"
            loading={isLoading}
          />
        )}
      </SimpleGrid>

      <Grid gutter="lg">
        <Grid.Col span={{ base: 12, md: 7 }}>
          <Paper withBorder radius="lg" p="lg" h="100%">
            <Group justify="space-between" mb="md">
              <Text fw={600}>{t("dashboard.recentPatients")}</Text>
              <UnstyledButton onClick={() => navigate("/patients")}>
                <Text size="sm" c="brand" fw={500}>
                  {t("dashboard.viewAll")}
                </Text>
              </UnstyledButton>
            </Group>
            <Stack gap="xs">
              {data?.recent_patients?.length ? (
                data.recent_patients.map((p) => (
                  <UnstyledButton
                    key={p.id}
                    onClick={() => navigate(`/patients/${p.id}`)}
                    p="xs"
                    style={{ borderRadius: 8 }}
                    className="hover-row"
                  >
                    <Group justify="space-between" wrap="nowrap">
                      <Group gap="sm" wrap="nowrap">
                        <Avatar color="brand" radius="xl" size={36}>
                          {p.first_name?.[0]}
                          {p.last_name?.[0]}
                        </Avatar>
                        <div>
                          <Text size="sm" fw={500}>
                            {p.first_name} {p.last_name}
                          </Text>
                          <Text size="xs" c="dimmed" ff="monospace">
                            {p.mrn}
                            {p.city ? ` · ${p.city}` : ""}
                          </Text>
                        </div>
                      </Group>
                      <Text size="xs" c="dimmed">
                        {dayjs(p.created_at).format("DD MMM YYYY")}
                      </Text>
                    </Group>
                  </UnstyledButton>
                ))
              ) : (
                <Text c="dimmed" size="sm" ta="center" py="md">
                  {t("dashboard.noPatients")}
                </Text>
              )}
            </Stack>
          </Paper>
        </Grid.Col>

        <Grid.Col span={{ base: 12, md: 5 }}>
          <Paper withBorder radius="lg" p="lg" h="100%">
            <Text fw={600} mb="md">
              {t("dashboard.patientsByGender")}
            </Text>
            {genderData.length ? (
              <Center>
                <DonutChart
                  data={genderData}
                  size={180}
                  thickness={28}
                  withLabelsLine
                  withLabels
                  tooltipDataSource="segment"
                />
              </Center>
            ) : (
              <Text c="dimmed" size="sm" ta="center" py="xl">
                {t("dashboard.noData")}
              </Text>
            )}
          </Paper>
        </Grid.Col>
      </Grid>

      {can("records.manage") && (
        <Paper withBorder radius="lg" p="lg">
          <Text fw={600} mb="md">
            {t("dashboard.upcomingAppointments")}
          </Text>
          <Stack gap="xs">
            {data?.upcoming_appointments?.length ? (
              data.upcoming_appointments.map((a) => (
                <Group key={a.id} justify="space-between" wrap="nowrap">
                  <Group gap="sm" wrap="nowrap">
                    <Badge variant="light" color="blue">
                      {dayjs(a.scheduled_at).format("DD MMM, HH:mm")}
                    </Badge>
                    <Text size="sm">
                      {a.first_name} {a.last_name}
                    </Text>
                  </Group>
                  <Text size="xs" c="dimmed" truncate maw={220}>
                    {a.reason || a.status}
                  </Text>
                </Group>
              ))
            ) : (
              <Text c="dimmed" size="sm" ta="center" py="md">
                {t("dashboard.noUpcoming")}
              </Text>
            )}
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}
