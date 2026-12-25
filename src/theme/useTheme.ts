import { useMemo } from "react";
import { useAuth } from "../features/user/context/AuthContext";
import { AppTheme, getThemeById, hexToRgba } from "./themes";

export interface ResolvedTheme extends AppTheme {
  /** Top light surface (#ebf1ed in Sage) */
  surface: string;
  /** Mid soft accent (#b9cabe in Sage) */
  mid: string;
  /** Bottom slate accent (#81938a in Sage) */
  slate: string;
  cardBg: string;
  cardBgStrong: string;
  cardBorder: string;
  softBg: string;
  iconBg: string;
  divider: string;
  ripple: string;
  frostedCard: {
    backgroundColor: string;
    borderWidth: number;
    borderColor: string;
  };
  inputStyle: {
    backgroundColor: string;
    borderWidth: number;
    borderColor: string;
    color: string;
  };
}

export function resolveTheme(theme: AppTheme): ResolvedTheme {
  const cardBg = hexToRgba(theme.gradientTop, 0.48);
  const cardBgStrong = hexToRgba(theme.gradientTop, 0.85);
  const cardBorder = hexToRgba(theme.gradientTop, 0.85);
  const softBg = hexToRgba(theme.gradientMid, 0.65);
  const iconBg = hexToRgba(theme.gradientMid, 0.68);
  const divider = hexToRgba(theme.gradientBottom, 0.32);
  const ripple = hexToRgba(theme.gradientBottom, 0.42);

  return {
    ...theme,
    surface: theme.gradientTop,
    mid: theme.gradientMid,
    slate: theme.gradientBottom,
    cardBg,
    cardBgStrong,
    cardBorder,
    softBg,
    iconBg,
    divider,
    ripple,
    frostedCard: {
      backgroundColor: cardBg,
      borderWidth: 0,
      borderColor: "transparent",
    },
    inputStyle: {
      backgroundColor: theme.gradientTop,
      borderWidth: 1,
      borderColor: theme.gradientBottom,
      color: theme.ink,
    },
  };
}

export function useTheme(): ResolvedTheme {
  const { preferences } = useAuth();
  return useMemo(() => resolveTheme(getThemeById(preferences.themeId)), [preferences.themeId]);
}
