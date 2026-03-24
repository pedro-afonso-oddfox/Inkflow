import React, { useState, useRef, useEffect, memo, useCallback } from "react";
import { useUIStore } from "@stores/uiStore";
import {
  View, Text, FlatList, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, Alert, ActivityIndicator,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useMessages, useSendMessage, useConversation, useResetUnreadCount, useTypingIndicator } from "@hooks/useMessages";
import { useAuthStore, selectClientProfile } from "@stores/authStore";
import { useMediaUpload } from "@hooks/useMediaUpload";
import { Message, MessagingChannel, UserRole } from "@/types/models";
import { TypingIndicator } from "@components/messaging/TypingIndicator";
import { ImageMessage } from "@components/messaging/ImageMessage";
import { STORAGE_PATHS } from "@utils/constants";
import { format } from "date-fns";

// ─── Memoized message bubble ──────────────────────────────────────────────────

const MessageBubble = memo(function MessageBubble({
  msg,
  senderId,
  isSeen,
}: {
  msg: Message;
  senderId: string;
  isSeen: boolean;
}) {
  const isMe = msg.senderId === senderId;
  return (
    <View style={{ alignItems: isMe ? "flex-end" : "flex-start" }}>
      <View
        style={{
          maxWidth: "75%",
          backgroundColor: msg.mediaUrls.length > 0 && !msg.content ? "transparent" : (isMe ? "#9333ea" : "#1A1A1A"),
          borderRadius: 16,
          borderBottomRightRadius: isMe ? 4 : 16,
          borderBottomLeftRadius: isMe ? 16 : 4,
          padding: msg.mediaUrls.length > 0 && !msg.content ? 0 : 12,
          borderWidth: isMe || (msg.mediaUrls.length > 0 && !msg.content) ? 0 : 1,
          borderColor: "#2E2E2E",
          overflow: "hidden",
        }}
      >
        {/* Image attachment */}
        {msg.mediaUrls.length > 0 && (
          <ImageMessage uri={msg.mediaUrls[0]} />
        )}

        {/* Text content */}
        {msg.content ? (
          <Text style={{
            color: "#FAFAFA",
            fontSize: 14,
            lineHeight: 20,
            marginTop: msg.mediaUrls.length > 0 ? 4 : 0,
          }}>
            {msg.content}
          </Text>
        ) : null}

        <Text
          style={{
            color: isMe ? "#c084fc" : "#525252",
            fontSize: 10,
            marginTop: 4,
            textAlign: isMe ? "right" : "left",
          }}
        >
          {msg.sentAt ? format(msg.sentAt, "h:mm a") : ""}
        </Text>
      </View>

      {/* Read receipt — only on the client's last seen message */}
      {isMe && isSeen && (
        <Text style={{ color: "#9333ea", fontSize: 10, marginTop: 2, marginRight: 4 }}>
          Seen
        </Text>
      )}
    </View>
  );
});

// ─────────────────────────────────────────────────────────────────────────────

