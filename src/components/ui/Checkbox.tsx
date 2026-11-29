/**
 * CHECKBOX
 *
 * A labelled checkbox with an optional error line. The whole row is the
 * touch target (at least 44pt tall), announced to screen readers as a
 * checkbox with its checked state.
 */

import React from "react";
import { View, Text, Pressable } from "react-native";
import { colors, spacing, radii, typography } from "@theme";

interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  error?: string;
  testID?: string;
}

export function Checkbox({ checked, onChange, label, error, testID }: CheckboxProps) {
  return (
    <View style={{ marginBottom: spacing.md }}>
      <Pressable
        testID={testID}
        onPress={() => onChange(!checked)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        accessibilityLabel={label}
        style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 44 }}
      >
        <View
          style={{
            width: 22,
            height: 22,
            borderRadius: radii.sm / 2,
            borderWidth: 2,
            borderColor: error ? colors.error : checked ? colors.primary : colors.textSecondary,
            backgroundColor: checked ? colors.primary : "transparent",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {checked && (
            <Text style={{ color: colors.textPrimary, fontSize: 14, fontWeight: typography.bold, lineHeight: 16 }}>
              ✓
            </Text>
          )}
        </View>
        <Text style={{ flex: 1, color: colors.textPrimary, fontSize: typography.md, lineHeight: 20 }}>
          {label}
        </Text>
      </Pressable>
      {error ? (
        <Text style={{ color: colors.error, fontSize: typography.sm, marginLeft: 34 }}>{error}</Text>
      ) : null}
    </View>
  );
}
