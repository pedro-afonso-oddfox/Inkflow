/**
 * useMessages: chats load only the newest page of messages; older pages
 * come on request, and sketches are always fully loaded.
 */
import { renderHook, act } from "@testing-library/react-native";

let lastMessagesCb: ((m: any[], hasMore: boolean) => void) | null = null;
const mockSubscribeToMessages = jest.fn((_id: string, cb: any, _max: number) => {
  lastMessagesCb = cb;
  return jest.fn();
});
const mockSubscribeToSketchMessages = jest.fn((_id: string, _cb: any) => jest.fn());

jest.mock("../../src/services/firebase/firestore", () => ({
  MESSAGE_PAGE_SIZE: 50,
  subscribeToMessages: (a: any, b: any, c: any) => mockSubscribeToMessages(a, b, c),
  subscribeToSketchMessages: (a: any, b: any) => mockSubscribeToSketchMessages(a, b),
  subscribeToConversations: jest.fn(() => jest.fn()),
  subscribeToTyping: jest.fn(() => jest.fn()),
  setTyping: jest.fn(),
  sendMessage: jest.fn(),
  resetUnreadCount: jest.fn(),
  getConversation: jest.fn(),
}));

jest.mock("@tanstack/react-query", () => ({
  useMutation: jest.fn(() => ({ mutate: jest.fn(), isPending: false })),
  useQuery: jest.fn(() => ({ data: undefined })),
}));

import { useMessages } from "../../src/hooks/useMessages";

describe("useMessages", () => {
  beforeEach(() => {
    mockSubscribeToMessages.mockClear();
    mockSubscribeToSketchMessages.mockClear();
    lastMessagesCb = null;
  });

  it("subscribes to the newest page and to sketches", () => {
    renderHook(() => useMessages("c1"));
    expect(mockSubscribeToMessages).toHaveBeenCalledWith("c1", expect.any(Function), 50);
    expect(mockSubscribeToSketchMessages).toHaveBeenCalledWith("c1", expect.any(Function));
  });

  it("grows the window when there are older messages", () => {
    const { result } = renderHook(() => useMessages("c1"));
    act(() => lastMessagesCb!([{ id: "m1" }], true));
    expect(result.current.hasMore).toBe(true);
    expect(result.current.isLoading).toBe(false);

    act(() => result.current.loadEarlier());
    expect(mockSubscribeToMessages).toHaveBeenLastCalledWith("c1", expect.any(Function), 100);
  });

  it("does not grow the window when everything is loaded", () => {
    const { result } = renderHook(() => useMessages("c1"));
    act(() => lastMessagesCb!([{ id: "m1" }], false));
    const calls = mockSubscribeToMessages.mock.calls.length;
    act(() => result.current.loadEarlier());
    expect(mockSubscribeToMessages.mock.calls.length).toBe(calls);
  });
});
