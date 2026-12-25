export type ThemeId = "sage" | "sand" | "ocean" | "lavender" | "rose";

export interface AppTheme {
  id: ThemeId;
  name: string;
  isDefault?: boolean;
  /** Top gradient stop & navbar pill surface */
  gradientTop: string;
  /** Mid gradient stop & active navbar circle */
  gradientMid: string;
  /** Bottom gradient stop */
  gradientBottom: string;
  /** Secondary muted text / icons */
  muted: string;
  /** Primary dark controls */
  charcoal: string;
  /** Highest-contrast ink */
  ink: string;
  swatches: readonly [string, string, string, string, string, string];
}

export const APP_THEMES: AppTheme[] = [
  {
    id: "sage",
    name: "Botanical Sage",
    isDefault: true,
    gradientTop: "#ebf1ed",
    gradientMid: "#b9cabe",
    gradientBottom: "#81938a",
    muted: "#50605a",
    charcoal: "#2d2e2b",
    ink: "#121212",
    swatches: ["#ebf1ed", "#b9cabe", "#81938a", "#50605a", "#2d2e2b", "#121212"],
  },
  {
    id: "sand",
    name: "Warm Sand",
    gradientTop: "#f5f0e8",
    gradientMid: "#d9cbb6",
    gradientBottom: "#a59782",
    muted: "#615648",
    charcoal: "#312b24",
    ink: "#121212",
    swatches: ["#f5f0e8", "#d9cbb6", "#a59782", "#615648", "#312b24", "#121212"],
  },
  {
    id: "ocean",
    name: "Mist Ocean",
    gradientTop: "#ebf2f5",
    gradientMid: "#b8cdd9",
    gradientBottom: "#7f99a8",
    muted: "#465d6b",
    charcoal: "#243138",
    ink: "#121212",
    swatches: ["#ebf2f5", "#b8cdd9", "#7f99a8", "#465d6b", "#243138", "#121212"],
  },
  {
    id: "lavender",
    name: "Soft Lavender",
    gradientTop: "#f1edf5",
    gradientMid: "#cdc0da",
    gradientBottom: "#9687a6",
    muted: "#594c66",
    charcoal: "#2d2733",
    ink: "#121212",
    swatches: ["#f1edf5", "#cdc0da", "#9687a6", "#594c66", "#2d2733", "#121212"],
  },
  {
    id: "rose",
    name: "Muted Rose",
    gradientTop: "#f5ecee",
    gradientMid: "#dabec3",
    gradientBottom: "#a8858b",
    muted: "#664b50",
    charcoal: "#332528",
    ink: "#121212",
    swatches: ["#f5ecee", "#dabec3", "#a8858b", "#664b50", "#332528", "#121212"],
  },
];

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getThemeById(id?: ThemeId): AppTheme {
  return APP_THEMES.find((theme) => theme.id === id) ?? APP_THEMES[0];
}
