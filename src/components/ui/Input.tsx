/**
 * INPUT COMPONENT
 *
 * 📚 LESSON: A controlled input in React Native.
 * "Controlled" means React owns the value — you pass it in via `value`
 * and get updates via `onChangeText`. This is the standard pattern.
 *
 * This component also integrates with react-hook-form via the `Controller`
 * wrapper pattern — you'll see this used in form screens.
 *
 * Accessibility: label is used as accessibilityLabel; error message is
 * announced via accessibilityHint on the TextInput.
 */

import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  TextInputProps,
} from "react-native";
import { useTranslation } from "react-i18next";
import { colors, spacing, radii, typography } from "@theme";

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  hint?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  isPassword?: boolean;
}

export function Input({
  label,
  error,
  hint,
  leftIcon,
  rightIcon,
  isPassword = false,
  style,
  ...props
}: InputProps) {
  const { t } = useTranslation();
  const [isFocused, setIsFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const borderColor = error ? colors.error : isFocused ? colors.accentLine : colors.bgBorder;

  return (
    <View style={{ marginBottom: spacing.lg }}>
      {label && (
        <Text
          style={{
            color: colors.textSecondary,
            fontSize: typography.base,
            fontWeight: typography.semibold,
            marginBottom: 6,
            textTransform: "uppercase",
            letterSpacing: 0.5,
          }}
          accessible={false}
        >
          {label}
        </Text>
      )}

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          backgroundColor: colors.bgCard,
          borderWidth: 1.5,
          borderColor,
          borderRadius: radii.md,
          paddingHorizontal: 14,
        }}
      >
        {leftIcon && (
          <View style={{ marginRight: 10 }} accessible={false}>{leftIcon}</View>
        )}

        <TextInput
          style={[
            {
              flex: 1,
              color: colors.textPrimary,
              fontSize: typography.lg,
              paddingVertical: 14,
            },
            style,
          ]}
          placeholderTextColor={colors.textTertiary}
          secureTextEntry={isPassword && !showPassword}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          // Accessibility
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          {...(error ? { accessibilityInvalid: true } : {})}
          {...props}
        />

        {isPassword ? (
          <TouchableOpacity
            onPress={() => setShowPassword((v) => !v)}
            style={{ padding: 4 }}
            accessibilityRole="button"
            accessibilityLabel={showPassword ? t("ui.hidePassword") : t("ui.showPassword")}
          >
            <Text style={{ color: colors.textSecondary, fontSize: typography.base }}>
              {showPassword ? t("ui.hide") : t("ui.show")}
            </Text>
          </TouchableOpacity>
        ) : (
          rightIcon && <View style={{ marginLeft: 10 }} accessible={false}>{rightIcon}</View>
        )}
      </View>

      {error && (
        <Text
          style={{ color: colors.error, fontSize: typography.sm, marginTop: 4 }}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
        >
          {error}
        </Text>
      )}
      {hint && !error && (
        <Text style={{ color: colors.textTertiary, fontSize: typography.sm, marginTop: 4 }}>
          {hint}
        </Text>
      )}
    </View>
  );
}
