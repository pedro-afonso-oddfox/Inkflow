import React, { useState } from "react";
import { View, Text, TouchableOpacity, Modal, Platform } from "react-native";
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import { dateLocale } from "@utils/dateLocale";
import { colors, spacing, radii, typography } from "@theme";

interface DatePickerInputProps {
  label?: string;
  value: Date | undefined;
  onChange: (date: Date) => void;
  error?: string;
  hint?: string;
  minimumDate?: Date;
  maximumDate?: Date;
  testID?: string;
  mode?: "date" | "datetime";
  placeholder?: string;
}

export function DatePickerInput({
  label,
  value,
  onChange,
  error,
  hint,
  minimumDate,
  maximumDate,
  testID,
  mode = "date",
  placeholder,
}: DatePickerInputProps) {
  const { t } = useTranslation();
  const [show, setShow] = useState(false);
  const [tempDate, setTempDate] = useState<Date>(value ?? minimumDate ?? new Date());

  const displayText = value
    ? mode === "datetime"
      ? format(value, "d MMM yyyy · HH:mm", { locale: dateLocale() })
      : format(value, "d MMM yyyy", { locale: dateLocale() })
    : null;

  const borderColor = error ? colors.error : colors.bgBorder;

  const handleOpen = () => {
    setTempDate(value ?? minimumDate ?? new Date());
    setShow(true);
  };

  const handleAndroidChange = (_: DateTimePickerEvent, selected?: Date) => {
    setShow(false);
    if (selected) onChange(selected);
  };

  const handleIOSChange = (_: DateTimePickerEvent, selected?: Date) => {
    if (selected) setTempDate(selected);
  };

  const handleIOSConfirm = () => {
    onChange(tempDate);
    setShow(false);
  };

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

      <TouchableOpacity
        testID={testID}
        onPress={handleOpen}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={{
          flexDirection: "row",
          alignItems: "center",
          backgroundColor: colors.bgCard,
          borderWidth: 1.5,
          borderColor,
          borderRadius: radii.md,
          paddingHorizontal: 14,
          paddingVertical: 14,
        }}
      >
        <Text
          style={{
            flex: 1,
            color: displayText ? colors.textPrimary : colors.textTertiary,
            fontSize: typography.lg,
          }}
        >
          {displayText ?? placeholder ?? t("ui.selectDate")}
        </Text>
        <Text style={{ color: colors.textTertiary, fontSize: 16 }}>📅</Text>
      </TouchableOpacity>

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

      {/* Android: native dialog, no modal wrapper needed */}
      {Platform.OS === "android" && show && (
        <DateTimePicker
          value={tempDate}
          mode={mode}
          minimumDate={minimumDate}
          maximumDate={maximumDate}
          onChange={handleAndroidChange}
          testID={testID ? `${testID}-picker` : undefined}
        />
      )}

      {/* iOS: wrap in modal bottom sheet with Cancel / Done */}
      {Platform.OS === "ios" && (
        <Modal
          visible={show}
          transparent
          animationType="slide"
          onRequestClose={() => setShow(false)}
        >
          <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)" }}>
            <View
              style={{
                backgroundColor: colors.bgCard,
                borderTopLeftRadius: radii.xl,
                borderTopRightRadius: radii.xl,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  padding: spacing.lg,
                  borderBottomWidth: 1,
                  borderBottomColor: colors.bgBorder,
                }}
              >
                <TouchableOpacity accessibilityRole="button" onPress={() => setShow(false)}>
                  <Text style={{ color: colors.textSecondary, fontSize: typography.xl }}>
                    {t("common.cancel")}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity accessibilityRole="button"
                  onPress={handleIOSConfirm}
                  testID={testID ? `${testID}-confirm` : undefined}
                >
                  <Text
                    style={{
                      color: colors.accent,
                      fontSize: typography.xl,
                      fontWeight: typography.bold,
                    }}
                  >
                    {t("common.done")}
                  </Text>
                </TouchableOpacity>
              </View>
              <DateTimePicker
                value={tempDate}
                mode={mode}
                display="spinner"
                minimumDate={minimumDate}
                maximumDate={maximumDate}
                onChange={handleIOSChange}
                style={{ height: 200 }}
              />
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}
