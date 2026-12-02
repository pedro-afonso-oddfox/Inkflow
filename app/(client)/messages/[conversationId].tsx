import React, { useState, useRef, useEffect, memo, useCallback, useMemo } from "react";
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
import { useTranslation } from "react-i18next";
import Feather from "@expo/vector-icons/Feather";
import { sketchState, sketchStatus } from "@utils/sketches";
import { LoadEarlierButton } from "@components/messaging/LoadEarlierButton";
import { SketchCard, SketchApprovalLine } from "@components/messaging/SketchCard";
import { dateLocale } from "@utils/dateLocale";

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
  const { t } = useTranslation();
  const isMe = msg.senderId === senderId;
  return (
    <View style={{ alignItems: isMe ? "flex-end" : "flex-start" }}>
      <View
        style={{
          maxWidth: "75%",
          backgroundColor: msg.mediaUrls.length > 0 && !msg.content ? "transparent" : (isMe ? "#C8402B" : "#1C1A18"),
          borderRadius: 16,
          borderBottomRightRadius: isMe ? 4 : 16,
          borderBottomLeftRadius: isMe ? 16 : 4,
          padding: msg.mediaUrls.length > 0 && !msg.content ? 0 : 12,
          borderWidth: isMe || (msg.mediaUrls.length > 0 && !msg.content) ? 0 : 1,
          borderColor: "#34302B",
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
            color: "#EDE6DA",
            fontSize: 14,
            lineHeight: 20,
            marginTop: msg.mediaUrls.length > 0 ? 4 : 0,
          }}>
            {msg.content}
          </Text>
        ) : null}

        <Text
          style={{
            color: isMe ? "#F2A595" : "#8A8378",
            fontSize: 10,
            marginTop: 4,
            textAlign: isMe ? "right" : "left",
          }}
        >
          {msg.sentAt ? format(msg.sentAt, "p", { locale: dateLocale() }) : ""}
        </Text>
      </View>

      {/* Read receipt — only on the client's last seen message */}
      {isMe && isSeen && (
        <Text style={{ color: "#F07A66", fontSize: 10, marginTop: 2, marginRight: 4 }}>
          {t("messaging.seen")}
        </Text>
      )}
    </View>
  );
});

// ─────────────────────────────────────────────────────────────────────────────

