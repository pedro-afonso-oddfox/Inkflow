/**
 * ARTIST INBOX SCREEN
 *
 * Shows all in-app conversations, searchable by client name or last message.
 * Real-time updates via Firestore onSnapshot.
 */

import React, { useState, memo, useCallback } from "react";
import {
  View, Text, FlatList, TouchableOpacity, TextInput,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Avatar, Badge, EmptyState } from "@components/ui";
import { useConversations } from "@hooks/useMessages";
import { useAuthStore, selectArtistProfile } from "@stores/authStore";
import { Conversation } from "@/types/models";
import { format, isToday } from "date-fns";
import { useTranslation } from "react-i18next";
import { dateLocale } from "@utils/dateLocale";

// ─── Memoized conversation row ────────────────────────────────────────────────

const ConversationRow = memo(function ConversationRow({ convo }: { convo: Conversation }) {
  const timeStr = convo.lastMessageAt
    ? isToday(convo.lastMessageAt)
      ? format(convo.lastMessageAt, "p", { locale: dateLocale() })
      : format(convo.lastMessageAt, "d MMM", { locale: dateLocale() })
    : "";

  return (
    <TouchableOpacity accessibilityRole="button"
      testID="conversation-row"
      onPress={() => router.push(`/(artist)/inbox/${convo.id}`)}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        backgroundColor: "#1C1A18",
        borderRadius: 14,
        padding: 14,
        borderWidth: 1,
        borderColor: convo.unreadCountArtist > 0 ? "#E8553F33" : "#34302B",
        marginBottom: 8,
      }}
    >
      <Avatar uri={convo.clientAvatarUrl} name={convo.clientName} size="md" />
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
          <Text style={{ color: "#EDE6DA", fontSize: 15, fontWeight: convo.unreadCountArtist > 0 ? "700" : "400" }}>
            {convo.clientName}
          </Text>
          <Text style={{ color: "#8A8378", fontSize: 11 }}>{timeStr}</Text>
        </View>
        <Text style={{ color: "#A39C90", fontSize: 13 }} numberOfLines={1}>
          {convo.lastMessage}
        </Text>
      </View>
      {convo.unreadCountArtist > 0 && (
        <View style={{ backgroundColor: "#C8402B", borderRadius: 10, minWidth: 20, paddingHorizontal: 6, height: 20, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: "#EDE6DA", fontSize: 11, fontWeight: "700" }}>
            {convo.unreadCountArtist}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
});

// ─────────────────────────────────────────────────────────────────────────────


export default function ArtistInboxScreen() {
  const artist = useAuthStore(selectArtistProfile);
  const { t } = useTranslation();
  const [search, setSearch] = useState("");

  const { conversations, isLoading } = useConversations(artist?.id, "artist");

  // All conversations are in-app for now (external channels are not built yet),
  // so the inbox filters by search text instead of by channel.
  const query = search.trim().toLowerCase();
  const filtered = query
    ? conversations.filter(
        (c) =>
          c.clientName.toLowerCase().includes(query) ||
          (c.lastMessage ?? "").toLowerCase().includes(query)
      )
    : conversations;

  const totalUnread = conversations.reduce((sum, c) => sum + c.unreadCountArtist, 0);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }} edges={["bottom"]}>
      {/* Header */}
      <View style={{ padding: 16 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <Text accessibilityRole="header" style={{ color: "#EDE6DA", fontSize: 22, fontWeight: "800" }}>
            {t("artistInbox.title")} {totalUnread > 0 && (
              <Text style={{ color: "#F07A66" }}> · {totalUnread}</Text>
            )}
          </Text>
        </View>

        {/* Search */}
        <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: "#1C1A18", borderRadius: 12, paddingHorizontal: 14, borderWidth: 1, borderColor: "#34302B", marginBottom: 12 }}>
          <Text style={{ marginRight: 8 }}>🔍</Text>
          <TextInput accessibilityLabel={t("artistInbox.searchPlaceholder")}
            placeholder={t("artistInbox.searchPlaceholder")}
            placeholderTextColor="#8A8378"
            value={search}
            onChangeText={setSearch}
            style={{ flex: 1, color: "#EDE6DA", fontSize: 15, paddingVertical: 12 }}
          />
        </View>

      </View>

      {/* Conversation list */}
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 20 }}
        removeClippedSubviews
        maxToRenderPerBatch={8}
        windowSize={5}
        renderItem={({ item }) => <ConversationRow convo={item} />}
        ListEmptyComponent={
          isLoading ? null : (
            <EmptyState
              emoji="💬"
              title={t("artistInbox.emptyTitle")}
              subtitle={t("artistInbox.emptySubtitle")}
            />
          )
        }
      />
    </SafeAreaView>
  );
}
