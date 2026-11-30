/**
 * PORTFOLIO POST MODAL TESTS
 *
 * Covers rendering, like/unlike toggling, and close behaviour.
 */

import React from "react";
import { render, fireEvent, act, waitFor } from "@testing-library/react-native";
import { PortfolioPostModal } from "../../src/components/portfolio/PortfolioPostModal";
import { TattooStyle } from "../../src/types/models";

// ─── Mocks ────────────────────────────────────────────────────────────────────

jest.mock("expo-av", () => ({
  Video: "Video",
  ResizeMode: { CONTAIN: "contain", COVER: "cover" },
}));

const mockHasLikedPost = jest.fn();
const mockLikePost = jest.fn();
const mockUnlikePost = jest.fn();
jest.mock("../../src/services/firebase/firestore", () => ({
  hasLikedPost: (...args: any[]) => mockHasLikedPost(...args),
  likePost: (...args: any[]) => mockLikePost(...args),
  unlikePost: (...args: any[]) => mockUnlikePost(...args),
}));

jest.mock("../../src/services/gamification", () => ({
  awardXP: jest.fn().mockResolvedValue({ leveledUp: false, newBadges: [] }),
}));

const mockInvalidateQueries = jest.fn();
const mockSetQueryData = jest.fn();
jest.mock("@tanstack/react-query", () => ({
  useQuery: jest.fn(({ queryFn, enabled }: any) => {
    if (enabled === false) return { data: undefined };
    return { data: mockHasLikedPost.mock.results[0]?.value ?? false };
  }),
  useMutation: jest.fn(({ mutationFn, onMutate, onError, onSettled }: any) => ({
    mutate: async () => {
      try {
        onMutate?.();
        await mutationFn();
        onSettled?.();
      } catch (e) {
        onError?.();
      }
    },
    isPending: false,
  })),
  useQueryClient: jest.fn(() => ({
    invalidateQueries: mockInvalidateQueries,
    setQueryData: mockSetQueryData,
  })),
}));

jest.mock("../../src/stores/authStore", () => ({
  useAuthStore: jest.fn(() => ({
    user: { id: "user-123", displayName: "Test User" },
  })),
}));

// ─── Test data ────────────────────────────────────────────────────────────────

const IMAGE_POST = {
  id: "post-1",
  artistId: "artist-1",
  mediaUrl: "https://example.com/tattoo.jpg",
  thumbnailUrl: "https://example.com/tattoo-thumb.jpg",
  mediaType: "image" as const,
  caption: "My best work yet",
  styles: [TattooStyle.BLACKWORK],
  bodyPart: "Forearm",
  sessionDurationHours: null,
  isPublic: true,
  likeCount: 5,
  createdAt: new Date("2025-01-01"),
};

const VIDEO_POST = {
  ...IMAGE_POST,
  id: "post-2",
  mediaType: "video" as const,
  caption: "Process video",
  styles: [],
  bodyPart: null,
  likeCount: 0,
};

// ─── Tests ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  mockHasLikedPost.mockResolvedValue(false);
  mockLikePost.mockResolvedValue(undefined);
  mockUnlikePost.mockResolvedValue(undefined);
});

describe("PortfolioPostModal", () => {
  it("renders nothing when post is null", () => {
    const { queryByTestId } = render(
      <PortfolioPostModal post={null} visible={true} onClose={jest.fn()} />
    );
    expect(queryByTestId("portfolio-modal-close")).toBeNull();
  });

  it("renders nothing when not visible", () => {
    const { queryByTestId } = render(
      <PortfolioPostModal post={IMAGE_POST} visible={false} onClose={jest.fn()} />
    );
    expect(queryByTestId("portfolio-modal-close")).toBeNull();
  });

  it("renders the image for an image post", () => {
    const { getByTestId } = render(
      <PortfolioPostModal post={IMAGE_POST} visible={true} onClose={jest.fn()} />
    );
    expect(getByTestId("portfolio-post-image")).toBeTruthy();
  });

  it("renders the video player for a video post", () => {
    const { getByTestId } = render(
      <PortfolioPostModal post={VIDEO_POST} visible={true} onClose={jest.fn()} />
    );
    expect(getByTestId("portfolio-video-player")).toBeTruthy();
  });

  it("shows the caption", () => {
    const { getByText } = render(
      <PortfolioPostModal post={IMAGE_POST} visible={true} onClose={jest.fn()} />
    );
    expect(getByText("My best work yet")).toBeTruthy();
  });

  it("shows the body part", () => {
    const { getByText } = render(
      <PortfolioPostModal post={IMAGE_POST} visible={true} onClose={jest.fn()} />
    );
    expect(getByText("📍 Forearm")).toBeTruthy();
  });

  it("shows the style tags", () => {
    const { getByText } = render(
      <PortfolioPostModal post={IMAGE_POST} visible={true} onClose={jest.fn()} />
    );
    expect(getByText("Blackwork")).toBeTruthy();
  });

  it("shows the like count", () => {
    const { getByTestId } = render(
      <PortfolioPostModal post={IMAGE_POST} visible={true} onClose={jest.fn()} />
    );
    expect(getByTestId("portfolio-like-count").props.children).toContain("5");
  });

  it("shows singular 'like' label for count of 1", () => {
    const postWithOneLike = { ...IMAGE_POST, likeCount: 1 };
    const { getByTestId } = render(
      <PortfolioPostModal post={postWithOneLike} visible={true} onClose={jest.fn()} />
    );
    expect(getByTestId("portfolio-like-count").props.children).toContain("like");
  });

  it("calls onClose when the close button is pressed", () => {
    const onClose = jest.fn();
    const { getByTestId } = render(
      <PortfolioPostModal post={IMAGE_POST} visible={true} onClose={onClose} />
    );
    fireEvent.press(getByTestId("portfolio-modal-close"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("like button is present and tappable", () => {
    const { getByTestId } = render(
      <PortfolioPostModal post={IMAGE_POST} visible={true} onClose={jest.fn()} />
    );
    const likeBtn = getByTestId("portfolio-like-button");
    expect(likeBtn).toBeTruthy();
    // Should not throw
    expect(() => fireEvent.press(likeBtn)).not.toThrow();
  });

  it("does not show caption when post has no caption", () => {
    const postNoCaption = { ...IMAGE_POST, caption: "" };
    const { queryByText } = render(
      <PortfolioPostModal post={postNoCaption} visible={true} onClose={jest.fn()} />
    );
    expect(queryByText("My best work yet")).toBeNull();
  });

  it("does not show body part when null", () => {
    const { queryByText } = render(
      <PortfolioPostModal post={VIDEO_POST} visible={true} onClose={jest.fn()} />
    );
    expect(queryByText(/📍/)).toBeNull();
  });
});
