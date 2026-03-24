import React, { memo } from "react";
import { View, Text, FlatList, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Avatar, EmptyState } from "@components/ui";
import { useConversations } from "@hooks/useMessages";
import { useAuthStore, selectClientProfile } from "@stores/authStore";
import { Conversation } from "@/types/models";
import { CHANNEL_COLORS } from "@utils/constants";
import { format, isToday } from "date-fns";

// ─── Memoized row ─────────────────────────────────────────────────────────────

const ConversationRow = memo(function ConversationRow({ convo }: { convo: Conversation }) {
  const timeStr = convo.lastMessageAt
    ? isToday(convo.lastMessageAt)
      ? format(convo.lastMessageAt, "h:mm a")
      : format(convo.lastMessageAt, "MMM d")
    : "";

  return (
    <TouchableOpacity
      onPress={() => router.push(`/(client)/messages/${convo.id}`)}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        backgroundColor: "#1A1A1A",
        borderRadius: 14,
        padding: 14,
        borderWidth: 1,
        borderColor: convo.unreadCountClient > 0 ? "#9333ea33" : "#2E2E2E",
        marginBottom: 8,
      }}
    >
      <Avatar uri={convo.artistAvatarUrl} name={convo.artistName} size="md" />
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
          <Text style={{ color: "#FAFAFA", fontSize: 15, fontWeight: convo.unreadCountClient > 0 ? "700" : "400" }}>
            {convo.artistName}
          </Text>
          <Text style={{ color: "#525252", fontSize: 11 }}>{timeStr}</Text>
        </View>
        <Text style={{ color: "#A3A3A3", fontSize: 13 }} numberOfLines={1}>
          {convo.lastMessage}
        </Text>
      </View>
      {convo.unreadCountClient > 0 && (
        <View style={{ backgroundColor: "#9333ea", borderRadius: 10, minWidth: 20, paddingHorizontal: 6, height: 20, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: "#FAFAFA", fontSize: 11, fontWeight: "700" }}>
            {convo.unreadCountClient}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
});

// ─────────────────────────────────────────────────────────────────────────────

export default function ClientMessagesScreen() {
  const client = useAuthStore(selectClientProfile);
  const { conversations, isLoading } = useConversations(client?.id, "client");

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#0D0D0D" }} edges={["bottom"]}>
      <View style={{ padding: 16 }}>
        <Text style={{ color: "#FAFAFA", fontSize: 22, fontWeight: "800" }}>Messages</Text>
      </View>

      <FlatList
        data={conversations}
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
              title="No messages"
              subtitle="Once you request an appointment, you can chat with the artist here."
            />
          )
        }
      />
    </SafeAreaView>
  );
}
