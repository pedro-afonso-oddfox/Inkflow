/**
 * ARTIST INBOX SCREEN
 *
 * Shows all conversations across all channels (in-app, WhatsApp, Instagram, etc.)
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
import { Conversation, MessagingChannel } from "@/types/models";
import { CHANNEL_LABELS, CHANNEL_COLORS } from "@utils/constants";
import { format, isToday } from "date-fns";

// ─── Memoized conversation row ────────────────────────────────────────────────

const ConversationRow = memo(function ConversationRow({ convo }: { convo: Conversation }) {
  const timeStr = convo.lastMessageAt
    ? isToday(convo.lastMessageAt)
      ? format(convo.lastMessageAt, "h:mm a")
      : format(convo.lastMessageAt, "MMM d")
    : "";
  const channelColor = CHANNEL_COLORS[convo.channel] ?? "#9333ea";

  return (
    <TouchableOpacity
      testID="conversation-row"
      onPress={() => router.push(`/(artist)/inbox/${convo.id}`)}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        backgroundColor: "#1A1A1A",
        borderRadius: 14,
        padding: 14,
        borderWidth: 1,
        borderColor: convo.unreadCountArtist > 0 ? "#9333ea33" : "#2E2E2E",
        marginBottom: 8,
      }}
    >
      <Avatar uri={convo.clientAvatarUrl} name={convo.clientName} size="md" />
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
          <Text style={{ color: "#FAFAFA", fontSize: 15, fontWeight: convo.unreadCountArtist > 0 ? "700" : "400" }}>
            {convo.clientName}
          </Text>
          <Text style={{ color: "#525252", fontSize: 11 }}>{timeStr}</Text>
        </View>
        <Text style={{ color: "#A3A3A3", fontSize: 13 }} numberOfLines={1}>
          {convo.lastMessage}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: channelColor }} />
          <Text style={{ color: channelColor, fontSize: 11 }}>
            {CHANNEL_LABELS[convo.channel]}
          </Text>
        </View>
      </View>
      {convo.unreadCountArtist > 0 && (
        <View style={{ backgroundColor: "#9333ea", borderRadius: 10, minWidth: 20, paddingHorizontal: 6, height: 20, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: "#FAFAFA", fontSize: 11, fontWeight: "700" }}>
            {convo.unreadCountArtist}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
});

// ─────────────────────────────────────────────────────────────────────────────

const ALL_CHANNELS = [
  undefined,
  MessagingChannel.IN_APP,
  MessagingChannel.WHATSAPP,
  MessagingChannel.INSTAGRAM,
  MessagingChannel.EMAIL,
];

export default function ArtistInboxScreen() {
  const artist = useAuthStore(selectArtistProfile);
  const [channelFilter, setChannelFilter] = useState<MessagingChannel | undefined>(undefined);
  const [search, setSearch] = useState("");

  const { conversations, isLoading } = useConversations(artist?.id, "artist");

  const filtered = conversations.filter((c) => {
    if (channelFilter && c.channel !== channelFilter) return false;
    return true;
  });

  const totalUnread = conversations.reduce((sum, c) => sum + c.unreadCountArtist, 0);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#0D0D0D" }} edges={["bottom"]}>
      {/* Header */}
      <View style={{ padding: 16 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <Text style={{ color: "#FAFAFA", fontSize: 22, fontWeight: "800" }}>
            Inbox {totalUnread > 0 && (
              <Text style={{ color: "#9333ea" }}> · {totalUnread}</Text>
            )}
          </Text>
        </View>

        {/* Search */}
        <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: "#1A1A1A", borderRadius: 12, paddingHorizontal: 14, borderWidth: 1, borderColor: "#2E2E2E", marginBottom: 12 }}>
          <Text style={{ marginRight: 8 }}>🔍</Text>
          <TextInput
            placeholder="Search conversations..."
            placeholderTextColor="#525252"
            value={search}
            onChangeText={setSearch}
            style={{ flex: 1, color: "#FAFAFA", fontSize: 15, paddingVertical: 12 }}
          />
        </View>

        {/* Channel filter */}
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={ALL_CHANNELS}
          keyExtractor={(item) => item ?? "all"}
          contentContainerStyle={{ gap: 8 }}
          renderItem={({ item: ch }) => {
            const isSelected = channelFilter === ch;
            const label = ch ? CHANNEL_LABELS[ch] : "All";
            return (
              <TouchableOpacity
                onPress={() => setChannelFilter(ch)}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 7,
                  borderRadius: 20,
                  borderWidth: 1.5,
                  borderColor: isSelected ? "#9333ea" : "#2E2E2E",
                  backgroundColor: isSelected ? "#2e1065" : "transparent",
                }}
              >
                <Text style={{ color: isSelected ? "#c084fc" : "#A3A3A3", fontSize: 13, fontWeight: "600" }}>
                  {label}
                </Text>
              </TouchableOpacity>
            );
          }}
        />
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
              title="No messages yet"
              subtitle="When clients message you or you confirm appointments, conversations will appear here."
            />
          )
        }
      />
    </SafeAreaView>
  );
}
