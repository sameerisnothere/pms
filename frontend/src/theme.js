import { createTheme } from "@mantine/core";

// Brand palette — a clinical teal. Mantine needs exactly 10 shades (light→dark).
// Index 6 is the default filled shade in light mode, 8 in dark.
const brand = [
  "#e3f8f9",
  "#c6ecee",
  "#9bdcdf",
  "#69cbd0",
  "#43bcc2",
  "#2bb3ba",
  "#17a5ad", // 6 — primary (light)
  "#068f97",
  "#00727a", // 8 — primary (dark) / matches the architecture diagram accent
  "#005a61",
];

// A calm slate-teal neutral so greys read as "chosen", not default.
const slate = [
  "#f5f7f8",
  "#eaeef0",
  "#d3dbde",
  "#b9c5c9",
  "#a2b1b6",
  "#93a4aa",
  "#8a9ca2",
  "#76888e",
  "#657981",
  "#546a72",
];

export const theme = createTheme({
  primaryColor: "brand",
  primaryShade: { light: 6, dark: 8 },
  colors: { brand, slate },

  // Typography: Plus Jakarta Sans for headings, Inter for UI/body,
  // JetBrains Mono for identifiers (MRN, CNIC, codes). All self-hosted.
  fontFamily:
    "Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
  fontFamilyMonospace: "JetBrains Mono, ui-monospace, Consolas, monospace",
  headings: {
    fontFamily: "Plus Jakarta Sans, Inter, sans-serif",
    fontWeight: "650",
  },

  defaultRadius: "md",
  cursorType: "pointer",

  components: {
    Button: { defaultProps: { fw: 600 } },
    Card: { defaultProps: { withBorder: true, radius: "lg" } },
    Paper: { defaultProps: { radius: "lg" } },
    Modal: { defaultProps: { radius: "lg", centered: true } },
    TextInput: { defaultProps: { radius: "md" } },
    Select: { defaultProps: { radius: "md" } },
    Table: { defaultProps: { verticalSpacing: "sm", highlightOnHover: true } },
  },
});
