/**
 * BUTTON COMPONENT
 *
 * 📚 LESSON: A design system component is a reusable, styled building block.
 * Instead of styling every button individually, we define ALL button variants
 * here and import this component everywhere. Consistent UI, zero duplication.
 *
 * This Button supports:
 * - variant: primary (purple), secondary (outlined), ghost (text only), danger
 * - size: sm, md, lg
 * - loading state (shows spinner, disables press)
 * - icon support (left or right)
 * - full accessibility (role, label, state)
 */

import React from "react";
import {
  TouchableOpacity,
  Text,
  ActivityIndicator,
  View,
  TouchableOpacityProps,
} from "react-native";
import { useTranslation } from "react-i18next";
import { colors, spacing, radii, typography } from "@theme";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends TouchableOpacityProps {
  children: React.ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
  /** Override the default accessibility label (defaults to button text). */
  accessibilityLabel?: string;
  /** Describes what happens when the button is pressed. */
  accessibilityHint?: string;
}

export function Button({
  children,
  variant = "primary",
  size = "md",
  isLoading = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  disabled,
  onPress,
  style,
  accessibilityLabel,
  accessibilityHint,
  ...props
}: ButtonProps) {
  const { t } = useTranslation();
  const isDisabled = disabled || isLoading;

  // ─── Style maps ──────────────────────────────────────────────────────────────
  const containerStyles = {
    primary: {
      backgroundColor: isDisabled ? colors.primaryDim : colors.primary,
      borderWidth: 0,
    },
    secondary: {
      backgroundColor: "transparent",
      borderWidth: 1.5,
      borderColor: colors.accentLine,
    },
    ghost: {
      backgroundColor: "transparent",
      borderWidth: 0,
    },
    danger: {
      backgroundColor: isDisabled ? "#b91c1c" : colors.error,
      borderWidth: 0,
    },
  };

  const textStyles = {
    primary: { color: colors.onPrimary },
    secondary: { color: colors.accent },
    ghost: { color: colors.textSecondary },
    danger: { color: colors.textPrimary },
  };

  const sizeStyles = {
    sm: { paddingVertical: spacing.sm, paddingHorizontal: spacing.lg, borderRadius: radii.sm },
    md: { paddingVertical: spacing.md, paddingHorizontal: spacing.xl, borderRadius: radii.md },
    lg: { paddingVertical: spacing.lg, paddingHorizontal: spacing.xxl, borderRadius: radii.lg },
  };

  const textSizeStyles = {
    sm: { fontSize: typography.base, fontWeight: typography.semibold },
    md: { fontSize: typography.lg, fontWeight: typography.semibold },
    lg: { fontSize: typography.xxl, fontWeight: typography.bold },
  };

  // Derive a plain-text label for screen readers when children is a string
  const derivedLabel =
    accessibilityLabel ??
    (typeof children === "string" ? children : undefined);

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      disabled={isDisabled}
      onPress={isDisabled ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={derivedLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!isDisabled, busy: isLoading }}
      style={[
        {
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          opacity: isDisabled ? 0.6 : 1,
          alignSelf: fullWidth ? "stretch" : "auto",
        },
        containerStyles[variant],
        sizeStyles[size],
        style,
      ]}
      {...props}
    >
      {isLoading ? (
        <ActivityIndicator
          color={variant === "secondary" || variant === "ghost" ? colors.accent : colors.onPrimary}
          size="small"
          accessibilityLabel={t("ui.loading")}
        />
      ) : (
        <>
          {leftIcon && <View style={{ marginRight: spacing.sm }} accessible={false}>{leftIcon}</View>}
          <Text style={[textStyles[variant], textSizeStyles[size]]}>
            {children}
          </Text>
          {rightIcon && <View style={{ marginLeft: spacing.sm }} accessible={false}>{rightIcon}</View>}
        </>
      )}
    </TouchableOpacity>
  );
}
