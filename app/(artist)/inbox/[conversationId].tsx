/**
 * CONVERSATION SCREEN
 *
 * Real-time chat screen for artist ↔ client communication.
 * 📚 LESSON: The FlatList is inverted (inverted={true}) so newest messages
 * appear at the bottom. We also auto-scroll to bottom on new messages.
 */

import React, { useState, useRef, useEffect, memo, useCallback, useMemo } from "react";
import { useUIStore } from "@stores/uiStore";
import {
  View, Text, FlatList, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, Alert, ActivityIndicator,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useMessages, useSendMessage, useConversation, useResetUnreadCount, useTypingIndicator } from "@hooks/useMessages";
import { useAuthStore, selectArtistProfile } from "@stores/authStore";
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

        <Text style={{ color: isMe ? "#F2A595" : "#8A8378", fontSize: 10, marginTop: 4, textAlign: isMe ? "right" : "left" }}>
          {msg.sentAt ? format(msg.sentAt, "p", { locale: dateLocale() }) : ""}
        </Text>
      </View>

      {/* Read receipt — only on the sender's last seen message */}
      {isMe && isSeen && (
        <Text style={{ color: "#F07A66", fontSize: 10, marginTop: 2, marginRight: 4 }}>
          {t("artistInbox.seen")}
        </Text>
      )}
    </View>
  );
});

