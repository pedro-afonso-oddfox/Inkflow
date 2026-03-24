/**
 * FIRESTORE TYPING INDICATOR TESTS
 *
 * Tests for setTyping and subscribeToTyping helpers.
 */

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockSetDoc = jest.fn();
const mockDeleteDoc = jest.fn();
const mockOnSnapshot = jest.fn();
const mockDoc = jest.fn((...args: any[]) => ({ _path: args.slice(1).join("/") }));
const mockCollection = jest.fn((...args: any[]) => ({ _path: args.slice(1).join("/") }));

jest.mock("firebase/firestore", () => ({
  doc: (...args: any[]) => mockDoc(...args),
  collection: (...args: any[]) => mockCollection(...args),
  setDoc: (ref: any, data: any) => mockSetDoc(ref, data),
  deleteDoc: (ref: any) => mockDeleteDoc(ref),
  onSnapshot: (...args: any[]) => mockOnSnapshot(...args),
  serverTimestamp: jest.fn(() => ({ _type: "serverTimestamp" })),
  // unused but imported by the module
  getDoc: jest.fn(),
  getDocs: jest.fn(),
  updateDoc: jest.fn(),
  addDoc: jest.fn(),
  query: jest.fn((...args: any[]) => ({ _query: args })),
  where: jest.fn((...args: any[]) => ({ _where: args })),
  orderBy: jest.fn((...args: any[]) => ({ _orderBy: args })),
  limit: jest.fn((n: any) => ({ _limit: n })),
  startAfter: jest.fn(),
  runTransaction: jest.fn(),
  increment: jest.fn((n: number) => ({ _type: "increment", amount: n })),
  Timestamp: {
    fromDate: (d: Date) => ({ seconds: Math.floor(d.getTime() / 1000), nanoseconds: 0, toDate: () => d, toMillis: () => d.getTime() }),
    now: () => ({ seconds: 1735725600, nanoseconds: 0, toDate: () => new Date(), toMillis: () => 1735725600000 }),
    prototype: {},
  },
}));

jest.mock("../../src/services/firebase/config", () => ({ db: {} }));

import { setTyping, subscribeToTyping } from "../../src/services/firebase/firestore";

// ─── Tests ────────────────────────────────────────────────────────────────────

beforeEach(() => jest.clearAllMocks());

describe("setTyping", () => {
  it("calls setDoc with role and serverTimestamp when isTyping=true", async () => {
    mockSetDoc.mockResolvedValue(undefined);

    await setTyping("conv-1", "user-1", "artist", true);

    expect(mockDoc).toHaveBeenCalledWith(
      expect.anything(),
      "conversations",
      "conv-1",
      "typing",
      "user-1"
    );
    expect(mockSetDoc).toHaveBeenCalledWith(
      expect.objectContaining({ _path: "conversations/conv-1/typing/user-1" }),
      expect.objectContaining({ role: "artist", updatedAt: expect.anything() })
    );
    expect(mockDeleteDoc).not.toHaveBeenCalled();
  });

  it("calls deleteDoc when isTyping=false", async () => {
    mockDeleteDoc.mockResolvedValue(undefined);

    await setTyping("conv-1", "user-1", "client", false);

    expect(mockDoc).toHaveBeenCalledWith(
      expect.anything(),
      "conversations",
      "conv-1",
      "typing",
      "user-1"
    );
    expect(mockDeleteDoc).toHaveBeenCalledWith(
      expect.objectContaining({ _path: "conversations/conv-1/typing/user-1" })
    );
    expect(mockSetDoc).not.toHaveBeenCalled();
  });

  it("uses the correct role for a client", async () => {
    mockSetDoc.mockResolvedValue(undefined);

    await setTyping("conv-2", "client-99", "client", true);

    expect(mockSetDoc).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ role: "client" })
    );
  });
});

