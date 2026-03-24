/**
 * Firestore messaging helpers — unit tests
 *
 * Covers:
 *  - resetUnreadCount: zeroes the count AND writes lastReadAt timestamp
 *  - sendMessage: writes message doc, updates lastMessage preview
 *    (uses "📷 Photo" for image-only messages)
 */

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockUpdateDoc = jest.fn().mockResolvedValue(undefined);
const mockAddDoc = jest.fn().mockResolvedValue({ id: "msg-1" });
const mockServerTimestamp = jest.fn(() => "__SERVER_TS__");
const mockIncrement = jest.fn((n: number) => `__INCREMENT_${n}__`);
const mockDoc = jest.fn((_db: any, ...segments: string[]) => segments.join("/"));
const mockCollection = jest.fn((_db: any, ...segments: string[]) => segments.join("/"));

jest.mock("firebase/firestore", () => ({
  updateDoc: (...args: any[]) => mockUpdateDoc(...args),
  addDoc: (...args: any[]) => mockAddDoc(...args),
  serverTimestamp: () => mockServerTimestamp(),
  increment: (n: number) => mockIncrement(n),
  doc: (_db: any, ...segs: string[]) => mockDoc(_db, ...segs),
  collection: (_db: any, ...segs: string[]) => mockCollection(_db, ...segs),
  // Stubs for other imports used at module load time
  getDoc: jest.fn(),
  getDocs: jest.fn(),
  setDoc: jest.fn(),
  deleteDoc: jest.fn(),
  query: jest.fn(),
  where: jest.fn(),
  orderBy: jest.fn(),
  limit: jest.fn(),
  startAfter: jest.fn(),
  onSnapshot: jest.fn(() => jest.fn()),
  Timestamp: { now: jest.fn() },
  runTransaction: jest.fn(),
}));

jest.mock("../../src/services/firebase/config", () => ({
  db: "__MOCK_DB__",
  storage: {},
  auth: {},
  functions: {},
}));

import { resetUnreadCount, sendMessage } from "../../src/services/firebase/firestore";
import { MessagingChannel, UserRole } from "../../src/types/models";

// ─── resetUnreadCount ──────────────────────────────────────────────────────────

describe("resetUnreadCount", () => {
  beforeEach(() => jest.clearAllMocks());

  it("zeroes unreadCountArtist and writes lastReadAtArtist when role=artist", async () => {
    await resetUnreadCount("conv-1", "artist");

    expect(mockUpdateDoc).toHaveBeenCalledTimes(1);
    const [_ref, update] = mockUpdateDoc.mock.calls[0];
    expect(update).toMatchObject({
      unreadCountArtist: 0,
      lastReadAtArtist: "__SERVER_TS__",
    });
    expect(update).not.toHaveProperty("unreadCountClient");
    expect(update).not.toHaveProperty("lastReadAtClient");
  });

  it("zeroes unreadCountClient and writes lastReadAtClient when role=client", async () => {
    await resetUnreadCount("conv-1", "client");

    expect(mockUpdateDoc).toHaveBeenCalledTimes(1);
    const [_ref, update] = mockUpdateDoc.mock.calls[0];
    expect(update).toMatchObject({
      unreadCountClient: 0,
      lastReadAtClient: "__SERVER_TS__",
    });
    expect(update).not.toHaveProperty("unreadCountArtist");
    expect(update).not.toHaveProperty("lastReadAtArtist");
  });

  it("targets the correct conversations document", async () => {
    await resetUnreadCount("conv-abc", "artist");
    // doc() was called with db + "conversations" + "conv-abc"
    expect(mockDoc).toHaveBeenCalledWith("__MOCK_DB__", "conversations", "conv-abc");
  });
});

// ─── sendMessage ───────────────────────────────────────────────────────────────

describe("sendMessage", () => {
  beforeEach(() => jest.clearAllMocks());

  const baseMessage = {
    conversationId: "conv-1",
    senderId: "artist-1",
    senderRole: "artist" as UserRole,
    content: "",
    mediaUrls: [] as string[],
    channel: MessagingChannel.IN_APP,
    externalMessageId: null,
    isRead: false,
  };

  it("uses '📷 Photo' as lastMessage preview when content is empty (image-only)", async () => {
    await sendMessage("conv-1", { ...baseMessage, content: "", mediaUrls: ["https://example.com/photo.jpg"] });

    const updateCall = mockUpdateDoc.mock.calls[0];
    expect(updateCall[1]).toMatchObject({ lastMessage: "📷 Photo" });
  });

  it("uses the message content as lastMessage preview when content is non-empty", async () => {
    await sendMessage("conv-1", { ...baseMessage, content: "Hey there!", mediaUrls: [] });

    const updateCall = mockUpdateDoc.mock.calls[0];
    expect(updateCall[1]).toMatchObject({ lastMessage: "Hey there!" });
  });

  it("increments unreadCountClient when artist sends a message", async () => {
    await sendMessage("conv-1", { ...baseMessage, senderRole: UserRole.ARTIST });

    const updateCall = mockUpdateDoc.mock.calls[0];
    expect(updateCall[1]).toHaveProperty("unreadCountClient");
  });

  it("increments unreadCountArtist when client sends a message", async () => {
    await sendMessage("conv-1", { ...baseMessage, senderRole: UserRole.CLIENT, senderId: "client-1" });

    const updateCall = mockUpdateDoc.mock.calls[0];
    expect(updateCall[1]).toHaveProperty("unreadCountArtist");
  });

  it("writes the message doc to the messages subcollection", async () => {
    await sendMessage("conv-1", { ...baseMessage, content: "Hello" });

    expect(mockAddDoc).toHaveBeenCalledTimes(1);
    expect(mockCollection).toHaveBeenCalledWith("__MOCK_DB__", "conversations", "conv-1", "messages");
  });

  it("includes sentAt: serverTimestamp() in the message doc", async () => {
    await sendMessage("conv-1", { ...baseMessage, content: "Hi" });

    const addDocArg = mockAddDoc.mock.calls[0][1];
    expect(addDocArg).toMatchObject({ sentAt: "__SERVER_TS__" });
  });
});