export default function ClientConversationScreen() {
  const { conversationId } = useLocalSearchParams<{ conversationId: string }>();
  const client = useAuthStore(selectClientProfile);
  const { data: conversation } = useConversation(conversationId);
  const { messages } = useMessages(conversationId);
  const sendMutation = useSendMessage();
  const resetUnread = useResetUnreadCount();
  const { otherIsTyping, startTyping, stopTyping } = useTypingIndicator(conversationId, client?.id, "client");
  const { pickMedia, uploadToStorage, isUploading } = useMediaUpload();
  const isOffline = useUIStore((s) => s.isOffline);
  const [text, setText] = useState("");
  const [optimistic, setOptimistic] = useState<Message[]>([]);
  const listRef = useRef<FlatList>(null);

  // Reset client's unread count when this screen opens
  useEffect(() => {
    if (!conversationId) return;
    resetUnread.mutate({ conversationId, role: "client" });
  }, [conversationId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Remove optimistic entries confirmed by onSnapshot
  const confirmedContents = new Set(messages.map((m) => m.senderId + m.content));
  const pendingOptimistic = optimistic.filter(
    (m) => !confirmedContents.has(m.senderId + m.content)
  );
  const displayMessages = [...messages, ...pendingOptimistic];

  useEffect(() => {
    if (displayMessages.length > 0) {
      listRef.current?.scrollToEnd({ animated: true });
    }
  }, [displayMessages.length]);

  // Determine which message shows "Seen" for client's outgoing messages.
  // Show "Seen" on the last client message that the artist has already read.
  const lastReadAtArtist = conversation?.lastReadAtArtist ?? null;
  const lastSeenMsgId = (() => {
    if (!lastReadAtArtist || !client) return null;
    const myMsgs = displayMessages.filter(
      (m) => m.senderId === client.id && m.sentAt
    );
    for (let i = myMsgs.length - 1; i >= 0; i--) {
      const msg = myMsgs[i];
      if (msg.sentAt && new Date(msg.sentAt) <= new Date(lastReadAtArtist)) {
        return msg.id;
      }
    }
    return null;
  })();

  const handleSend = useCallback(() => {
    if (!text.trim() || !client || !conversationId) return;
    const content = text.trim();
    setText("");
    stopTyping();

    const optimisticMsg: Message = {
      id: `optimistic_${Date.now()}`,
      conversationId,
      senderId: client.id,
      senderRole: UserRole.CLIENT,
      content,
      mediaUrls: [],
      channel: MessagingChannel.IN_APP,
      externalMessageId: null,
      isRead: false,
      sentAt: new Date(),
      deliveredAt: null,
    };
    setOptimistic((prev) => [...prev, optimisticMsg]);

    sendMutation.mutate(
      {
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
      },
      {
        onError: () => {
          setOptimistic((prev) => prev.filter((m) => m.id !== optimisticMsg.id));
          Alert.alert("Failed to send", "Your message could not be sent. Please try again.");
        },
      }
    );
  }, [text, client, conversationId, sendMutation]);

  const handlePickImage = useCallback(async () => {
    if (!client || !conversationId) return;
    const asset = await pickMedia("images");
    if (!asset) return;

    const ext = asset.uri.split(".").pop() ?? "jpg";
    const fileName = `${Date.now()}.${ext}`;
    const storagePath = STORAGE_PATHS.messages(conversationId, fileName);

    try {
      const url = await uploadToStorage(asset.uri, storagePath, "image/jpeg");
      sendMutation.mutate({
        conversationId,
        message: {
          conversationId,
          senderId: client.id,
          senderRole: UserRole.CLIENT,
          content: "",
          mediaUrls: [url],
          channel: MessagingChannel.IN_APP,
          externalMessageId: null,
          isRead: false,
        },
      });
    } catch {
      Alert.alert("Upload failed", "Could not upload the image. Please try again.");
    }
  }, [client, conversationId, pickMedia, uploadToStorage, sendMutation]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#0D0D0D" }}>
      {/* Header */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderBottomWidth: 1, borderBottomColor: "#1A1A1A" }}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={{ color: "#9333ea", fontSize: 22 }}>←</Text>
        </TouchableOpacity>
        <Text style={{ color: "#FAFAFA", fontSize: 16, fontWeight: "700", flex: 1 }}>
          {conversation?.artistName ?? "Artist"}
        </Text>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <FlatList
          ref={listRef}
          data={displayMessages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 16, gap: 8 }}
          removeClippedSubviews
          maxToRenderPerBatch={10}
          windowSize={7}
          renderItem={({ item }) => (
            <MessageBubble
              msg={item}
              senderId={client?.id ?? ""}
              isSeen={item.id === lastSeenMsgId}
            />
          )}
          ListEmptyComponent={
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingTop: 80 }}>
              <Text style={{ fontSize: 40, marginBottom: 12 }}>💬</Text>
              <Text style={{ color: "#A3A3A3", textAlign: "center" }}>
                No messages yet. Start the conversation!
              </Text>
            </View>
          }
        />

        {/* Typing indicator */}
        <TypingIndicator visible={otherIsTyping} />

        {/* Message input */}
        <View style={{ flexDirection: "row", alignItems: "flex-end", padding: 12, gap: 10, borderTopWidth: 1, borderTopColor: "#1A1A1A" }}>
          {/* Image picker button */}
          <TouchableOpacity
            testID="client-image-picker-button"
            onPress={handlePickImage}
            disabled={isUploading}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: "#1A1A1A",
              borderWidth: 1,
              borderColor: "#2E2E2E",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {isUploading ? (
              <ActivityIndicator size="small" color="#9333ea" />
            ) : (
              <Text style={{ fontSize: 20 }}>📷</Text>
            )}
          </TouchableOpacity>

          <View style={{ flex: 1, backgroundColor: "#1A1A1A", borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10, borderWidth: 1, borderColor: "#2E2E2E", minHeight: 44 }}>
            <TextInput
              testID="message-input"
              placeholder="Message..."
              placeholderTextColor="#525252"
              value={text}
              onChangeText={(v) => { setText(v); startTyping(); }}
              multiline
              style={{ color: "#FAFAFA", fontSize: 15, maxHeight: 120 }}
            />
          </View>
          <TouchableOpacity
            testID="send-button"
            onPress={handleSend}
            disabled={!text.trim() || sendMutation.isPending || isOffline}
            accessibilityLabel={isOffline ? "Cannot send — no internet connection" : "Send message"}
            accessibilityRole="button"
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: text.trim() && !isOffline ? "#9333ea" : "#2E2E2E",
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
