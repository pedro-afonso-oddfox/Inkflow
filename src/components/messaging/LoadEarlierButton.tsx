/**
 * Shown at the top of a chat when older messages exist. Chats load only the
 * newest page, so opening a long conversation stays cheap on mobile data.
 */
import { Text, TouchableOpacity } from "react-native";
import { useTranslation } from "react-i18next";

export function LoadEarlierButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <TouchableOpacity
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t("chat.loadEarlier")}
      style={{
        alignSelf: "center",
        paddingHorizontal: 14,
        paddingVertical: 8,
        marginBottom: 8,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: "#34302B",
      }}
    >
      <Text style={{ color: "#A39C90", fontSize: 12, fontWeight: "700", letterSpacing: 0.5 }}>
        {t("chat.loadEarlier")}
      </Text>
    </TouchableOpacity>
  );
}
