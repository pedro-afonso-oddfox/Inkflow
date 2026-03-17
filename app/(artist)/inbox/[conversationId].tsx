/**
 * CONVERSATION SCREEN
 *
 * Real-time chat screen for artist ↔ client communication.
 * 📚 LESSON: The FlatList is inverted (inverted={true}) so newest messages
 * appear at the bottom. We also auto-scroll to bottom on new messages.
 */

import React, { useState, useRef, useEffect } from "react";
import {
  View, Text, FlatList, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useMessages, useSendMessage, useConversation } from "@hooks/useMessages";
import { useAuthStore, selectArtistProfile } from "@stores/authStore";
import { MessagingChannel, UserRole } from "@/types/models";
import { format } from "date-fns";

export default function ConversationScreen() {
  const { conversationId } = useLocalSearchParams<{ conversationId: string }>();
  const artist = useAuthStore(selectArtistProfile);
  const { data: conversation } = useConversation(conversationId);
  const { messages, isLoading } = useMessages(conversationId);
  const sendMutation = useSendMessage();
  const [text, setText] = useState("");
  const listRef = useRef<FlatList>(null);

  useEffect(() => {
    if (messages.length > 0) {
      listRef.current?.scrollToEnd({ animated: true });
    }
  }, [messages.length]);

  const handleSend = async () => {
    if (!text.trim() || !artist || !conversationId) return;
    const content = text.trim();
    setText("");
    await sendMutation.mutateAsync({
      conversationId,
      message: {
        conversationId,
        senderId: artist.id,
        senderRole: UserRole.ARTIST,
        content,
        mediaUrls: [],
        channel: MessagingChannel.IN_APP,
        externalMessageId: null,
        isRead: false,
      },
    });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#0D0D0D" }}>
      {/* Header */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderBottomWidth: 1, borderBottomColor: "#1A1A1A" }}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={{ color: "#9333ea", fontSize: 22 }}>←</Text>
        </TouchableOpacity>
        <Text style={{ color: "#FAFAFA", fontSize: 16, fontWeight: "700", flex: 1 }}>
          {conversation?.clientName ?? "Client"}
        </Text>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
        keyboardVerticalOffset={0}
      >
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 16, gap: 8 }}
          ListEmptyComponent={
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingTop: 80 }}>
              <Text style={{ fontSize: 40, marginBottom: 12 }}>💬</Text>
              <Text style={{ color: "#A3A3A3", textAlign: "center" }}>
                No messages yet. Start the conversation!
              </Text>
            </View>
          }
          renderItem={({ item: msg }) => {
            const isMe = msg.senderId === artist?.id;
            return (
              <View style={{ alignItems: isMe ? "flex-end" : "flex-start" }}>
                <View
                  style={{
                    maxWidth: "75%",
                    backgroundColor: isMe ? "#9333ea" : "#1A1A1A",
                    borderRadius: 16,
                    borderBottomRightRadius: isMe ? 4 : 16,
                    borderBottomLeftRadius: isMe ? 16 : 4,
                    padding: 12,
                    borderWidth: isMe ? 0 : 1,
                    borderColor: "#2E2E2E",
                  }}
                >
                  <Text style={{ color: "#FAFAFA", fontSize: 14, lineHeight: 20 }}>
                    {msg.content}
                  </Text>
                  <Text style={{ color: isMe ? "#c084fc" : "#525252", fontSize: 10, marginTop: 4, textAlign: isMe ? "right" : "left" }}>
                    {format(msg.sentAt, "h:mm a")}
                  </Text>
                </View>
              </View>
            );
          }}
        />

        {/* Message input */}
        <View style={{ flexDirection: "row", alignItems: "flex-end", padding: 12, gap: 10, borderTopWidth: 1, borderTopColor: "#1A1A1A" }}>
          <View style={{ flex: 1, backgroundColor: "#1A1A1A", borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10, borderWidth: 1, borderColor: "#2E2E2E", minHeight: 44 }}>
            <TextInput
              placeholder="Type a message..."
              placeholderTextColor="#525252"
              value={text}
              onChangeText={setText}
              multiline
              style={{ color: "#FAFAFA", fontSize: 15, maxHeight: 120 }}
            />
          </View>
          <TouchableOpacity
            onPress={handleSend}
            disabled={!text.trim() || sendMutation.isPending}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: text.trim() ? "#9333ea" : "#2E2E2E",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ fontSize: 18 }}>↑</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
