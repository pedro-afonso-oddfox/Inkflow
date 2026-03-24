/**
 * PUSH NOTIFICATION SERVICE TESTS
 *
 * Tests for the client-side push notification helpers:
 * - registerForPushNotifications
 * - scheduleSessionReminder
 * - cancelScheduledNotification
 * - showLocalNotification
 *
 * Cloud Function trigger logic (onNewMessage, onAppointmentStatusChanged,
 * onNewBookingRequest) is tested in __tests__/functions/pushTriggers.test.ts.
 */

// ─── Mocks ────────────────────────────────────────────────────────────────────

jest.mock("expo-notifications", () => ({
  getPermissionsAsync:              jest.fn(),
  requestPermissionsAsync:          jest.fn(),
  getExpoPushTokenAsync:            jest.fn(),
  setNotificationChannelAsync:      jest.fn(),
  setNotificationHandler:           jest.fn(),
  scheduleNotificationAsync:        jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  AndroidImportance: { MAX: 5 },
  SchedulableTriggerInputTypes: { DATE: "date" },
}));

import * as NotifModule from "expo-notifications";
const Notifs = NotifModule as jest.Mocked<typeof NotifModule>;

const mockGetPermissionsAsync             = Notifs.getPermissionsAsync;
const mockRequestPermissionsAsync         = Notifs.requestPermissionsAsync;
const mockGetExpoPushTokenAsync           = Notifs.getExpoPushTokenAsync;
const mockScheduleNotificationAsync       = Notifs.scheduleNotificationAsync;
const mockCancelScheduledNotificationAsync = Notifs.cancelScheduledNotificationAsync;

jest.mock("expo-constants", () => ({
  __esModule: true,
  default: {
    expoConfig: {
      extra: {
        eas: { projectId: "test-project-id" },
      },
    },
  },
}));

jest.mock("react-native", () => ({
  Platform: { OS: "ios" },
}));

// ─── System under test ────────────────────────────────────────────────────────

import {
  registerForPushNotifications,
  scheduleSessionReminder,
  cancelScheduledNotification,
  showLocalNotification,
} from "../../src/services/notifications";

// ─── Tests ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  // Reset env var for each test
  delete process.env.EXPO_PUBLIC_USE_EMULATOR;
});

// ── registerForPushNotifications ─────────────────────────────────────────────

describe("registerForPushNotifications", () => {
  it("returns null in emulator mode without requesting permission", async () => {
    process.env.EXPO_PUBLIC_USE_EMULATOR = "true";
    const token = await registerForPushNotifications();
    expect(token).toBeNull();
    expect(mockGetPermissionsAsync).not.toHaveBeenCalled();
  });

  it("returns push token when permission is already granted", async () => {
    mockGetPermissionsAsync.mockResolvedValue({ status: "granted" });
    mockGetExpoPushTokenAsync.mockResolvedValue({ data: "ExponentPushToken[abc123]" });

    const token = await registerForPushNotifications();
    expect(token).toBe("ExponentPushToken[abc123]");
    expect(mockRequestPermissionsAsync).not.toHaveBeenCalled();
  });

  it("requests permission when not already granted", async () => {
    mockGetPermissionsAsync.mockResolvedValue({ status: "undetermined" });
    mockRequestPermissionsAsync.mockResolvedValue({ status: "granted" });
    mockGetExpoPushTokenAsync.mockResolvedValue({ data: "ExponentPushToken[xyz]" });

    const token = await registerForPushNotifications();
    expect(mockRequestPermissionsAsync).toHaveBeenCalled();
    expect(token).toBe("ExponentPushToken[xyz]");
  });

  it("returns null when permission is denied", async () => {
    mockGetPermissionsAsync.mockResolvedValue({ status: "undetermined" });
    mockRequestPermissionsAsync.mockResolvedValue({ status: "denied" });

    const token = await registerForPushNotifications();
    expect(token).toBeNull();
    expect(mockGetExpoPushTokenAsync).not.toHaveBeenCalled();
  });

  it("returns null when getExpoPushTokenAsync throws", async () => {
    mockGetPermissionsAsync.mockResolvedValue({ status: "granted" });
    mockGetExpoPushTokenAsync.mockRejectedValue(new Error("Network error"));

    const token = await registerForPushNotifications();
    expect(token).toBeNull();
  });
});

// ── scheduleSessionReminder ───────────────────────────────────────────────────

describe("scheduleSessionReminder", () => {
  it("schedules a notification and returns its id", async () => {
    mockScheduleNotificationAsync.mockResolvedValue("notif-id-123");
    const future = new Date(Date.now() + 3 * 60 * 60 * 1000); // 3 hours from now

    const id = await scheduleSessionReminder(future, "Alex Reyes");
    expect(mockScheduleNotificationAsync).toHaveBeenCalledTimes(1);
    expect(id).toBe("notif-id-123");
  });

  it("returns empty string when trigger time is in the past", async () => {
    const past = new Date(Date.now() - 30 * 60 * 1000); // 30 min ago
    const id = await scheduleSessionReminder(past, "Alex Reyes");
    expect(id).toBe("");
    expect(mockScheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it("includes artist name in the notification body", async () => {
    mockScheduleNotificationAsync.mockResolvedValue("n1");
    const future = new Date(Date.now() + 2 * 60 * 60 * 1000);

    await scheduleSessionReminder(future, "Maria Luz", 60);
    const call = mockScheduleNotificationAsync.mock.calls[0][0];
    expect(call.content.body).toContain("Maria Luz");
  });
});

// ── cancelScheduledNotification ───────────────────────────────────────────────

describe("cancelScheduledNotification", () => {
  it("cancels a scheduled notification by id", async () => {
    await cancelScheduledNotification("notif-id-abc");
    expect(mockCancelScheduledNotificationAsync).toHaveBeenCalledWith("notif-id-abc");
  });

  it("is a no-op when id is empty string", async () => {
    await cancelScheduledNotification("");
    expect(mockCancelScheduledNotificationAsync).not.toHaveBeenCalled();
  });
});

// ── showLocalNotification ─────────────────────────────────────────────────────

describe("showLocalNotification", () => {
  it("shows an immediate local notification", async () => {
    mockScheduleNotificationAsync.mockResolvedValue("local-1");
    await showLocalNotification("Test title", "Test body", { type: "test" });

    expect(mockScheduleNotificationAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        content: expect.objectContaining({ title: "Test title", body: "Test body" }),
        trigger: null,
      })
    );
  });
});
