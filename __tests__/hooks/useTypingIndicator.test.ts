/**
 * useTypingIndicator HOOK TESTS
 *
 * Tests typing presence writes and subscription to the other party.
 * Uses debounceMs=0 (injectable param) to avoid fake-timer / RNTL conflicts.
 */

import { renderHook, act, waitFor } from "@testing-library/react-native";

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockSetTyping = jest.fn();
let capturedTypingCallback: ((isTyping: boolean) => void) | null = null;
const mockSubscribeToTyping = jest.fn(
  (_convId: string, _userId: string, cb: (isTyping: boolean) => void) => {
    capturedTypingCallback = cb;
    return jest.fn() as () => void; // unsubscribe noop
  }
);

jest.mock("../../src/services/firebase/firestore", () => ({
  setTyping: (a: any, b: any, c: any, d: any) => mockSetTyping(a, b, c, d),
  subscribeToTyping: (a: any, b: any, c: any) => mockSubscribeToTyping(a, b, c),
  subscribeToConversations: jest.fn(() => jest.fn()),
  subscribeToMessages: jest.fn(() => jest.fn()),
  sendMessage: jest.fn(),
  resetUnreadCount: jest.fn(),
  getConversation: jest.fn(),
}));

jest.mock("@tanstack/react-query", () => ({
  useMutation: jest.fn(() => ({ mutate: jest.fn(), isPending: false })),
  useQuery: jest.fn(() => ({ data: undefined })),
}));

import { useTypingIndicator } from "../../src/hooks/useMessages";

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Renders the hook with debounceMs=0 so auto-clear fires synchronously. */
function renderTypingHook(
  convId = "conv-1",
  userId = "user-1",
  role: "artist" | "client" = "artist"
) {
  return renderHook(() => useTypingIndicator(convId, userId, role, 0));
}

// ─── Setup ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  capturedTypingCallback = null;
  mockSetTyping.mockResolvedValue(undefined);
});

// ─── otherIsTyping subscription ───────────────────────────────────────────────

describe("useTypingIndicator — otherIsTyping", () => {
  it("starts as false", () => {
    const { result } = renderTypingHook();
    expect(result.current.otherIsTyping).toBe(false);
  });

  it("subscribes to the typing collection for the given conversation + user", () => {
    renderTypingHook("conv-99", "user-42");
    expect(mockSubscribeToTyping).toHaveBeenCalledWith(
      "conv-99",
      "user-42",
      expect.any(Function)
    );
  });

  it("becomes true when the subscription fires true", async () => {
    const { result } = renderTypingHook();
    act(() => { capturedTypingCallback!(true); });
    await waitFor(() => expect(result.current.otherIsTyping).toBe(true));
  });

  it("returns to false when the subscription fires false", async () => {
    const { result } = renderTypingHook();
    act(() => { capturedTypingCallback!(true); });
    act(() => { capturedTypingCallback!(false); });
    await waitFor(() => expect(result.current.otherIsTyping).toBe(false));
  });

  it("does not subscribe when conversationId is undefined", () => {
    renderHook(() => useTypingIndicator(undefined, "user-1", "artist", 0));
    expect(mockSubscribeToTyping).not.toHaveBeenCalled();
  });

  it("does not subscribe when userId is undefined", () => {
    renderHook(() => useTypingIndicator("conv-1", undefined, "artist", 0));
    expect(mockSubscribeToTyping).not.toHaveBeenCalled();
  });

  it("calls the unsubscribe function returned by subscribeToTyping on unmount", () => {
    const mockUnsub = jest.fn();
    mockSubscribeToTyping.mockReturnValueOnce(mockUnsub);

    const { unmount } = renderTypingHook();
    unmount();

    expect(mockUnsub).toHaveBeenCalled();
  });
});

// ─── startTyping ──────────────────────────────────────────────────────────────

describe("useTypingIndicator — startTyping", () => {
  it("calls setTyping(true) on the first keystroke", async () => {
    const { result } = renderTypingHook();
    act(() => { result.current.startTyping(); });
    await waitFor(() =>
      expect(mockSetTyping).toHaveBeenCalledWith("conv-1", "user-1", "artist", true)
    );
  });

  it("does NOT call setTyping a second time on repeated keystrokes", async () => {
    const { result } = renderTypingHook();
    act(() => {
      result.current.startTyping();
      result.current.startTyping();
      result.current.startTyping();
    });
    // Let any promises settle
    await waitFor(() => expect(mockSetTyping.mock.calls.length).toBeGreaterThan(0));
    // The only setTyping(true) call should be the first one; subsequent keystrokes
    // only reset the debounce timer, not write again
    const trueCalls = mockSetTyping.mock.calls.filter((c) => c[3] === true);
    expect(trueCalls).toHaveLength(1);
  });

  it("auto-clears (calls setTyping false) after the debounce fires (debounceMs=0)", async () => {
    const { result } = renderTypingHook();
    act(() => { result.current.startTyping(); });
    // With debounceMs=0 the timer fires immediately in the next macrotask
    await waitFor(() =>
      expect(mockSetTyping).toHaveBeenCalledWith("conv-1", "user-1", "artist", false)
    );
  });
});

// ─── stopTyping ───────────────────────────────────────────────────────────────

describe("useTypingIndicator — stopTyping", () => {
  it("calls setTyping(false) immediately when called while typing", async () => {
    const { result } = renderTypingHook("conv-1", "user-1", "client");
    act(() => { result.current.startTyping(); });
    act(() => { result.current.stopTyping(); });
    await waitFor(() =>
      expect(mockSetTyping).toHaveBeenCalledWith("conv-1", "user-1", "client", false)
    );
  });

  it("is a no-op (no Firestore write) when called without having started typing", async () => {
    const { result } = renderTypingHook();
    act(() => { result.current.stopTyping(); });
    // Give time for any async work to settle
    await new Promise((r) => setTimeout(r, 10));
    expect(mockSetTyping).not.toHaveBeenCalled();
  });
});

// ─── unmount cleanup ──────────────────────────────────────────────────────────

describe("useTypingIndicator — unmount cleanup", () => {
  it("clears typing presence on unmount when still in typing state", async () => {
    // Use debounceMs=60000 so the auto-clear doesn't fire before unmount
    const { result, unmount } = renderHook(() =>
      useTypingIndicator("conv-1", "user-1", "artist", 60_000)
    );

    act(() => { result.current.startTyping(); });
    await waitFor(() =>
      expect(mockSetTyping).toHaveBeenCalledWith("conv-1", "user-1", "artist", true)
    );

    unmount();

    await waitFor(() =>
      expect(mockSetTyping).toHaveBeenCalledWith("conv-1", "user-1", "artist", false)
    );
  });

  it("does NOT call setTyping on unmount when typing was never started", () => {
    const { unmount } = renderTypingHook();
    unmount();
    expect(mockSetTyping).not.toHaveBeenCalledWith(
      expect.anything(), expect.anything(), expect.anything(), false
    );
  });
});
