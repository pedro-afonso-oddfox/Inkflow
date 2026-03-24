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
 */

import React from "react";
import {
  TouchableOpacity,
  Text,
  ActivityIndicator,
  View,
  TouchableOpacityProps,
} from "react-native";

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
  ...props
}: ButtonProps) {
  const isDisabled = disabled || isLoading;

  // ─── Style maps ──────────────────────────────────────────────────────────────
  // 📖 We use plain style objects here instead of NativeWind className
  // for the button because NativeWind has trouble with dynamic variant switching.
  // For static components, className is great; for dynamic variants, inline styles work better.

  const containerStyles = {
    primary: {
      backgroundColor: isDisabled ? "#6d28d9" : "#9333ea",
      borderWidth: 0,
    },
    secondary: {
      backgroundColor: "transparent",
      borderWidth: 1.5,
      borderColor: "#9333ea",
    },
    ghost: {
      backgroundColor: "transparent",
      borderWidth: 0,
    },
    danger: {
      backgroundColor: isDisabled ? "#b91c1c" : "#ef4444",
      borderWidth: 0,
    },
  };

  const textStyles = {
    primary: { color: "#FAFAFA" },
    secondary: { color: "#9333ea" },
    ghost: { color: "#A3A3A3" },
    danger: { color: "#FAFAFA" },
  };

  const sizeStyles = {
    sm: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 8 },
    md: { paddingVertical: 12, paddingHorizontal: 24, borderRadius: 12 },
    lg: { paddingVertical: 16, paddingHorizontal: 32, borderRadius: 14 },
  };

  const textSizeStyles = {
    sm: { fontSize: 13, fontWeight: "600" as const },
    md: { fontSize: 15, fontWeight: "600" as const },
    lg: { fontSize: 17, fontWeight: "700" as const },
  };

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      disabled={isDisabled}
      onPress={isDisabled ? undefined : onPress}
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
          color={variant === "secondary" || variant === "ghost" ? "#9333ea" : "#FAFAFA"}
          size="small"
        />
      ) : (
        <>
          {leftIcon && <View style={{ marginRight: 8 }}>{leftIcon}</View>}
          <Text style={[textStyles[variant], textSizeStyles[size]]}>
            {children}
          </Text>
          {rightIcon && <View style={{ marginLeft: 8 }}>{rightIcon}</View>}
        </>
      )}
    </TouchableOpacity>
  );
}
