import { useState } from "react";
import { Alert, Anchor, Badge, Button, Group, Modal, Paper, Stack, Text, TextInput } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";
import { patients } from "../api/endpoints.js";
import { formatCnic, isValidCnic } from "./IntakeFields.jsx";

// Reception's front door: CNIC first, so nobody gets registered twice.
export default function PatientLookupModal({ opened, onClose, onRegister, onCheckIn }) {
  const { t } = useTranslation();
  const [cnic, setCnic] = useState("");
  const [busy, setBusy] = useState(false);
  const [match, setMatch] = useState(null);
  const [showError, setShowError] = useState(false);

  async function find(e) {
    e.preventDefault();
    setShowError(true);
    if (!isValidCnic(cnic)) return;
    setBusy(true);
    try {
      const [found] = await patients.list({ cnic });
      if (found) setMatch(found);
      else onRegister(cnic);
    } catch (err) {
      notifications.show({ color: "red", title: t("common.error"), message: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal opened={opened} onClose={onClose} title={t("intake.lookupTitle")}>
      <form onSubmit={find} noValidate>
        <Stack gap="md">
          <TextInput
            label={t("form.cnic")}
            placeholder="35202-1234567-1"
            autoFocus
            value={cnic}
            onChange={(e) => {
              setCnic(formatCnic(e.currentTarget.value));
              setMatch(null);
            }}
            error={showError && !isValidCnic(cnic) ? t("form.cnicInvalid") : undefined}
          />

          {match && (
            <Paper withBorder radius="md" p="md">
              <Text size="xs" c="dimmed" mb={4}>
                {t("intake.alreadyRegistered")}
              </Text>
              <Group justify="space-between" wrap="nowrap">
                <div>
                  <Text fw={600}>
                    {match.first_name} {match.last_name}
                  </Text>
                  <Badge variant="light" color="brand" ff="monospace">
                    {match.mrn}
                  </Badge>
                </div>
                <Button disabled={!!match.waiting_visit_id} onClick={() => onCheckIn(match)}>
                  {t("patients.checkIn")}
                </Button>
              </Group>
              {match.waiting_visit_id && (
                <Alert color="yellow" mt="sm" p="xs">
                  {t("intake.alreadyWaiting")}
                </Alert>
              )}
            </Paper>
          )}

          <Group justify="space-between">
            <Anchor component="button" type="button" size="sm" onClick={() => onRegister("")}>
              {t("intake.noCnic")}
            </Anchor>
            <Button type="submit" loading={busy}>
              {t("intake.continue")}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
