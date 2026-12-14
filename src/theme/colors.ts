export const colors = {
  primary: {
    100: "#CCF9EE",
    200: "#99F3DD",
    300: "#66EECB",
    400: "#33E8BA",
    500: "#00E2A9",
    600: "#00B587",
    700: "#008865",
    800: "#005A44",
    900: "#002D22"
  },

  secondary: {
    100: "#F4FFFC",
    200: "#EAFFF9",
    300: "#DFFFF7",
    400: "#D5FFF4",
    500: "#CAFFF1",
    600: "#A2CCC1",
    700: "#799991",
    800: "#516660",
    900: "#283330"
  },

  neutrals: {
    100: "#EAEAEA",
    200: "#BFBFBF",
    300: "#A9A9A9",
    400: "#7F7F7F",
    500: "#696969",
    600: "#545454",
    700: "#3E3E3E",
    800: "#292929",
    900: "#151515"
  },

  success: {
    100: "#D8F1E8",
    200: "#77CDAE",
    300: "#38AA81",
    400: "#17694C",
    500: "#12372A"
  },

  info: {
    100: "#CFEEF5",
    200: "#6FCDE2",
    300: "#0FACCE",
    400: "#09677C",
    500: "#064552"
  },

  warning: {
    100: "#FFF6D7",
    200: "#FFECAE",
    300: "#FFD035",
    400: "#997D20",
    500: "#665315"
  },

  // Ruby: deep enough for white text on 300 (4.7:1), with 200 for text and icons on
  // the dark screens and 500 as a dark tinted background.
  error: {
    100: "#FFE4EA",
    200: "#FF5C7F",
    300: "#E11D48",
    400: "#9F1239",
    500: "#3B0A17"
  }
} as const;

export const baseColors = {
  white: "#FFFFFF",
  black: "#000000",
  transparent: "transparent"
} as const;

export function withOpacity(hex: string, opacity: number): string {
  const value = hex.replace("#", "");
  const r = parseInt(value.substring(0, 2), 16);
  const g = parseInt(value.substring(2, 4), 16);
  const b = parseInt(value.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

export const semanticColors = {
  background: baseColors.white,
  surface: colors.secondary[100],

  textPrimary: colors.neutrals[900],
  textSecondary: colors.neutrals[600],
  textDisabled: colors.neutrals[300],

  border: colors.neutrals[200],

  actionPrimary: colors.primary[500],
  actionPrimaryPressed: colors.primary[600],
  actionPrimaryDisabled: colors.primary[200],

  success: colors.success[300],
  info: colors.info[300],
  warning: colors.warning[300],
  error: colors.error[300]
} as const;
