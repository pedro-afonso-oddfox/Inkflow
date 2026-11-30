/**
 * DOMAIN MODELS
 *
 * 📚 LESSON: TypeScript interfaces define the "shape" of your data.
 * Think of them as contracts. When you write `const user: ArtistProfile`,
 * TypeScript will yell at you if `user` is missing any required field.
 * This prevents tons of runtime bugs before you even run the code.
 */

// ─── Enums ────────────────────────────────────────────────────────────────────
// Enums are a named set of constants. Use them instead of magic strings like
// "artist" or "client" — they prevent typos and make refactoring easier.

export enum UserRole {
  ARTIST = "artist",
  CLIENT = "client",
}

export enum AppointmentStatus {
  REQUESTED = "requested", // Client submitted request, waiting for artist
  CONFIRMED = "confirmed", // Artist confirmed the booking
  DEPOSIT_PAID = "deposit_paid", // Client paid the deposit
  COMPLETED = "completed", // Session done
  CANCELLED_BY_ARTIST = "cancelled_by_artist",
  CANCELLED_BY_CLIENT = "cancelled_by_client",
  NO_SHOW = "no_show",
}

export enum SlotStatus {
  AVAILABLE = "available", // Open for booking
  PENDING = "pending", // Has incoming requests, not yet confirmed
  BOOKED = "booked", // Confirmed appointment
  BLOCKED = "blocked", // Artist blocked this time (personal, travel, etc.)
}

export enum MessagingChannel {
  WHATSAPP = "whatsapp",
  INSTAGRAM = "instagram",
  TIKTOK = "tiktok",
  EMAIL = "email",
  GOOGLE_CHAT = "google_chat",
  SMS = "sms",
  IN_APP = "in_app", // Our built-in chat (always available)
}

export enum TattooStyle {
  BLACKWORK = "blackwork",
  REALISM = "realism",
  TRADITIONAL = "traditional",
  NEO_TRADITIONAL = "neo_traditional",
  JAPANESE = "japanese",
  WATERCOLOR = "watercolor",
  GEOMETRIC = "geometric",
  MINIMALIST = "minimalist",
  TRIBAL = "tribal",
  DOTWORK = "dotwork",
  NEW_SCHOOL = "new_school",
  ORNAMENTAL = "ornamental",
}

// ─── Core User Models ─────────────────────────────────────────────────────────

/**
 * BaseUser contains fields shared by EVERY user, regardless of role.
 * ArtistProfile and ClientProfile both "extend" this — they inherit
 * all BaseUser fields and add their own on top.
 */
export interface BaseUser {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null; // `null` means they haven't set one yet
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
  fcmTokens: string[]; // Firebase Cloud Messaging tokens for push notifications
  timezone: string; // e.g. "America/Sao_Paulo" — important for scheduling!
  /** When the user confirmed they are 18 or older at sign-up. Missing on accounts made before the age gate. */
  ageConfirmedAt?: Date | null;
}

export interface ArtistProfile extends BaseUser {
  role: UserRole.ARTIST;
  bio: string;
  styles: TattooStyle[];
  priceRangeMin: number;
  priceRangeMax: number;
  currency: string; // ISO 4217, e.g. "BRL", "USD", "EUR"
  instagramHandle: string | null;
  tiktokHandle: string | null;
  websiteUrl: string | null;
  baseCity: string;
  baseCountry: string;
  baseCoordinates: GeoPoint | null; // For the map pin at their home studio
  isAcceptingRequests: boolean;
  depositsEnabled?: boolean; // Set by Cloud Functions once Stripe Connect is ready
  /** Hours before a session a client can cancel with a full refund (0 = never). Default 48. */
  cancellationWindowHours?: number;
  portfolioImageUrls: string[]; // Preview images for the explore feed
  coverImageUrl: string | null;
  googleCalendarId: string | null;
  integrations: ArtistIntegrations;
  gamification: ArtistGamification;
  stats: ArtistStats;
  isVerified: boolean;
  slug: string; // URL-friendly handle, e.g. "tattoo_by_mario"
}

export interface ClientProfile extends BaseUser {
  role: UserRole.CLIENT;
  phone: string | null;
  preferredStyles: TattooStyle[];
  gamification: ClientGamification;
  connectedArtistIds: string[]; // Artists who have created a CRM record for this client
}

