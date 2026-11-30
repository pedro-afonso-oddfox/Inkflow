/**
 * DELETE ACCOUNT MODAL
 *
 * Cross-platform password confirmation for account deletion.
 * Replaces Alert.prompt, which only exists on iOS — on Android the old flow
 * silently did nothing, which fails Google Play's account-deletion policy.
 */

import React, { useState } from "react";
import {
  Modal, View, Text, TextInput, TouchableOpacity, ActivityIndicator,
  KeyboardAvoidingView, Platform,
} from "react-native";
import { useTranslation } from "react-i18next";
import { colors, spacing, radii, typography } from "@theme";
import { deleteAccount } from "@services/firebase/auth";

interface DeleteAccountModalProps {
  visible: boolean;
  onClose: () => void;
  onDeleted: () => void;
}

export function DeleteAccountModal({ visible, onClose, onDeleted }: DeleteAccountModalProps) {
  const { t } = useTranslation();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const close = () => {
    if (busy) return;
    setPassword("");
    setError(null);
    onClose();
  };

  const confirm = async () => {
    if (!password || busy) return;
    setBusy(true);
    setError(null);
    try {
      await deleteAccount(password);
      setPassword("");
      onDeleted();
    } catch (err: any) {
      setError(
        err?.code === "auth/wrong-password" || err?.code === "auth/invalid-credential"
          ? t("ui.deleteAccount.wrongPassword")
          : err?.code === "auth/too-many-requests"
            ? t("ui.deleteAccount.tooManyRequests")
            : t("ui.deleteAccount.failed")
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "center", padding: spacing.lg }}
      >
        <View
          testID="delete-account-modal"
          accessibilityViewIsModal
          style={{ backgroundColor: colors.bgCard, borderRadius: radii.lg, padding: spacing.lg }}
        >
          <Text accessibilityRole="header" style={{ color: colors.textPrimary, fontSize: typography.h3, fontWeight: typography.bold }}>
            {t("ui.deleteAccount.title")}
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: typography.sm, marginTop: spacing.sm, lineHeight: 20 }}>
            {t("ui.deleteAccount.body")}
          </Text>

          <TextInput
            testID="delete-account-password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoFocus
            autoCapitalize="none"
            autoComplete="current-password"
            textContentType="password"
            placeholder={t("auth.password")}
            placeholderTextColor={colors.textTertiary}
            accessibilityLabel={t("auth.password")}
            onSubmitEditing={confirm}
            editable={!busy}
            style={{
              marginTop: spacing.lg, backgroundColor: colors.bgBase, color: colors.textPrimary,
              borderRadius: radii.md, borderWidth: 1, borderColor: error ? colors.error : colors.bgBorder,
              paddingHorizontal: spacing.md, paddingVertical: 12, fontSize: typography.md,
            }}
          />
          {error && (
            <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ color: colors.error, fontSize: typography.sm, marginTop: spacing.sm }}>
              {error}
            </Text>
          )}

          <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: spacing.sm, marginTop: spacing.lg }}>
            <TouchableOpacity
              onPress={close}
              disabled={busy}
              accessibilityRole="button"
              style={{ paddingHorizontal: spacing.md, paddingVertical: 12, minHeight: 44, justifyContent: "center" }}
            >
              <Text style={{ color: colors.textSecondary, fontSize: typography.md, fontWeight: typography.semibold }}>{t("common.cancel")}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              testID="delete-account-confirm"
              onPress={confirm}
              disabled={!password || busy}
              accessibilityRole="button"
              accessibilityState={{ disabled: !password || busy, busy }}
              accessibilityLabel={t("ui.deleteAccount.confirmA11y")}
              style={{
                backgroundColor: colors.error, opacity: !password || busy ? 0.5 : 1,
                borderRadius: radii.md, paddingHorizontal: spacing.md, paddingVertical: 12,
                minHeight: 44, minWidth: 140, alignItems: "center", justifyContent: "center",
              }}
            >
              {busy ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={{ color: "#fff", fontSize: typography.md, fontWeight: typography.bold }}>{t("ui.deleteAccount.confirm")}</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
