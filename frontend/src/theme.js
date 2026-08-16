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
  "#00727a", // 8 — primary (dark)
  "#005a61",
];

// Custom dark scale: a teal-tinted slate that's a touch lighter than Mantine's
// default (body uses dark[7]). Surfaces (dark[6]) stay lighter than the body so
// cards still read as raised. Ordered lightest (0) -> darkest (9).
const dark = [
  "#cdd6d9", // 0 — primary text
  "#b2bec2", // 1
  "#93a1a6", // 2 — dimmed text
  "#6b7a80", // 3
  "#46545a", // 4 — borders
  "#37474d", // 5
  "#2b383d", // 6 — surfaces (Paper/Card, header, navbar)
  "#223035", // 7 — body background (lighter than default #1A1B1E)
  "#1a2529", // 8
  "#121a1d", // 9
];

export const theme = createTheme({
  primaryColor: "brand",
  primaryShade: { light: 6, dark: 8 },
  colors: { brand, dark },

  // Elegant pairing: Fraunces (optical serif) for headings, Inter for UI/body,
  // JetBrains Mono for identifiers (MRN, CNIC). All self-hosted, no CDN.
  fontFamily: "Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
  fontFamilyMonospace: "JetBrains Mono, ui-monospace, Consolas, monospace",
  headings: {
    fontFamily: "Fraunces, Georgia, 'Times New Roman', serif",
    fontWeight: "600",
    sizes: {
      h1: { fontSize: "2.1rem", lineHeight: "1.2" },
      h2: { fontSize: "1.6rem", lineHeight: "1.25" },
      h3: { fontSize: "1.3rem", lineHeight: "1.3" },
      h4: { fontSize: "1.1rem", lineHeight: "1.35" },
    },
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