export default function ConversationScreen() {
  const { conversationId } = useLocalSearchParams<{ conversationId: string }>();
  const artist = useAuthStore(selectArtistProfile);
  const { t } = useTranslation();
  const { data: conversation } = useConversation(conversationId);
  const { messages, isLoading, sketchMessages, hasMore, loadEarlier } = useMessages(conversationId);
  const sendMutation = useSendMessage();
  const resetUnread = useResetUnreadCount();
  const { otherIsTyping, startTyping, stopTyping } = useTypingIndicator(conversationId, artist?.id, "artist");
  const { pickMedia, uploadToStorage, isUploading } = useMediaUpload();
  const isOffline = useUIStore((s) => s.isOffline);
  const [text, setText] = useState("");
  const [optimistic, setOptimistic] = useState<Message[]>([]);
  const listRef = useRef<FlatList>(null);

  // Reset unread count when the artist opens this conversation
  useEffect(() => {
    if (!conversationId) return;
    resetUnread.mutate({ conversationId, role: "artist" });
  }, [conversationId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Remove optimistic entries that have been confirmed by onSnapshot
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

  // Determine which message (if any) shows "Seen" for the artist's outgoing messages.
  // We look for the last message sent by the artist that the client has already read.
  const lastReadAtClient = conversation?.lastReadAtClient ?? null;
  const lastSeenMsgId = (() => {
    if (!lastReadAtClient || !artist) return null;
    const myMsgs = displayMessages.filter(
      (m) => m.senderId === artist.id && m.sentAt
    );
    for (let i = myMsgs.length - 1; i >= 0; i--) {
      const msg = myMsgs[i];
      if (msg.sentAt && new Date(msg.sentAt) <= new Date(lastReadAtClient)) {
        return msg.id;
      }
    }
    return null;
  })();

  const handleSend = useCallback(() => {
    if (!text.trim() || !artist || !conversationId) return;
    const content = text.trim();
    setText("");
    stopTyping();

    // Show the message locally before the server round-trip
    const optimisticMsg: Message = {
      id: `optimistic_${Date.now()}`,
      conversationId,
      senderId: artist.id,
      senderRole: UserRole.ARTIST,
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
          senderId: artist.id,
          senderRole: UserRole.ARTIST,
          content,
          mediaUrls: [],
          channel: MessagingChannel.IN_APP,
          externalMessageId: null,
          isRead: false,
        },
      },
      {
        onError: () => {
          // Roll back the optimistic message so the user can retry
          setOptimistic((prev) => prev.filter((m) => m.id !== optimisticMsg.id));
          Alert.alert(t("artistInbox.sendFailedTitle"), t("artistInbox.sendFailedBody"));
        },
      }
    );
  }, [text, artist, conversationId, sendMutation, t]);

  // Send a photo as the next numbered sketch; typed text goes along as the note
  const handleSendSketch = useCallback(async () => {
    if (!artist || !conversationId) return;
    const asset = await pickMedia("images");
    if (!asset) return;
    const ext = asset.uri.split(".").pop() ?? "jpg";
    const storagePath = STORAGE_PATHS.messages(conversationId, `sketch-${Date.now()}.${ext}`);
    const note = text.trim();
    try {
      const url = await uploadToStorage(asset.uri, storagePath, "image/jpeg");
      setText("");
      sendMutation.mutate({
        conversationId,
        message: {
          conversationId,
          senderId: artist.id,
          senderRole: UserRole.ARTIST,
          content: note,
          mediaUrls: [url],
          channel: MessagingChannel.IN_APP,
          externalMessageId: null,
          isRead: false,
          kind: "sketch",
          sketchVersion: sketches.nextVersion,
        },
      });
    } catch {
      Alert.alert(t("artistInbox.uploadFailedTitle"), t("artistInbox.uploadFailedBody"));
    }
  }, [artist, conversationId, pickMedia, uploadToStorage, sendMutation, text, sketches.nextVersion, t]);

  const handlePickImage = useCallback(async () => {
    if (!artist || !conversationId) return;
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
          senderId: artist.id,
          senderRole: UserRole.ARTIST,
          content: "",
          mediaUrls: [url],
          channel: MessagingChannel.IN_APP,
          externalMessageId: null,
          isRead: false,
        },
      });
    } catch {
      Alert.alert(t("artistInbox.uploadFailedTitle"), t("artistInbox.uploadFailedBody"));
    }
  }, [artist, conversationId, pickMedia, uploadToStorage, sendMutation, t]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }}>
      {/* Header */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderBottomWidth: 1, borderBottomColor: "#1C1A18" }}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={t("a11y.back")} hitSlop={12} onPress={() => router.back()}>
          <Text style={{ color: "#F07A66", fontSize: 22 }}>←</Text>
        </TouchableOpacity>
        <Text style={{ color: "#EDE6DA", fontSize: 16, fontWeight: "700", flex: 1 }}>
          {conversation?.clientName ?? t("artistInbox.clientFallback")}
        </Text>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
        keyboardVerticalOffset={0}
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
                viewer="artist"
                              />
            ) : item.kind === "sketch_approval" ? (
              <SketchApprovalLine name={(conversation?.clientName ?? "")} version={versionById.get(item.approvesMessageId ?? "") ?? item.sketchVersion ?? 0} />
            ) : (
              <MessageBubble
                msg={item}
                senderId={artist?.id ?? ""}
                isSeen={item.id === lastSeenMsgId}
              />
            )
          }
          ListHeaderComponent={hasMore ? <LoadEarlierButton onPress={loadEarlier} /> : null}
          ListEmptyComponent={
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingTop: 80 }}>
              <Feather name="message-circle" size={36} color="#5E574E" style={{ marginBottom: 12 }} />
              <Text style={{ color: "#A39C90", textAlign: "center" }}>
                {t("artistInbox.emptyThread")}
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
            testID="artist-image-picker-button"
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

          <TouchableOpacity
            testID="artist-sketch-button"
            onPress={handleSendSketch}
            disabled={isUploading}
            accessibilityRole="button"
            accessibilityLabel={t("sketch.sendA11y", { version: sketches.nextVersion })}
            style={{ height: 44, paddingHorizontal: 10, borderRadius: 22, backgroundColor: "#EDE6DA", alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 4 }}
          >
            <Feather name="pen-tool" size={15} color="#121110" />
            <Text style={{ color: "#121110", fontSize: 13, fontWeight: "800" }}>v{sketches.nextVersion}</Text>
          </TouchableOpacity>

          <View style={{ flex: 1, backgroundColor: "#1C1A18", borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10, borderWidth: 1, borderColor: "#34302B", minHeight: 44 }}>
            <TextInput accessibilityLabel={t("artistInbox.inputPlaceholder")}
              testID="artist-message-input"
              placeholder={t("artistInbox.inputPlaceholder")}
              placeholderTextColor="#8A8378"
              value={text}
              onChangeText={(v) => { setText(v); startTyping(); }}
              multiline
              style={{ color: "#EDE6DA", fontSize: 15, maxHeight: 120 }}
            />
          </View>
          <TouchableOpacity
            testID="artist-send-button"
            onPress={handleSend}
            disabled={!text.trim() || sendMutation.isPending || isOffline}
            accessibilityLabel={isOffline ? t("artistInbox.sendOffline") : t("artistInbox.send")}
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
