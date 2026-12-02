/**
 * useMessages HOOK — Real-time messaging
 *
 * 📚 LESSON: This hook uses useEffect + Firestore's onSnapshot
 * to give us a real-time data subscription inside a React hook.
 *
 * Pattern: subscribe in useEffect, store results in useState,
 * unsubscribe in the cleanup function.
 *
 * We also use useMutation for sending messages — mutations are
 * for any operation that changes data (POST, PUT, DELETE).
 */

import { useState, useEffect, useRef, useCallback } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  subscribeToConversations,
  subscribeToMessages,
  subscribeToSketchMessages,
  MESSAGE_PAGE_SIZE,
  sendMessage,
  resetUnreadCount,
  getConversation,
  setTyping,
  subscribeToTyping,
} from "@services/firebase/firestore";
import { useScreenFocused } from "@hooks/useScreenFocused";
import { Conversation, Message, UserRole, MessagingChannel } from "@/types/models";

export function useConversations(userId: string | undefined, role: "artist" | "client") {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const focused = useScreenFocused();

  useEffect(() => {
    // Live only while the inbox is on screen; the last list stays shown.
    if (!userId || !focused) return;

    const unsubscribe = subscribeToConversations(userId, role, (data) => {
      setConversations(data);
      setIsLoading(false);
    });

    // Cleanup — stop listening when the component unmounts
    return () => unsubscribe();
  }, [userId, role, focused]);

  return { conversations, isLoading };
}

export function useMessages(conversationId: string | undefined) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [sketchMessages, setSketchMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  // Only the newest page is live; "load earlier" grows the window.
  const [windowSize, setWindowSize] = useState(MESSAGE_PAGE_SIZE);
  // Chats are hidden tab screens that stay mounted: stop listening when the
  // chat is not on screen, and resume (from the in-memory cache) on return.
  const focused = useScreenFocused();

  useEffect(() => {
    setWindowSize(MESSAGE_PAGE_SIZE);
    setIsLoading(true);
  }, [conversationId]);

  useEffect(() => {
    if (!conversationId || !focused) return;

    const unsubscribe = subscribeToMessages(
      conversationId,
      (data, more) => {
        setMessages(data);
        setHasMore(more);
        setIsLoading(false);
      },
      windowSize
    );

    return () => unsubscribe();
  }, [conversationId, windowSize, focused]);

  // Sketches are few, so they are always fully loaded: version numbers and
  // approval state must not depend on how far back the chat is scrolled.
  useEffect(() => {
    if (!conversationId || !focused) return;
    return subscribeToSketchMessages(conversationId, setSketchMessages);
  }, [conversationId, focused]);

  const loadEarlier = useCallback(() => {
    if (hasMore) setWindowSize((n) => n + MESSAGE_PAGE_SIZE);
  }, [hasMore]);

  return { messages, sketchMessages, isLoading, hasMore, loadEarlier };
}

export function useConversation(conversationId: string | undefined) {
  return useQuery({
    queryKey: ["conversation", conversationId],
    queryFn: () => getConversation(conversationId!),
    enabled: !!conversationId,
  });
}

export function useResetUnreadCount() {
  return useMutation({
    mutationFn: ({ conversationId, role }: { conversationId: string; role: "artist" | "client" }) =>
      resetUnreadCount(conversationId, role),
  });
}

export function useSendMessage() {
  return useMutation({
    mutationFn: ({
      conversationId,
      message,
    }: {
      conversationId: string;
      message: Omit<Message, "id" | "sentAt" | "deliveredAt">;
    }) => sendMessage(conversationId, message),
  });
}

/**
 * Manages typing presence for the current user and subscribes to the other
 * party's typing state.
 *
 * - Call `startTyping()` from the TextInput's onChangeText handler.
 * - Call `stopTyping()` when the user sends a message or blurs the input.
 * - `otherIsTyping` reflects whether the other participant is currently typing.
 *
 * Typing is automatically cleared after 4 s of inactivity (debounced) and
 * when the screen unmounts — so stale presence never lingers.
 */
export function useTypingIndicator(
  conversationId: string | undefined,
  userId: string | undefined,
  role: "artist" | "client",
  /** Inactivity timeout before auto-clearing typing. Override in tests (e.g. 0). */
  debounceMs = 4_000
) {
  const [otherIsTyping, setOtherIsTyping] = useState(false);
  const stopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);
  const focused = useScreenFocused();

  // Subscribe to the other party's typing state while the chat is on screen
  useEffect(() => {
    if (!conversationId || !userId || !focused) {
      setOtherIsTyping(false);
      return;
    }
    const unsub = subscribeToTyping(conversationId, userId, setOtherIsTyping);
    return unsub;
  }, [conversationId, userId, focused]);

  // Clear own typing presence when the chat leaves the screen
  useEffect(() => {
    if (focused || !conversationId || !userId || !isTypingRef.current) return;
    if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
    isTypingRef.current = false;
    setTyping(conversationId, userId, role, false).catch(() => {});
  }, [focused, conversationId, userId, role]);

  // Clear own typing presence on unmount (handles navigate-away without sending)
  useEffect(() => {
    return () => {
      if (conversationId && userId && isTypingRef.current) {
        setTyping(conversationId, userId, role, false).catch(() => {});
        isTypingRef.current = false;
      }
    };
  }, [conversationId, userId, role]);

  const startTyping = useCallback(() => {
    if (!conversationId || !userId) return;

    // Write only on transition from not-typing → typing to avoid per-keystroke writes
    if (!isTypingRef.current) {
      isTypingRef.current = true;
      setTyping(conversationId, userId, role, true).catch(() => {});
    }

    // Debounce: auto-clear after 4 s of no keypresses
    if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
    stopTimerRef.current = setTimeout(() => {
      isTypingRef.current = false;
      setTyping(conversationId, userId, role, false).catch(() => {});
    }, debounceMs);
  }, [conversationId, userId, role]);

  const stopTyping = useCallback(() => {
    if (!conversationId || !userId) return;
    if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
    if (isTypingRef.current) {
      isTypingRef.current = false;
      setTyping(conversationId, userId, role, false).catch(() => {});
    }
  }, [conversationId, userId, role]);

  return { otherIsTyping, startTyping, stopTyping };
}
