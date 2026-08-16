import { Component } from "react";
import { Center, Stack, ThemeIcon, Title, Text, Button } from "@mantine/core";
import { IconMoodSad } from "@tabler/icons-react";
import i18n from "../i18n/index.js";

// Catches render-time errors so a component crash shows a recovery screen
// instead of a blank white page.
export default class ErrorBoundary extends Component {
  state = { hasError: false, error: null };

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error("Unhandled UI error:", error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <Center h="100vh" p="md">
        <Stack align="center" gap="sm" maw={420}>
          <ThemeIcon size={56} radius="xl" variant="light" color="red">
            <IconMoodSad size={30} />
          </ThemeIcon>
          <Title order={3} ta="center">
            {i18n.t("errorBoundary.title")}
          </Title>
          <Text c="dimmed" ta="center" size="sm">
            {i18n.t("errorBoundary.message")}
          </Text>
          <Button onClick={() => window.location.reload()}>{i18n.t("errorBoundary.reload")}</Button>
        </Stack>
      </Center>
    );
  }
}
