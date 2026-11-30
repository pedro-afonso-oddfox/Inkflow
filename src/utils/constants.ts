/**
 * APP CONSTANTS
 *
 * 📚 LESSON: Keep magic numbers and strings in one place.
 * Instead of writing `500` in 10 different files, define LEVEL_1_XP_THRESHOLD = 500
 * here and import it everywhere. When you change it, you only change it once.
 */

// ─── Gamification ─────────────────────────────────────────────────────────────

export const LEVEL_XP_THRESHOLDS: number[] = [
  0, // Level 1: Fresh Ink
  500, // Level 2: Apprentice
  1_500, // Level 3: Journeyman
  3_500, // Level 4: Craftsperson
  7_000, // Level 5: Artisan
  12_000, // Level 6: Master
  20_000, // Level 7: Grand Master
  32_000, // Level 8: Legend
  50_000, // Level 9: Icon
  75_000, // Level 10: Immortal
  110_000, // Level 11
  160_000, // Level 12
  225_000, // Level 13
  310_000, // Level 14
  420_000, // Level 15: Hall of Fame
];

export const LEVEL_TITLES: Record<number, string> = {
  1: "Fresh Ink",
  2: "Apprentice",
  3: "Journeyman",
  4: "Craftsperson",
  5: "Artisan",
  6: "Master",
  7: "Grand Master",
  8: "Legend",
  9: "Icon",
  10: "Immortal",
  11: "Ascendant",
  12: "Transcendent",
  13: "Mythic",
  14: "Divine",
  15: "Hall of Fame",
};

export const XP_REWARDS = {
  COMPLETE_APPOINTMENT: 100,
  POST_PORTFOLIO: 20,
  TEN_PORTFOLIO_LIKES: 15,
  CLIENT_REPEAT_VISIT: 50,
  STREAK_7_DAYS: 75,
  STREAK_30_DAYS: 300,
  STREAK_90_DAYS: 1000,
  FIRST_APPOINTMENT: 50,
  CONNECT_INTEGRATION: 25,
  COMPLETE_PROFILE: 100,
  FIRST_TRIP: 150,
} as const;

// ─── Appointment ──────────────────────────────────────────────────────────────

export const SESSION_TYPES = {
  full_day: { label: "Full Day", hours: 8 },
  half_day: { label: "Half Day", hours: 4 },
  flash: { label: "Flash Tattoo", hours: 1 },
  consultation: { label: "Consultation", hours: 1 },
} as const;

// ─── Tattoo Styles Display Labels ─────────────────────────────────────────────

export const TATTOO_STYLE_LABELS: Record<string, string> = {
  blackwork: "Blackwork",
  realism: "Realism",
  traditional: "Traditional",
  neo_traditional: "Neo Traditional",
  japanese: "Japanese",
  watercolor: "Watercolor",
  geometric: "Geometric",
  minimalist: "Minimalist",
  tribal: "Tribal",
  dotwork: "Dotwork",
  new_school: "New School",
  ornamental: "Ornamental",
};

// ─── Messaging Channel Display ─────────────────────────────────────────────────

export const CHANNEL_LABELS: Record<string, string> = {
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  tiktok: "TikTok",
  email: "Email",
  google_chat: "Google Chat",
  sms: "SMS",
  in_app: "InkFlow Chat",
};

export const CHANNEL_COLORS: Record<string, string> = {
  whatsapp: "#25D366",
  instagram: "#E1306C",
  tiktok: "#010101",
  email: "#EA4335",
  google_chat: "#1AA260",
  sms: "#007AFF",
  in_app: "#E8553F",
};

// ─── Pagination ───────────────────────────────────────────────────────────────

export const PAGE_SIZE = 20; // Number of items to load per page

// ─── Storage Paths ────────────────────────────────────────────────────────────

export const STORAGE_PATHS = {
  avatar: (userId: string) => `avatars/${userId}/profile.jpg`,
  cover: (userId: string) => `avatars/${userId}/cover.jpg`,
  portfolio: (artistId: string, fileName: string) =>
    `portfolio/${artistId}/${fileName}`,
  clientMedia: (artistId: string, clientId: string, mediaId: string) =>
    `clientMedia/${artistId}/${clientId}/${mediaId}`,
  tripBanners: (artistId: string, tripId: string) => `trips/${artistId}/${tripId}/banner`,
  flash: (artistId: string, fileName: string) => `flash/${artistId}/${fileName}`,
  messages: (conversationId: string, fileName: string) =>
    `messages/${conversationId}/${fileName}`,
} as const;
