/**
 * UI STORE (Zustand)
 *
 * 📚 LESSON: This store holds global UI state that multiple components need to share.
 * Examples: is a modal open? Is the app offline? What's the active theme?
 *
 * Rule of thumb: if two components that aren't parent/child need to share
 * UI state, put it here instead of prop-drilling.
 */

import { create } from "zustand";
import { AppointmentRequest } from "@/types/models";

interface UIState {
  // Bottom sheet / modal management
  activeBottomSheet: string | null;
  appointmentRequestDraft: Partial<AppointmentRequest> | null;

  // Network status
  isOffline: boolean;

  // Theme
  isDarkMode: boolean;

  // Actions
  openBottomSheet: (id: string) => void;
  closeBottomSheet: () => void;
  setAppointmentDraft: (draft: Partial<AppointmentRequest> | null) => void;
  setOffline: (isOffline: boolean) => void;
  toggleDarkMode: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  activeBottomSheet: null,
  appointmentRequestDraft: null,
  isOffline: false,
  isDarkMode: true, // InkFlow defaults to dark mode — it's a tattoo app!

  openBottomSheet: (id) => set({ activeBottomSheet: id }),
  closeBottomSheet: () => set({ activeBottomSheet: null }),
  setAppointmentDraft: (draft) => set({ appointmentRequestDraft: draft }),
  setOffline: (isOffline) => set({ isOffline }),
  toggleDarkMode: () => set((state) => ({ isDarkMode: !state.isDarkMode })),
}));
