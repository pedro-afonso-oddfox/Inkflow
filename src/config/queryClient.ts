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
      // How long before a cached result is considered stale and needs re-fetching
      staleTime: 1000 * 60 * 5, // 5 minutes

      // How long to keep data in cache after it's no longer used
      gcTime: 1000 * 60 * 30, // 30 minutes (formerly cacheTime)

      // Don't retry failed queries by default — Firebase errors are usually
      // auth/permission issues that won't fix themselves on retry
      retry: 1,

      // Refetch when the app comes back into focus (user switches apps and returns)
      refetchOnWindowFocus: true,
    },
    mutations: {
      // Mutations are one-off — don't retry them automatically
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
