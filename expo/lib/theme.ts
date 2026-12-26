import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Hex mirror of the RGB channels in global.css — change a token in both places.
// The idea: a hand-delivered letterpress invitation, opened under warm champagne light and signed in gold ink.
// Keys below `input` belong to the invitation's own objects (paper, envelope, gold foil, light) and motion verb: unfold.
export const palette = {
  light: {
    background: "#eadbbd",
    foreground: "#3a2c1a",
    card: "#fbf6ea",
    cardForeground: "#3d2f1e",
    primary: "#8a6418",
    primaryForeground: "#ffffff",
    secondary: "#e0cfad",
    secondaryForeground: "#3a2c1a",
    muted: "#e0cfad",
    mutedForeground: "#635238",
    destructive: "#d70015",
    destructiveForeground: "#ffffff",
    border: "#d9c7a3",
    input: "#e0cfad",
    groundCenter: "#fff7e6",
    groundEdge: "#d3b988",
    paper: "#fbf6ea",
    paperEdge: "#e3d3b0",
    paperInk: "#4a3a26",
    paperInkSoft: "#6f5c3e",
    envelope: "#f6ecd8",
    envelopeMid: "#eadcc0",
    envelopeShade: "#d8c7a2",
    envelopeLine: "#c2ad82",
    liner: "#c9a655",
    linerDeep: "#8f6a22",
    goldDeep: "#8c6316",
    gold: "#c2942f",
    goldLight: "#ecd28a",
    goldShine: "#fff4cf",
    glow: "#ffe6a0",
    glowClear: "#ffe6a000",
    shadow: "#3a2a10",
    shadowClear: "#3a2a1000",
    shine: "#ffffffb3",
    shineClear: "#ffffff00",
    maskOn: "#ffffff",
    maskOff: "#000000",
  },
  dark: {
    background: "#17110a",
    foreground: "#f5ecd9",
    card: "#241a10",
    cardForeground: "#f5ecd9",
    primary: "#d9b25a",
    primaryForeground: "#1b1408",
    secondary: "#2b2014",
    secondaryForeground: "#f5ecd9",
    muted: "#2b2014",
    mutedForeground: "#b8a684",
    destructive: "#ff453a",
    destructiveForeground: "#000000",
    border: "#3a2c1a",
    input: "#2b2014",
    groundCenter: "#4a3518",
    groundEdge: "#0d0904",
    paper: "#f6eedd",
    paperEdge: "#d9c8a4",
    paperInk: "#4a3a26",
    paperInkSoft: "#6f5c3e",
    envelope: "#eee2c9",
    envelopeMid: "#e0d0b0",
    envelopeShade: "#c9b68e",
    envelopeLine: "#ad976b",
    liner: "#c9a655",
    linerDeep: "#8f6a22",
    goldDeep: "#8c6316",
    gold: "#c2942f",
    goldLight: "#ecd28a",
    goldShine: "#fff4cf",
    glow: "#ffdf8f",
    glowClear: "#ffdf8f00",
    shadow: "#000000",
    shadowClear: "#00000000",
    shine: "#ffffffb3",
    shineClear: "#ffffff00",
    maskOn: "#ffffff",
    maskOff: "#000000",
  },
} as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = { [K in keyof (typeof palette)["light"]]: string };

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  return useColorScheme().colorScheme === "dark" ? "dark" : "light";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme): Theme {
  const colors = palette[scheme];
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};
