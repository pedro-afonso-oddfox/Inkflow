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
  // Brand
  primary: "#9333ea",       // Purple — main CTA, active states
  primaryDim: "#6d28d9",    // Darker purple — disabled primary
  primaryLight: "#c084fc",  // Light purple — secondary text on purple bg

  // Backgrounds
  bgBase: "#0D0D0D",        // Screen background
  bgCard: "#1A1A1A",        // Card / input background
  bgCardElevated: "#252525", // Slightly lighter card
  bgBorder: "#2E2E2E",      // Borders, dividers

  // Text
  textPrimary: "#FAFAFA",   // Headings, body text
  textSecondary: "#A3A3A3", // Labels, hints
  textTertiary: "#525252",  // Placeholder, muted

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

  // Font weights (React Native uses string literals)
  regular: "400" as const,
  medium: "500" as const,
  semibold: "600" as const,
  bold: "700" as const,
  extrabold: "800" as const,
} as const;
