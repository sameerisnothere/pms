import { Paper, Group, Text, ThemeIcon, Skeleton } from "@mantine/core";

export default function StatCard({ label, value, icon: Icon, color = "brand", hint, loading }) {
  return (
    <Paper withBorder radius="lg" p="lg">
      <Group justify="space-between" align="flex-start" wrap="nowrap">
        <div>
          <Text size="xs" tt="uppercase" fw={600} c="dimmed" lts={0.5}>
            {label}
          </Text>
          {loading ? (
            <Skeleton height={30} width={64} mt={8} radius="sm" />
          ) : (
            <Text fz={30} fw={700} lh={1.2} mt={4} className="mono-num">
              {value ?? "—"}
            </Text>
          )}
          {hint && (
            <Text size="xs" c="dimmed" mt={4}>
              {hint}
            </Text>
          )}
        </div>
        <ThemeIcon size={44} radius="md" variant="light" color={color}>
          <Icon size={24} stroke={1.7} />
        </ThemeIcon>
      </Group>
    </Paper>
  );
}
