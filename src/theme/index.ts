/**
 * DESIGN TOKENS
 *
 * Single source of truth for all visual constants in InkFlow.
 * Import from here instead of hardcoding hex values in components.
 *
 * Usage:
 *   import { colors, spacing, radii, typography } from "@theme";
 */

// ─── Colors ───────────────────────────────────────────────────────────────────

export const colors = {
  // Brand — "ink & bone": warm black, bone white, flash-sheet red
  primary: "#C8402B",       // Flash red FILL for buttons and selected states (5.6:1 with bone text)
  primaryDim: "#7A2A1E",    // Disabled primary fill
  primaryLight: "#F2A595",  // Soft red text on red-tinted backgrounds
  accent: "#F07A66",        // Flash red TEXT and icons on dark backgrounds (6.6:1 on bgBase)
  accentLine: "#E8553F",    // Red borders, dots and focus rings
  tape: "#F2CF7A",          // Evidence-marker yellow (body map, highlights)
  onPrimary: "#EDE6DA",     // Text on primary fills

  // Backgrounds
  bgBase: "#121110",        // Screen background
  bgCard: "#1C1A18",        // Card / input background
  bgCardElevated: "#26231F", // Slightly lighter card
  bgBorder: "#34302B",      // Borders, dividers

  // Text
  textPrimary: "#EDE6DA",   // Headings, body text
  textSecondary: "#A39C90", // Labels, hints
  textTertiary: "#8A8378",  // Placeholder, muted

  // Semantic
  success: "#10b981",
  successBg: "#052e16",
  warning: "#f59e0b",
  warningBg: "#422006",
  error: "#ef4444",
  errorBg: "#450a0a",
  info: "#38bdf8",
  infoBg: "#0c1a2e",
} as const;

// ─── Spacing ──────────────────────────────────────────────────────────────────

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 40,
} as const;

// ─── Border Radii ─────────────────────────────────────────────────────────────

export const radii = {
  sm: 8,
  md: 12,
  lg: 14,
  xl: 16,
  full: 9999,
} as const;

// ─── Typography ───────────────────────────────────────────────────────────────

export const typography = {
  // Font sizes
  xs: 11,
  sm: 12,
  base: 13,
  md: 14,
  lg: 15,
  xl: 16,
  xxl: 17,
  h3: 20,
  h2: 24,
  h1: 32,
  display: 44,

  // Font weights (React Native uses string literals)
  regular: "400" as const,
  medium: "500" as const,
  semibold: "600" as const,
  bold: "700" as const,
  extrabold: "800" as const,
} as const;

// ─── Fonts ────────────────────────────────────────────────────────────────────
// Loaded in app/_layout.tsx with expo-font. Display = stencil, for the logo and
// screen titles only; body text stays Inter for legibility.

export const fonts = {
  display: "BigShouldersStencilDisplay_900Black",
  displayBold: "BigShouldersStencilDisplay_700Bold",
  body: "Inter_400Regular",
  bodyMedium: "Inter_500Medium",
  bodySemibold: "Inter_600SemiBold",
  bodyBold: "Inter_700Bold",
} as const;
