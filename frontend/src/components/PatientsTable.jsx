import { Table, Badge, Group, ActionIcon, Text, Anchor, Tooltip } from "@mantine/core";
import { IconPencil, IconTrash, IconUserCheck } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString();
}

const genderColor = { Male: "blue", Female: "pink", Other: "grape" };

// Links and buttons inside a row must not also trigger the row's own click.
const stopRowClick = (e) => e.stopPropagation();

export default function PatientsTable({ patients, canEdit, canDelete, canCheckIn, onEdit, onDelete, onView, onCheckIn }) {
  const { t } = useTranslation();
  const showActions = canEdit || canDelete || canCheckIn;

  if (patients.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="xl">
        {t("patients.noneFound")}
      </Text>
    );
  }

  return (
    <Table.ScrollContainer minWidth={820}>
      <Table highlightOnHover verticalSpacing="sm">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>{t("patients.col.mrn")}</Table.Th>
            <Table.Th>{t("patients.col.name")}</Table.Th>
            <Table.Th>{t("patients.col.cnic")}</Table.Th>
            <Table.Th>{t("patients.col.dob")}</Table.Th>
            <Table.Th>{t("patients.col.gender")}</Table.Th>
            <Table.Th>{t("patients.col.phone")}</Table.Th>
            <Table.Th>{t("patients.col.city")}</Table.Th>
            <Table.Th>{t("patients.col.lastVisit")}</Table.Th>
            {showActions && <Table.Th w={120}></Table.Th>}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {patients.map((p) => {
            const waiting = !!p.waiting_visit_id;
            return (
              <Table.Tr
                key={p.id}
                className={waiting ? "row-waiting" : undefined}
                style={{ cursor: "pointer" }}
                onClick={() => onView(p)}
              >
                <Table.Td>
                  <Text size="sm" ff="monospace" c="dimmed">
                    {p.mrn || "—"}
                  </Text>
                </Table.Td>
                <Table.Td>
                  <Group gap={6} wrap="nowrap">
                    <Text size="sm" fw={600} c="brand">
                      {p.first_name} {p.last_name}
                    </Text>
                    {waiting && (
                      <Badge size="sm" color={p.is_new_patient ? "orange" : "blue"}>
                        {p.is_new_patient ? t("patients.badgeNew") : t("patients.badgeFollowUp")}
                      </Badge>
                    )}
                  </Group>
                  {p.guardian_name && (
                    <Text size="xs" c="dimmed">
                      {p.guardian_relation ? `${t(`enums.relation.${p.guardian_relation}`, p.guardian_relation)}: ` : ""}
                      {p.guardian_name}
                    </Text>
                  )}
                </Table.Td>
                <Table.Td>
                  <Text size="sm" ff="monospace">
                    {p.cnic || "—"}
                  </Text>
                </Table.Td>
                <Table.Td>{formatDate(p.date_of_birth)}</Table.Td>
                <Table.Td>
                  {p.gender ? (
                    <Badge variant="light" color={genderColor[p.gender] || "gray"} size="sm">
                      {t(`enums.gender.${p.gender}`, p.gender)}
                    </Badge>
                  ) : (
                    "—"
                  )}
                </Table.Td>
                <Table.Td>
                  {p.phone ? (
                    <Anchor href={`tel:${p.phone}`} size="sm" onClick={stopRowClick}>
                      {p.phone}
                    </Anchor>
                  ) : (
                    "—"
                  )}
                </Table.Td>
                <Table.Td>{p.city || "—"}</Table.Td>
                <Table.Td>{formatDate(p.last_visit_at)}</Table.Td>
                {showActions && (
                  <Table.Td onClick={stopRowClick}>
                    <Group gap={4} justify="flex-end" wrap="nowrap">
                      {canCheckIn && !waiting && (
                        <Tooltip label={t("patients.checkIn")} withArrow>
                          <ActionIcon variant="subtle" color="brand" aria-label={t("patients.checkIn")} onClick={() => onCheckIn(p)}>
                            <IconUserCheck size={16} />
                          </ActionIcon>
                        </Tooltip>
                      )}
                      {canEdit && (
                        <Tooltip label={t("common.edit")} withArrow>
                          <ActionIcon variant="subtle" color="gray" aria-label={t("common.edit")} onClick={() => onEdit(p)}>
                            <IconPencil size={16} />
                          </ActionIcon>
                        </Tooltip>
                      )}
                      {canDelete && (
                        <Tooltip label={t("common.delete")} withArrow>
                          <ActionIcon variant="subtle" color="red" aria-label={t("common.delete")} onClick={() => onDelete(p)}>
                            <IconTrash size={16} />
                          </ActionIcon>
                        </Tooltip>
                      )}
                    </Group>
                  </Table.Td>
                )}
              </Table.Tr>
            );
          })}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}
