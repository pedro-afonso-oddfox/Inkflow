/**
 * TANSTACK QUERY CLIENT CONFIGURATION
 *
 * 📚 LESSON: TanStack Query (formerly React Query) is a data-fetching library.
 * It handles:
 * - Caching responses so you don't re-fetch data you already have
 * - Loading/error states automatically
 * - Background refetching when the app comes back to focus
 * - Optimistic updates (show the result before the server confirms)
 *
 * When to use TanStack Query vs Zustand:
 * - Data FROM a server (Firebase, REST API) → TanStack Query
 * - Local UI state (modal open?, theme) → Zustand
 *
 * The QueryClient is the central cache. We create one and wrap the app with it.
 */

import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // 15-minute stale window. Firestore data (artist profiles, slots, portfolio)
      // doesn't change second-to-second. Every focus-refetch at default 5m stale
      // costs a real Firestore read — at 10 K users switching apps 3× per minute
      // that's ~500 reads/second from focus alone.
      staleTime: 1000 * 60 * 15, // 15 minutes

      // Keep unused data in the cache for 1 hour so back-navigation feels instant.
      gcTime: 1000 * 60 * 60, // 1 hour

      // Firebase errors (permission-denied, unavailable) won't self-heal on retry.
      // One retry is enough to handle a transient network blip.
      retry: 1,

      // Do NOT refetch on every app-focus. Real-time data (messages, slots) is
      // already covered by onSnapshot listeners. Static data (profiles, explore
      // feed) is too expensive to re-read on every switch-app-and-back.
      refetchOnWindowFocus: false,

      // Still refetch on reconnect so coming back online feels responsive.
      refetchOnReconnect: true,
    },
    mutations: {
      // Mutations are one-off — don't retry them automatically.
      retry: 0,
    },
  },
});

/**
 * QUERY KEYS
 *
 * 📖 Query keys are how TanStack Query identifies cached data.
 * Using an array format makes cache invalidation easy and type-safe.
 *
 * Example: after confirming an appointment, you call:
 * queryClient.invalidateQueries({ queryKey: queryKeys.appointments(artistId) })
 * This tells TanStack Query to refetch all appointment queries for that artist.
 */
export const queryKeys = {
  // Artist profile
  artist: (id: string) => ["artist", id] as const,
  artistPortfolio: (id: string) => ["artist", id, "portfolio"] as const,
  artistSlots: (id: string) => ["artist", id, "slots"] as const,
  artistTrips: (id: string) => ["artist", id, "trips"] as const,
  artistStats: (id: string) => ["artist", id, "stats"] as const,

  // Public explore
  exploreArtists: (filters?: Record<string, unknown>) =>
    ["explore", "artists", filters] as const,
  publicArtistProfile: (slug: string) => ["publicArtist", slug] as const,

  // Appointments
  appointments: (artistId: string) => ["appointments", artistId] as const,
  appointmentRequests: (slotId: string) =>
    ["appointmentRequests", slotId] as const,
  myAppointments: (clientId: string) => ["myAppointments", clientId] as const,

  // CRM
  clientRecord: (artistId: string, clientId: string) =>
    ["clientRecord", artistId, clientId] as const,
  clientRecords: (artistId: string) => ["clientRecords", artistId] as const,
  clientSessions: (clientRecordId: string) =>
    ["clientSessions", clientRecordId] as const,

  // Messaging
  conversations: (userId: string) => ["conversations", userId] as const,
  messages: (conversationId: string) => ["messages", conversationId] as const,

  // Gamification
  badges: () => ["badges"] as const,
  leaderboard: () => ["leaderboard"] as const,
} as const;
