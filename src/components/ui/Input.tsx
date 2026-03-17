/**
 * INPUT COMPONENT
 *
 * 📚 LESSON: A controlled input in React Native.
 * "Controlled" means React owns the value — you pass it in via `value`
 * and get updates via `onChangeText`. This is the standard pattern.
 *
 * This component also integrates with react-hook-form via the `Controller`
 * wrapper pattern — you'll see this used in form screens.
 */

import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  TextInputProps,
} from "react-native";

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
  const [isFocused, setIsFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const borderColor = error ? "#ef4444" : isFocused ? "#9333ea" : "#2E2E2E";

  return (
    <View style={{ marginBottom: 16 }}>
      {label && (
        <Text
          style={{
            color: "#A3A3A3",
            fontSize: 13,
            fontWeight: "600",
            marginBottom: 6,
            textTransform: "uppercase",
            letterSpacing: 0.5,
          }}
        >
          {label}
        </Text>
      )}

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          backgroundColor: "#1A1A1A",
          borderWidth: 1.5,
          borderColor,
          borderRadius: 12,
          paddingHorizontal: 14,
        }}
      >
        {leftIcon && (
          <View style={{ marginRight: 10 }}>{leftIcon}</View>
        )}

        <TextInput
          style={[
            {
              flex: 1,
              color: "#FAFAFA",
              fontSize: 15,
              paddingVertical: 14,
            },
            style,
          ]}
          placeholderTextColor="#525252"
          secureTextEntry={isPassword && !showPassword}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          {...props}
        />

        {isPassword ? (
          <TouchableOpacity
            onPress={() => setShowPassword((v) => !v)}
            style={{ padding: 4 }}
          >
            <Text style={{ color: "#A3A3A3", fontSize: 13 }}>
              {showPassword ? "Hide" : "Show"}
            </Text>
          </TouchableOpacity>
        ) : (
          rightIcon && <View style={{ marginLeft: 10 }}>{rightIcon}</View>
        )}
      </View>

      {error && (
        <Text style={{ color: "#ef4444", fontSize: 12, marginTop: 4 }}>
          {error}
        </Text>
      )}
      {hint && !error && (
        <Text style={{ color: "#525252", fontSize: 12, marginTop: 4 }}>
          {hint}
        </Text>
      )}
    </View>
  );
}
