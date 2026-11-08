import { Badge, Group, Radio, Select, SimpleGrid, Stack, Text, TextInput } from "@mantine/core";
import dayjs from "dayjs";
import { useTranslation } from "react-i18next";

export const SCREENING = [
  { field: "has_allergies", key: "allergies" },
  { field: "has_htn", key: "htn" },
  { field: "has_dm", key: "dm" },
  { field: "has_ihd", key: "ihd" },
  { field: "has_urological_intervention", key: "ui" },
];

export const screeningFrom = (patient) => ({
  ...Object.fromEntries(SCREENING.map(({ field }) => [field, patient?.[field] ?? null])),
  dm_type: patient?.dm_type ?? "",
});

export const screeningComplete = (form) =>
  SCREENING.every(({ field }) => typeof form[field] === "boolean");

// Inserts the dashes as digits are typed: 12345-1234567-1.
export function formatCnic(value) {
  const digits = value.replace(/\D/g, "").slice(0, 13);
  return [digits.slice(0, 5), digits.slice(5, 12), digits.slice(12)].filter(Boolean).join("-");
}

export const isValidCnic = (value) => /^\d{5}-\d{7}-\d$/.test(value);

export const isAdult = (dob) => !!dob && dayjs().diff(dayjs(dob), "year") >= 18;

export function calculateBmi(weightKg, heightCm) {
  const weight = Number(weightKg);
  const height = Number(heightCm);
  if (!(weight > 0) || !(height > 0)) return null;
  return (weight / (height / 100) ** 2).toFixed(1);
}

function YesNo({ label, value, onChange, error }) {
  const { t } = useTranslation();
  const selected = value === true ? "yes" : value === false ? "no" : "";
  return (
    <Radio.Group label={label} value={selected} onChange={(v) => onChange(v === "yes")} error={error} withAsterisk>
      <Group gap="lg" mt={4}>
        <Radio value="yes" label={t("intake.yes")} />
        <Radio value="no" label={t("intake.no")} />
      </Group>
    </Radio.Group>
  );
}

// `form` holds the screening answers; `set` is (field) => (value) => void.
export function ScreeningFields({ form, set, showErrors }) {
  const { t } = useTranslation();
  const dmTypes = ["Type 1", "Type 2"].map((v) => ({ value: v, label: t(`enums.dmType.${v}`, v) }));
  return (
    <Stack gap="sm">
      <Text fw={600} size="sm">
        {t("intake.screeningTitle")}
      </Text>
      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
        {SCREENING.map(({ field, key }) => (
          <YesNo
            key={field}
            label={t(`intake.screening.${key}`)}
            value={form[field]}
            onChange={set(field)}
            error={showErrors && typeof form[field] !== "boolean" ? t("intake.answerRequired") : undefined}
          />
        ))}
        {form.has_dm === true && (
          <Select
            label={t("intake.dmType")}
            clearable
            data={dmTypes}
            value={form.dm_type || ""}
            onChange={(v) => set("dm_type")(v ?? "")}
          />
        )}
      </SimpleGrid>
    </Stack>
  );
}

export function VitalsFields({ weight, height, onWeight, onHeight }) {
  const { t } = useTranslation();
  const bmi = calculateBmi(weight, height);
  return (
    <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="md">
      <TextInput
        label={t("intake.weight")}
        type="number"
        step="0.1"
        min={1}
        max={400}
        value={weight}
        onChange={(e) => onWeight(e.currentTarget.value)}
      />
      <TextInput
        label={t("intake.height")}
        type="number"
        step="0.1"
        min={30}
        max={250}
        value={height}
        onChange={(e) => onHeight(e.currentTarget.value)}
      />
      <TextInput label={t("intake.bmi")} value={bmi ?? "—"} readOnly variant="filled" />
    </SimpleGrid>
  );
}

// One badge per screening answer. Yes stands out; unanswered is marked as such.
export function ScreeningBadges({ patient }) {
  const { t } = useTranslation();
  return (
    <Group gap={6}>
      {SCREENING.map(({ field, key }) => {
        const value = patient[field];
        const answer =
          value === true ? t("intake.yes") : value === false ? t("intake.no") : t("intake.notAsked");
        const dmDetail = field === "has_dm" && value && patient.dm_type ? ` (${t(`enums.dmType.${patient.dm_type}`, patient.dm_type)})` : "";
        return (
          <Badge
            key={field}
            size="sm"
            color={value === true ? "red" : "gray"}
            variant={value === null || value === undefined ? "outline" : value ? "filled" : "light"}
          >
            {t(`intake.short.${key}`)}: {answer}
            {dmDetail}
          </Badge>
        );
      })}
    </Group>
  );
}
