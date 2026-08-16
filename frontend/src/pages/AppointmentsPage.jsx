import { Title, Text, Paper, Table, Badge, Center, Loader, Alert, Group } from "@mantine/core";
import { IconAlertCircle } from "@tabler/icons-react";
import dayjs from "dayjs";
import { useTranslation } from "react-i18next";
import { useAppointments } from "../hooks/queries.js";

const statusColor = {
  scheduled: "blue",
  confirmed: "teal",
  checked_in: "grape",
  completed: "green",
  cancelled: "red",
  no_show: "gray",
};

export default function AppointmentsPage() {
  const { t } = useTranslation();
  const { data = [], isLoading, isError, error } = useAppointments();

  return (
    <>
      <Title order={2} mb="xs">
        {t("appointments.title")}
      </Title>
      <Text c="dimmed" size="sm" mb="lg">
        {t("appointments.count", { count: data.length })}
      </Text>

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
        ) : data.length ? (
          <Table.ScrollContainer minWidth={600}>
            <Table verticalSpacing="sm" highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{t("appointments.col.when")}</Table.Th>
                  <Table.Th>{t("appointments.col.patient")}</Table.Th>
                  <Table.Th>{t("appointments.col.reason")}</Table.Th>
                  <Table.Th>{t("appointments.col.status")}</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {data.map((a) => (
                  <Table.Tr key={a.id}>
                    <Table.Td>{dayjs(a.scheduled_at).format("DD MMM YYYY, HH:mm")}</Table.Td>
                    <Table.Td>
                      <Group gap={6} wrap="nowrap">
                        <Text size="sm" fw={500}>
                          {a.first_name} {a.last_name}
                        </Text>
                        <Text size="xs" c="dimmed" ff="monospace">
                          {a.mrn}
                        </Text>
                      </Group>
                    </Table.Td>
                    <Table.Td>{a.reason || "—"}</Table.Td>
                    <Table.Td>
                      <Badge variant="light" color={statusColor[a.status] || "gray"}>
                        {t(`enums.apptStatus.${a.status}`, a.status)}
                      </Badge>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        ) : (
          <Text c="dimmed" ta="center" py="xl">
            {t("appointments.none")}
          </Text>
        )}
      </Paper>
    </>
  );
}