export default function ClientConversationScreen() {
  const { t } = useTranslation();
  const { conversationId } = useLocalSearchParams<{ conversationId: string }>();
  const client = useAuthStore(selectClientProfile);
  const { data: conversation } = useConversation(conversationId);
  const { messages, sketchMessages, hasMore, loadEarlier } = useMessages(conversationId);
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
  const sketches = useMemo(() => sketchState(sketchMessages), [sketchMessages]);
  const versionById = useMemo(() => new Map(sketchMessages.filter((m) => m.kind === "sketch").map((m) => [m.id, m.sketchVersion ?? 0])), [sketchMessages]);

  // Follow the newest message, but not when older ones are loaded on top.
  const newestId = displayMessages[displayMessages.length - 1]?.id;
  useEffect(() => {
    if (newestId) {
      listRef.current?.scrollToEnd({ animated: true });
    }
  }, [newestId]);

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
          Alert.alert(t("clientMessages.sendFailedTitle"), t("clientMessages.sendFailedBody"));
        },
      }
    );
  }, [text, client, conversationId, sendMutation, t]);

  const [approvingId, setApprovingId] = useState<string | null>(null);
  const handleApprove = useCallback((messageId: string, version: number) => {
    if (!client || !conversationId) return;
    setApprovingId(messageId);
    sendMutation.mutate(
      {
        conversationId,
        message: {
          conversationId,
          senderId: client.id,
          senderRole: UserRole.CLIENT,
          content: "",
          mediaUrls: [],
          channel: MessagingChannel.IN_APP,
          externalMessageId: null,
          isRead: false,
          kind: "sketch_approval",
          approvesMessageId: messageId,
          sketchVersion: version,
        },
      },
      {
        onSettled: () => setApprovingId(null),
        onError: () => Alert.alert(t("clientMessages.sendFailedTitle"), t("clientMessages.sendFailedBody")),
      }
    );
  }, [client, conversationId, sendMutation, t]);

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
      Alert.alert(t("clientMessages.uploadFailedTitle"), t("clientMessages.uploadFailedBody"));
    }
  }, [client, conversationId, pickMedia, uploadToStorage, sendMutation, t]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }}>
      {/* Header */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderBottomWidth: 1, borderBottomColor: "#1C1A18" }}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={t("a11y.back")} hitSlop={12} onPress={() => router.back()}>
          <Text style={{ color: "#F07A66", fontSize: 22 }}>←</Text>
        </TouchableOpacity>
        <Text style={{ color: "#EDE6DA", fontSize: 16, fontWeight: "700", flex: 1 }}>
          {conversation?.artistName ?? t("clientMessages.artistFallback")}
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
          renderItem={({ item }) =>
            item.kind === "sketch" ? (
              <SketchCard
                version={item.sketchVersion ?? 0}
                imageUrl={item.mediaUrls[0] ?? null}
                note={item.content}
                sentAt={item.sentAt ?? null}
                status={sketchStatus(item.id, sketches)}
                viewer="client"
                onApprove={() => handleApprove(item.id, item.sketchVersion ?? 0)}
                approving={approvingId === item.id}
              />
            ) : item.kind === "sketch_approval" ? (
              <SketchApprovalLine mine name="" version={versionById.get(item.approvesMessageId ?? "") ?? item.sketchVersion ?? 0} />
            ) : (
              <MessageBubble
                msg={item}
                senderId={client?.id ?? ""}
                isSeen={item.id === lastSeenMsgId}
              />
            )
          }
          ListHeaderComponent={hasMore ? <LoadEarlierButton onPress={loadEarlier} /> : null}
          ListEmptyComponent={
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingTop: 80 }}>
              <Feather name="message-circle" size={36} color="#5E574E" style={{ marginBottom: 12 }} />
              <Text style={{ color: "#A39C90", textAlign: "center" }}>
                {t("clientMessages.noMessagesYet")}
              </Text>
            </View>
          }
        />

        {/* Typing indicator */}
        <TypingIndicator visible={otherIsTyping} />

        {/* Message input */}
        <View style={{ flexDirection: "row", alignItems: "flex-end", padding: 12, gap: 10, borderTopWidth: 1, borderTopColor: "#1C1A18" }}>
          {/* Image picker button */}
          <TouchableOpacity accessibilityRole="button"
            testID="client-image-picker-button"
            onPress={handlePickImage}
            disabled={isUploading}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: "#1C1A18",
              borderWidth: 1,
              borderColor: "#34302B",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {isUploading ? (
              <ActivityIndicator size="small" color="#E8553F" />
            ) : (
              <Feather name="camera" size={19} color="#EDE6DA" />
            )}
          </TouchableOpacity>

          <View style={{ flex: 1, backgroundColor: "#1C1A18", borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10, borderWidth: 1, borderColor: "#34302B", minHeight: 44 }}>
            <TextInput accessibilityLabel={t("clientMessages.inputPlaceholder")}
              testID="message-input"
              placeholder={t("clientMessages.inputPlaceholder")}
              placeholderTextColor="#8A8378"
              value={text}
              onChangeText={(v) => { setText(v); startTyping(); }}
              multiline
              style={{ color: "#EDE6DA", fontSize: 15, maxHeight: 120 }}
            />
          </View>
          <TouchableOpacity
            testID="send-button"
            onPress={handleSend}
            disabled={!text.trim() || sendMutation.isPending || isOffline}
            accessibilityLabel={isOffline ? t("clientMessages.cannotSendOffline") : t("clientMessages.sendA11y")}
            accessibilityRole="button"
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: text.trim() && !isOffline ? "#C8402B" : "#34302B",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Feather name="arrow-up" size={20} color="#EDE6DA" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
