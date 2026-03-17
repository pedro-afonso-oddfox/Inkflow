import React, { useState, useRef, useEffect } from "react";
import { View, Text, FlatList, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useMessages, useSendMessage, useConversation } from "@hooks/useMessages";
import { useAuthStore, selectClientProfile } from "@stores/authStore";
import { MessagingChannel, UserRole } from "@/types/models";
import { format } from "date-fns";

export default function ClientConversationScreen() {
  const { conversationId } = useLocalSearchParams<{ conversationId: string }>();
  const client = useAuthStore(selectClientProfile);
  const { data: conversation } = useConversation(conversationId);
  const { messages } = useMessages(conversationId);
  const sendMutation = useSendMessage();
  const [text, setText] = useState("");
  const listRef = useRef<FlatList>(null);

  useEffect(() => {
    if (messages.length > 0) listRef.current?.scrollToEnd({ animated: true });
  }, [messages.length]);

  const handleSend = async () => {
    if (!text.trim() || !client || !conversationId) return;
    const content = text.trim();
    setText("");
    await sendMutation.mutateAsync({
      conversationId,
      message: {
        conversationId,
        senderId: client.id,
        senderRole: UserRole.CLIENT,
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
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderBottomWidth: 1, borderBottomColor: "#1A1A1A" }}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={{ color: "#9333ea", fontSize: 22 }}>←</Text>
        </TouchableOpacity>
        <Text style={{ color: "#FAFAFA", fontSize: 16, fontWeight: "700" }}>{conversation?.artistName ?? "Artist"}</Text>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 16, gap: 8 }}
          renderItem={({ item: msg }) => {
            const isMe = msg.senderId === client?.id;
            return (
              <View style={{ alignItems: isMe ? "flex-end" : "flex-start" }}>
                <View style={{ maxWidth: "75%", backgroundColor: isMe ? "#9333ea" : "#1A1A1A", borderRadius: 16, borderBottomRightRadius: isMe ? 4 : 16, borderBottomLeftRadius: isMe ? 16 : 4, padding: 12, borderWidth: isMe ? 0 : 1, borderColor: "#2E2E2E" }}>
                  <Text style={{ color: "#FAFAFA", fontSize: 14, lineHeight: 20 }}>{msg.content}</Text>
                  <Text style={{ color: isMe ? "#c084fc" : "#525252", fontSize: 10, marginTop: 4 }}>
                    {format(msg.sentAt, "h:mm a")}
                  </Text>
                </View>
              </View>
            );
          }}
        />

        <View style={{ flexDirection: "row", alignItems: "flex-end", padding: 12, gap: 10, borderTopWidth: 1, borderTopColor: "#1A1A1A" }}>
          <View style={{ flex: 1, backgroundColor: "#1A1A1A", borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10, borderWidth: 1, borderColor: "#2E2E2E" }}>
            <TextInput placeholder="Message..." placeholderTextColor="#525252" value={text} onChangeText={setText} multiline style={{ color: "#FAFAFA", fontSize: 15, maxHeight: 120 }} />
          </View>
          <TouchableOpacity
            onPress={handleSend}
            disabled={!text.trim()}
            style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: text.trim() ? "#9333ea" : "#2E2E2E", alignItems: "center", justifyContent: "center" }}
          >
            <Text style={{ fontSize: 18 }}>↑</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
