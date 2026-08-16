import { Table, Badge, Group, ActionIcon, Text, Anchor, Tooltip, UnstyledButton } from "@mantine/core";
import { IconPencil, IconTrash } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString();
}

const genderColor = { Male: "blue", Female: "pink", Other: "grape" };

export default function PatientsTable({ patients, canEdit, canDelete, onEdit, onDelete, onView }) {
  const { t } = useTranslation();
  const showActions = canEdit || canDelete;

  if (patients.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="xl">
        {t("patients.noneFound")}
      </Text>
    );
  }

  return (
    <Table.ScrollContainer minWidth={720}>
      <Table striped highlightOnHover verticalSpacing="sm">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>{t("patients.col.mrn")}</Table.Th>
            <Table.Th>{t("patients.col.name")}</Table.Th>
            <Table.Th>{t("patients.col.cnic")}</Table.Th>
            <Table.Th>{t("patients.col.dob")}</Table.Th>
            <Table.Th>{t("patients.col.gender")}</Table.Th>
            <Table.Th>{t("patients.col.phone")}</Table.Th>
            <Table.Th>{t("patients.col.city")}</Table.Th>
            {showActions && <Table.Th w={90}></Table.Th>}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {patients.map((p) => (
            <Table.Tr key={p.id}>
              <Table.Td>
                <Text size="sm" ff="monospace" c="dimmed">
                  {p.mrn || "—"}
                </Text>
              </Table.Td>
              <Table.Td>
                {onView ? (
                  <UnstyledButton onClick={() => onView(p)}>
                    <Text size="sm" fw={600} c="brand">
                      {p.first_name} {p.last_name}
                    </Text>
                  </UnstyledButton>
                ) : (
                  <Text size="sm" fw={600}>
                    {p.first_name} {p.last_name}
                  </Text>
                )}
                {p.guardian_name && (
                  <Text size="xs" c="dimmed">
                    {p.guardian_relation ? `${p.guardian_relation}: ` : ""}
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
                {p.phone ? <Anchor href={`tel:${p.phone}`} size="sm">{p.phone}</Anchor> : "—"}
              </Table.Td>
              <Table.Td>{p.city || "—"}</Table.Td>
              {showActions && (
                <Table.Td>
                  <Group gap={4} justify="flex-end" wrap="nowrap">
                    {canEdit && (
                      <Tooltip label="Edit" withArrow>
                        <ActionIcon variant="subtle" color="gray" onClick={() => onEdit(p)}>
                          <IconPencil size={16} />
                        </ActionIcon>
                      </Tooltip>
                    )}
                    {canDelete && (
                      <Tooltip label="Delete" withArrow>
                        <ActionIcon variant="subtle" color="red" onClick={() => onDelete(p)}>
                          <IconTrash size={16} />
                        </ActionIcon>
                      </Tooltip>
                    )}
                  </Group>
                </Table.Td>
              )}
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}