// ─── Portfolio ────────────────────────────────────────────────────────────────

export interface PortfolioPost {
  id: string;
  artistId: string;
  mediaUrl: string; // Firebase Storage URL
  thumbnailUrl: string; // Compressed preview image
  mediaType: "image" | "video";
  caption: string;
  styles: TattooStyle[];
  bodyPart: string | null;
  /** Body map zone (concept A). Older posts lack it; it's guessed from bodyPart. */
  bodyZone?: "head" | "arm" | "torso" | "leg" | "foot" | null;
  sessionDurationHours: number | null;
  isPublic: boolean;
  likeCount: number;
  createdAt: Date;
}

// ─── Availability & Scheduling ────────────────────────────────────────────────

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export interface SlotLocation {
  city: string;
  country: string;
  studioName: string | null;
  coordinates: GeoPoint | null;
  address: string | null;
  isVirtual: boolean;
}

export interface AvailabilitySlot {
  id: string;
  artistId: string;
  tripId: string | null; // null = home studio
  startTime: Date;
  endTime: Date;
  durationMinutes: number;
  status: SlotStatus;
  location: SlotLocation;
  sessionType: "full_day" | "half_day" | "flash" | "consultation";
  depositRequired: number | null;
  /** ISO 4217 code copied from the artist when the slot is created. Older slots lack it. */
  currency?: string;
  notes: string;
  googleCalendarEventId: string | null; // Linked Google Calendar event
}

export interface Trip {
  id: string;
  artistId: string;
  title: string;
  destinationCity: string;
  destinationCountry: string;
  startDate: Date;
  endDate: Date;
  studioName: string | null;
  studioAddress: string | null;
  coordinates: GeoPoint | null;
  slotIds: string[]; // Availability slots created for this trip
  isPublic: boolean;
  bannerImageUrl: string | null;
  notes: string;
}

// ─── Appointments ─────────────────────────────────────────────────────────────