describe("subscribeToTyping", () => {
  it("subscribes to the typing subcollection", () => {
    mockOnSnapshot.mockReturnValue(() => {});

    subscribeToTyping("conv-1", "user-1", jest.fn());

    expect(mockCollection).toHaveBeenCalledWith(
      expect.anything(),
      "conversations",
      "conv-1",
      "typing"
    );
    expect(mockOnSnapshot).toHaveBeenCalled();
  });

  it("returns the unsubscribe function from onSnapshot", () => {
    const mockUnsub = jest.fn();
    mockOnSnapshot.mockReturnValue(mockUnsub);

    const unsub = subscribeToTyping("conv-1", "user-1", jest.fn());

    expect(unsub).toBe(mockUnsub);
  });

  it("reports isTyping=true when a DIFFERENT user has a recent doc", () => {
    let snapshotCallback: (snap: any) => void = () => {};
    mockOnSnapshot.mockImplementation((_ref: any, cb: any) => {
      snapshotCallback = cb;
      return () => {};
    });

    const onUpdate = jest.fn();
    subscribeToTyping("conv-1", "user-1", onUpdate);

    const recentMillis = Date.now() - 1_000; // 1s ago — well within 6s stale window
    snapshotCallback({
      docs: [
        {
          id: "user-2", // different user
          data: () => ({
            role: "client",
            updatedAt: { toMillis: () => recentMillis },
          }),
        },
      ],
    });

    expect(onUpdate).toHaveBeenCalledWith(true);
  });

  it("filters out the current user's own doc", () => {
    let snapshotCallback: (snap: any) => void = () => {};
    mockOnSnapshot.mockImplementation((_ref: any, cb: any) => {
      snapshotCallback = cb;
      return () => {};
    });

    const onUpdate = jest.fn();
    subscribeToTyping("conv-1", "user-1", onUpdate);

    const recentMillis = Date.now() - 500;
    snapshotCallback({
      docs: [
        {
          id: "user-1", // own doc — must be ignored
          data: () => ({
            role: "artist",
            updatedAt: { toMillis: () => recentMillis },
          }),
        },
      ],
    });

    expect(onUpdate).toHaveBeenCalledWith(false);
  });

  it("reports isTyping=false when the other user's doc is stale (>6s old)", () => {
    let snapshotCallback: (snap: any) => void = () => {};
    mockOnSnapshot.mockImplementation((_ref: any, cb: any) => {
      snapshotCallback = cb;
      return () => {};
    });

    const onUpdate = jest.fn();
    subscribeToTyping("conv-1", "user-1", onUpdate);

    const staleMillis = Date.now() - 10_000; // 10s ago — beyond the 6s threshold
    snapshotCallback({
      docs: [
        {
          id: "user-2",
          data: () => ({
            role: "client",
            updatedAt: { toMillis: () => staleMillis },
          }),
        },
      ],
    });

    expect(onUpdate).toHaveBeenCalledWith(false);
  });

  it("reports isTyping=false when the typing collection is empty", () => {
    let snapshotCallback: (snap: any) => void = () => {};
    mockOnSnapshot.mockImplementation((_ref: any, cb: any) => {
      snapshotCallback = cb;
      return () => {};
    });

    const onUpdate = jest.fn();
    subscribeToTyping("conv-1", "user-1", onUpdate);

    snapshotCallback({ docs: [] });

    expect(onUpdate).toHaveBeenCalledWith(false);
  });

  it("handles docs missing updatedAt gracefully", () => {
    let snapshotCallback: (snap: any) => void = () => {};
    mockOnSnapshot.mockImplementation((_ref: any, cb: any) => {
      snapshotCallback = cb;
      return () => {};
    });

    const onUpdate = jest.fn();
    subscribeToTyping("conv-1", "user-1", onUpdate);

    snapshotCallback({
      docs: [
        {
          id: "user-2",
          data: () => ({ role: "client", updatedAt: null }),
        },
      ],
    });

    expect(onUpdate).toHaveBeenCalledWith(false);
  });
});
