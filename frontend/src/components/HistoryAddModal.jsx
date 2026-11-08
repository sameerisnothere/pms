import { useState } from "react";
import { Modal, Stack, TextInput, Select, Textarea, Group, Button } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";
import { useCreateHistory } from "../hooks/queries.js";

// Field config per history type. `labelKey` -> historyModal.<key>; select fields
// carry an `optionGroup` (enums.<group>) so options keep English values with
// translated labels. `titleKey` -> historyModal.<key>.
const CONFIG = {
  allergies: {
    titleKey: "addAllergy",
    fields: [
      { name: "allergen", labelKey: "allergen", type: "text", required: true },
      { name: "reaction", labelKey: "reaction", type: "text" },
      { name: "severity", labelKey: "severity", type: "select", optionGroup: "severity", options: ["Mild", "Moderate", "Severe"] },
    ],
  },
  conditions: {
    titleKey: "addCondition",
    fields: [
      { name: "condition", labelKey: "condition", type: "text", required: true },
      { name: "since", labelKey: "since", type: "date" },
      { name: "status", labelKey: "status", type: "select", optionGroup: "conditionStatus", options: ["active", "resolved", "chronic"] },
      { name: "notes", labelKey: "notes", type: "textarea" },
    ],
  },
  surgical: {
    titleKey: "addSurgery",
    fields: [
      { name: "procedure", labelKey: "procedure", type: "text", required: true },
      { name: "performed_on", labelKey: "performedOn", type: "date" },
      { name: "hospital", labelKey: "hospital", type: "text" },
      { name: "notes", labelKey: "notes", type: "textarea" },
    ],
  },
  family: {
    titleKey: "addFamily",
    fields: [
      { name: "relation", labelKey: "relation", type: "text" },
      { name: "condition", labelKey: "condition", type: "text", required: true },
      { name: "notes", labelKey: "notes", type: "textarea" },
    ],
  },
};

// The form on its own, so it can also sit inside another panel. The cancel
// button only appears when onCancel is given.
export function HistoryAddForm({ type, patientId, onSaved, onCancel }) {
  const { t } = useTranslation();
  const cfg = CONFIG[type];
  const create = useCreateHistory(type, patientId);
  const [form, setForm] = useState({});
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e) {
    e.preventDefault();
    try {
      const clean = Object.fromEntries(
        Object.entries(form).map(([k, v]) => [k, v === "" ? null : v])
      );
      await create.mutateAsync({ patient_id: patientId, ...clean });
      notifications.show({ color: "teal", message: t("historyModal.saved") });
      setForm({});
      onSaved?.();
    } catch (err) {
      notifications.show({ color: "red", title: t("common.error"), message: err.message });
    }
  }

  return (
    <form onSubmit={submit}>
      <Stack gap="md">
        {cfg.fields.map((f) => {
          const val = form[f.name] ?? "";
          const label = t(`historyModal.${f.labelKey}`);
          if (f.type === "select") {
            const data = f.options.map((v) => ({ value: v, label: t(`enums.${f.optionGroup}.${v}`, v) }));
            return <Select key={f.name} label={label} data={data} clearable value={val} onChange={set(f.name)} />;
          }
          if (f.type === "textarea") {
            return (
              <Textarea key={f.name} label={label} autosize minRows={2} value={val} onChange={(e) => set(f.name)(e.currentTarget.value)} />
            );
          }
          return (
            <TextInput
              key={f.name}
              label={label}
              type={f.type === "date" ? "date" : "text"}
              required={f.required}
              value={val}
              onChange={(e) => set(f.name)(e.currentTarget.value)}
            />
          );
        })}
        <Group justify="flex-end">
          {onCancel && (
            <Button variant="default" type="button" onClick={onCancel}>
              {t("common.cancel")}
            </Button>
          )}
          <Button type="submit" loading={create.isPending}>
            {t(onCancel ? "common.save" : `historyModal.${cfg.titleKey}`)}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}

export default function HistoryAddModal({ opened, onClose, type, patientId }) {
  const { t } = useTranslation();
  const cfg = CONFIG[type];
  if (!cfg) return null;

  return (
    <Modal opened={opened} onClose={onClose} title={t(`historyModal.${cfg.titleKey}`)}>
      <HistoryAddForm type={type} patientId={patientId} onSaved={onClose} onCancel={onClose} />
    </Modal>
  );
}