export interface AppointmentRequest {
  id: string;
  slotId: string; // "" for flash claims (date is agreed in messages)
  /** Set when the appointment comes from claiming a weekly flash design. */
  flashId?: string | null;
  artistId: string;
  clientId: string;
  clientName: string; // Denormalized for quick display without extra DB call
  clientAvatarUrl: string | null;
  status: AppointmentStatus;
  tattooDescription: string;
  tattooStyle: TattooStyle | null;
  referenceImageUrls: string[];
  bodyPlacement: string;
  /** @deprecated Older requests only. New requests use estimatedSizeCm. */
  estimatedSizeInches?: number | null;
  estimatedSizeCm?: number | null;
  budget: number | null;
  /** ISO 4217 code of the artist's currency, for budget and deposit. Older requests lack it. */
  currency?: string;
  preferredChannel: MessagingChannel;
  clientNotes: string;
  artistNotes: string; // Private notes only the artist can see
  depositPaid: boolean;
  depositAmount: number | null;
  /** Artist's cancellation window, frozen when the deposit was paid. */
  cancellationWindowHours?: number;
  refundStatus?: "refunded" | "not_refundable" | "failed";
  confirmedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

// ─── Weekly flash drop ────────────────────────────────────────────────────────

export interface FlashDesign {
  id: string;
  artistId: string;
  artistName: string;
  artistAvatarUrl: string | null;
  city: string;     // As the artist typed it, for display
  cityKey: string;  // Normalised (see utils/flash cityKey), for queries
  weekId: string;   // ISO week, e.g. "2026-W49"
  imageUrl: string;
  title: string;
  sizeCm: number;
  price: number;
  deposit: number;
  currency: string;
  status: "available" | "held" | "claimed";
  heldBy: string | null;        // Appointment id holding it while the client pays
  heldUntil: Date | null;
  claimedBy: string | null;     // Client id once the deposit is paid
  appointmentId: string | null; // Appointment of the paid claim
  createdAt: Date;
}

// ─── Client Records (CRM) ─────────────────────────────────────────────────────

export interface ClientMediaItem {
  id: string;
  url: string;
  thumbnailUrl: string;
  type: "before" | "after" | "healed" | "reference" | "design";
  sessionId: string | null;
  uploadedAt: Date;
  uploadedBy: "artist" | "client";
  notes: string;
}

export interface TattooSession {
  id: string;
  clientRecordId: string;
  artistId: string;
  clientId: string;
  appointmentId: string | null;
  date: Date;
  durationMinutes: number;
  bodyPart: string;
  description: string;
  style: TattooStyle;
  priceCharged: number;
  depositAmount: number;
  isPaid: boolean;
  mediaIds: string[];
  portfolioPostId: string | null; // If this session was turned into a portfolio post
}

/**
 * ClientRecord is the artist's PRIVATE CRM entry for a client.
 * This is NOT the same as the client's own profile.
 * The client CANNOT see these notes — only the artist can.
 */
export interface ClientRecord {
  id: string;
  artistId: string;
  clientId: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string | null;
  clientAvatarUrl: string | null;
  totalSessions: number;
  totalSpend: number;
  firstSessionDate: Date | null;
  lastSessionDate: Date | null;
  preferredChannel: MessagingChannel;
  notes: string; // Private artist notes
  tags: string[]; // e.g. ["vip", "repeat", "referral"]
  healthNotes: string; // Allergies, skin conditions (should be encrypted)
  mediaArchive: ClientMediaItem[];
  createdAt: Date;
  updatedAt: Date;
}

// ─── Messaging ────────────────────────────────────────────────────────────────

export interface Conversation {
  id: string;
  artistId: string;
  clientId: string;
  artistName: string;
  clientName: string;
  artistAvatarUrl: string | null;
  clientAvatarUrl: string | null;
  channel: MessagingChannel;
  lastMessage: string;
  lastMessageAt: Date;
  unreadCountArtist: number;
  unreadCountClient: number;
  externalThreadId: string | null; // IG thread ID, WhatsApp conversation ID, etc.
  isArchived: boolean;
  /** Timestamp of the last time the artist read this conversation (for read receipts). */
  lastReadAtArtist: Date | null;
  /** Timestamp of the last time the client read this conversation (for read receipts). */
  lastReadAtClient: Date | null;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderRole: UserRole;
  content: string;
  mediaUrls: string[];
  channel: MessagingChannel;
  externalMessageId: string | null;
  isRead: boolean;
  sentAt: Date;
  deliveredAt: Date | null;
  /** Older messages have no kind: they are plain text/photo messages. */
  kind?: MessageKind;
  /** kind "sketch": 1, 2, 3… numbered per conversation by the artist's app. */
  sketchVersion?: number;
  /** kind "sketch_approval": the sketch message the client approved. */
  approvesMessageId?: string;
}

/**
 * text: normal message. sketch: a design draft sent by the artist (image in
 * mediaUrls[0], note in content). sketch_approval: the client approving one
 * version. Messages are immutable, so approval is its own message.
 */
export type MessageKind = "text" | "sketch" | "sketch_approval";

// ─── Integrations ─────────────────────────────────────────────────────────────

export interface ArtistIntegrations {
  whatsapp: {
    connected: boolean;
    phoneNumber: string | null;
    accessToken: string | null;
  };
  instagram: {
    connected: boolean;
    userId: string | null;
    accessToken: string | null;
    pageId: string | null;
  };
  tiktok: {
    connected: boolean;
    userId: string | null;
    accessToken: string | null;
  };
  googleCalendar: {
    connected: boolean;
    calendarId: string | null;
    refreshToken: string | null;
    accessToken?: string | null;
    connectedAt?: Date | null;
  };
  googleChat: {
    connected: boolean;
    spaceId: string | null;
    webhookUrl: string | null;
  };
  email: {
    connected: boolean;
    address: string | null;
    smtpConfigured: boolean;
  };
}

// ─── Gamification ─────────────────────────────────────────────────────────────

export type BadgeRarity = "common" | "rare" | "epic" | "legendary";

export interface Badge {
  id: string;
  slug: BadgeSlug;
  name: string;
  description: string;
  iconUrl: string;
  earnedAt: Date;
  rarity: BadgeRarity;
}

export enum BadgeSlug {
  // Milestone badges
  FIRST_BOOKING = "first_booking",
  TEN_BOOKINGS = "ten_bookings",
  HUNDRED_BOOKINGS = "hundred_bookings",
  // Streak badges
  STREAK_7_DAYS = "streak_7_days",
  STREAK_30_DAYS = "streak_30_days",
  STREAK_90_DAYS = "streak_90_days",
  STREAK_365_DAYS = "streak_365_days",
  // Travel badges
  FIRST_TRIP = "first_trip",
  NOMAD = "nomad", // 5 different cities
  GLOBE_TROTTER = "globe_trotter", // 3 different countries
  // Style mastery
  STYLE_SPECIALIST = "style_specialist", // 20 posts in one style
  MULTI_STYLE = "multi_style", // Posts in 5+ styles
  // Community
  INTEGRATOR = "integrator", // All platforms connected
  SUPER_ARTIST = "super_artist", // Top 10% engagement
  // Client badges
  FIRST_TATTOO = "first_tattoo",
  LOYAL_CLIENT = "loyal_client", // 3 sessions with same artist
  COLLECTOR = "collector", // 3 different artists
  AMBASSADOR = "ambassador", // Referred 3 clients
}

export interface ArtistStreaks {
  postingStreak: number; // Consecutive days with a portfolio post
  longestPostingStreak: number;
  bookingStreak: number; // Consecutive weeks fully booked
  lastPostDate: Date | null;
  lastBookingDate: Date | null;
}

export interface ArtistGamification {
  level: number; // 1-50
  currentXP: number;
  totalXP: number;
  xpToNextLevel: number;
  badges: Badge[];
  streaks: ArtistStreaks;
  leaderboardRank: number | null;
}

export interface ClientGamification {
  loyaltyPoints: number;
  level: number;
  badges: Badge[];
  visitCount: number;
  referralCount: number;
}

// ─── Supporting ───────────────────────────────────────────────────────────────

export interface ArtistStats {
  totalAppointments: number;
  completedAppointments: number;
  cancelledAppointments: number;
  averageRating: number | null;
  reviewCount: number;
  repeatClientPercentage: number;
  totalEarnings: number; // Private, artist-only
  profileViewCount: number;
}

export enum NotificationType {
  NEW_APPOINTMENT_REQUEST = "new_appointment_request",
  APPOINTMENT_CONFIRMED = "appointment_confirmed",
  APPOINTMENT_CANCELLED = "appointment_cancelled",
  NEW_MESSAGE = "new_message",
  LEVEL_UP = "level_up",
  BADGE_EARNED = "badge_earned",
  STREAK_MILESTONE = "streak_milestone",
  TRIP_REMINDER = "trip_reminder",
  SLOT_REMINDER = "slot_reminder",
}

export interface AppNotification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  data: Record<string, string>;
  isRead: boolean;
  createdAt: Date;
}

