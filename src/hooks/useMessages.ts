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

import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  subscribeToConversations,
  subscribeToMessages,
  sendMessage,
  resetUnreadCount,
  getConversation,
} from "@services/firebase/firestore";
import { Conversation, Message, UserRole, MessagingChannel } from "@/types/models";

export function useConversations(userId: string | undefined, role: "artist" | "client") {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;

    setIsLoading(true);
    const unsubscribe = subscribeToConversations(userId, role, (data) => {
      setConversations(data);
      setIsLoading(false);
    });

    // Cleanup — stop listening when the component unmounts
    return () => unsubscribe();
  }, [userId, role]);

  return { conversations, isLoading };
}

export function useMessages(conversationId: string | undefined) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!conversationId) return;

    setIsLoading(true);
    const unsubscribe = subscribeToMessages(conversationId, (data) => {
      setMessages(data);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, [conversationId]);

  return { messages, isLoading };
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
