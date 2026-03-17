/**
 * AUTH STORE (Zustand)
 *
 * 📚 LESSON: Zustand is a state management library.
 * Think of a "store" as a global variable that any component can read and update.
 * Unlike React's useState (which is local to one component),
 * Zustand state is shared across the ENTIRE app.
 *
 * When should you use Zustand vs useState?
 * - useState → local UI state (is this dropdown open? what text is in this input?)
 * - Zustand → global app state (who is logged in? what's their role?)
 *
 * The auth store is special — it's the single source of truth for:
 * - Who is logged in
 * - Their role (artist or client)
 * - Their full profile data
 */

import { create } from "zustand";
import { ArtistProfile, ClientProfile, UserRole } from "@/types/models";

interface AuthState {
  // State
  user: ArtistProfile | ClientProfile | null;
  isLoading: boolean; // true while we're checking if a session exists on app start
  isAuthenticated: boolean;

  // 📖 Derived helpers — computed from `user` for convenience
  isArtist: boolean;
  isClient: boolean;

  // Actions — functions that update the state
  setUser: (user: ArtistProfile | ClientProfile | null) => void;
  setLoading: (isLoading: boolean) => void;
  clearUser: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  // Initial state
  user: null,
  isLoading: true, // Start as true — we check auth on app launch
  isAuthenticated: false,
  isArtist: false,
  isClient: false,

  // Actions
  setUser: (user) =>
    set({
      user,
      isAuthenticated: !!user,
      isArtist: user?.role === UserRole.ARTIST,
      isClient: user?.role === UserRole.CLIENT,
      isLoading: false,
    }),

  setLoading: (isLoading) => set({ isLoading }),

  clearUser: () =>
    set({
      user: null,
      isAuthenticated: false,
      isArtist: false,
      isClient: false,
      isLoading: false,
    }),
}));

// ─── Typed selectors ──────────────────────────────────────────────────────────
// 📖 These are helper functions to get typed data from the store.
// Instead of casting everywhere, you call these to get properly typed profiles.

export function selectArtistProfile(
  state: AuthState
): ArtistProfile | undefined {
  return state.isArtist ? (state.user as ArtistProfile) : undefined;
}

export function selectClientProfile(
  state: AuthState
): ClientProfile | undefined {
  return state.isClient ? (state.user as ClientProfile) : undefined;
}

// Re-export UserRole for convenience so screens don't need to import from models
export { UserRole };