// ─── Reviews ──────────────────────────────────────────────────────────────────

/**
 * A review is written by a client after a COMPLETED appointment.
 * It lives in the top-level "reviews" collection for easy querying.
 * We also denormalize averageRating onto ArtistProfile so it's instantly
 * readable without a second query.
 */
export interface Review {
  id: string;
  artistId: string;
  clientId: string;
  clientName: string;
  clientAvatarUrl: string | null;
  appointmentId: string;
  rating: 1 | 2 | 3 | 4 | 5;
  comment: string;
  tattooStyle: TattooStyle | null;
  bodyPlacement: string | null;
  isPublic: boolean;
  createdAt: Date;
}

// ─── Healing Diary ────────────────────────────────────────────────────────────

/**
 * One per completed appointment (doc id = appointment id). Created by the
 * client the first time they open the diary. The artist can read it and
 * leave a note; only the client adds photos and decides on portfolio use.
 */
export interface HealingJournal {
  id: string; // = appointmentId
  appointmentId: string;
  artistId: string;
  clientId: string;
  clientName: string;
  artistName: string;
  tattooDescription: string;
  bodyPlacement: string;
  startedAt: Date; // the appointment's completedAt (day 1)
  artistNote: string | null;
  artistNoteAt: Date | null;
  /** null = not asked yet; true = client agreed the healed photo can go in the artist's portfolio */
  portfolioConsent: boolean | null;
  portfolioConsentAt: Date | null;
  createdAt: Date;
}

/** A healed photo a client chose to share; public and anonymous (doc id = appointment id). */
export interface HealedProof {
  id: string;
  artistId: string;
  photoUrl: string;
  day: number;
  bodyPlacement: string | null;
  tattooDescription: string | null;
  sharedAt: Date;
}

/** A dated photo in the diary. Doc id = the day number, so one photo per day. */
export interface HealingEntry {
  id: string;
  day: number;
  photoUrl: string;
  createdAt: Date;
}
