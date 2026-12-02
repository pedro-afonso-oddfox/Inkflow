/**
 * PORTFOLIO POST MODAL
 *
 * Full-screen modal that opens when a user taps a portfolio thumbnail.
 * Shows the full image or plays a video (via expo-av), displays caption +
 * style tags, and lets any signed-in user like / unlike the post.
 *
 * 📚 LESSON: expo-av Video is a drop-in for Image when media is a video.
 * We keep the ref to the Video so we can pause it when the modal closes.
 */

import React, { useRef, useCallback } from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  StyleSheet,
} from "react-native";
import { Image } from "expo-image";

// expo-av requires a native rebuild when first added.
// Load it lazily so the modal still works (image-only) in an older build.
let Video: any = null;
let ResizeMode: any = { CONTAIN: "contain" };
try {
  const av = require("expo-av");
  Video = av.Video;
  ResizeMode = av.ResizeMode;
} catch {
  // Native module not yet compiled — video posts will show a static thumbnail.
}
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { hasLikedPost, likePost, unlikePost } from "@services/firebase/firestore";
import { awardXP } from "@services/gamification";
import { useAuthStore } from "@stores/authStore";
import { useTranslation } from "react-i18next";
import { PortfolioPost } from "@/types/models";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

interface Props {
  post: PortfolioPost | null;
  /** Passed so XP can be awarded to the artist on the 10th like. */
  artistId?: string;
  visible: boolean;
  onClose: () => void;
}

export function PortfolioPostModal({ post, artistId, visible, onClose }: Props) {
  const { t } = useTranslation();
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const videoRef = useRef<any>(null);

  // ── Like state ───────────────────────────────────────────────────────────
  const likeKey = ["postLike", post?.id, user?.id];

  const { data: isLiked = false } = useQuery({
    queryKey: likeKey,
    queryFn: () => hasLikedPost(post!.id, user!.id),
    enabled: !!post && !!user,
  });

  // Track the displayed like count optimistically
  const [localLikeCount, setLocalLikeCount] = React.useState<number | null>(null);
  const displayedLikeCount = localLikeCount ?? post?.likeCount ?? 0;

  const { mutate: toggleLike, isPending } = useMutation({
    mutationFn: async () => {
      if (!post || !user) return;
      if (isLiked) {
        await unlikePost(post.id, user.id);
      } else {
        await likePost(post.id, user.id);
        const newCount = displayedLikeCount + 1;
        if (newCount === 10 && artistId) {
          await awardXP(artistId, "TEN_PORTFOLIO_LIKES");
        }
      }
    },
    onMutate: () => {
      setLocalLikeCount(displayedLikeCount + (isLiked ? -1 : 1));
      queryClient.setQueryData(likeKey, !isLiked);
    },
    onError: () => {
      setLocalLikeCount(null);
      queryClient.setQueryData(likeKey, isLiked);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: likeKey });
      if (post && artistId) {
        queryClient.invalidateQueries({ queryKey: ["artistPortfolio", artistId] });
      }
    },
  });

  const handleClose = useCallback(() => {
    videoRef.current?.pauseAsync();
    setLocalLikeCount(null);
    onClose();
  }, [onClose]);

  if (!post) return null;

  return (
    <Modal
      visible={visible}
      animationType="fade"
      presentationStyle="overFullScreen"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <View style={styles.backdrop}>
        {/* Close button */}
        <TouchableOpacity accessibilityRole="button"
          accessibilityLabel={t("common.close")}
          hitSlop={12}
          testID="portfolio-modal-close"
          onPress={handleClose}
          style={styles.closeBtn}
        >
          <Text style={styles.closeBtnText}>✕</Text>
        </TouchableOpacity>

        {/* Media */}
        <View style={styles.mediaContainer}>
          {post.mediaType === "video" && Video ? (
            <Video
              ref={videoRef}
              testID="portfolio-video-player"
              source={{ uri: post.mediaUrl }}
              style={styles.media}
              resizeMode={ResizeMode.CONTAIN}
              useNativeControls
              isLooping
              shouldPlay
            />
          ) : (
            // Image post — or video post before a native rebuild (falls back to thumbnail)
            <View style={{ flex: 1 }}>
              <Image
                accessible
                accessibilityRole="image"
                accessibilityLabel={post.caption || t("a11y.portfolioImage")}
                testID="portfolio-post-image"
                source={{ uri: post.mediaUrl }}
                style={styles.media}
                contentFit="contain"
              />
              {post.mediaType === "video" && (
                <View style={styles.videoFallbackOverlay}>
                  <Text style={styles.videoFallbackIcon}>▶️</Text>
                  <Text style={styles.videoFallbackLabel}>{t("artistPortfolio.modal.rebuildForVideo")}</Text>
                </View>
              )}
            </View>
          )}
        </View>

        {/* Info panel */}
        <View style={styles.infoPanel}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 16 }}
          >
            {/* Like button + count */}
            <View style={styles.likeRow}>
              <TouchableOpacity accessibilityRole="button"
                testID="portfolio-like-button"
                onPress={() => toggleLike()}
                disabled={isPending || !user}
                style={styles.likeBtn}
              >
                <Text style={styles.likeHeart}>{isLiked ? "❤️" : "🤍"}</Text>
              </TouchableOpacity>
              <Text testID="portfolio-like-count" style={styles.likeCount}>
                {t("artistPortfolio.modal.likes", { count: displayedLikeCount })}
              </Text>
            </View>

            {/* Caption */}
            {!!post.caption && (
              <Text style={styles.caption}>{post.caption}</Text>
            )}

            {/* Style tags */}
            {post.styles.length > 0 && (
              <View style={styles.tagRow}>
                {post.styles.map((s) => (
                  <View key={s} style={styles.tag}>
                    <Text style={styles.tagText}>
                      {t(`styleNames.${s}`, { defaultValue: s })}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {/* Body part */}
            {!!post.bodyPart && (
              <Text style={styles.bodyPart}>📍 {post.bodyPart}</Text>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "#000",
  },
  closeBtn: {
    position: "absolute",
    top: 52,
    right: 16,
    zIndex: 10,
    backgroundColor: "rgba(0,0,0,0.6)",
    borderRadius: 20,
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  closeBtnText: {
    color: "#EDE6DA",
    fontSize: 16,
    lineHeight: 18,
  },
  mediaContainer: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT * 0.65,
    backgroundColor: "#121110",
  },
  media: {
    width: "100%",
    height: "100%",
  },
  infoPanel: {
    flex: 1,
    backgroundColor: "#121110",
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  likeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
  },
  likeBtn: {
    padding: 4,
  },
  likeHeart: {
    fontSize: 26,
  },
  likeCount: {
    color: "#A39C90",
    fontSize: 15,
    fontWeight: "600",
  },
  caption: {
    color: "#EDE6DA",
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 10,
  },
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 10,
  },
  tag: {
    backgroundColor: "#3A1D17",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  tagText: {
    color: "#F2A595",
    fontSize: 12,
    fontWeight: "600",
  },
  bodyPart: {
    color: "#8A8378",
    fontSize: 13,
  },
  videoFallbackOverlay: {
    position: "absolute",
    inset: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.45)",
  } as any,
  videoFallbackIcon: {
    fontSize: 52,
    marginBottom: 8,
  },
  videoFallbackLabel: {
    color: "#A39C90",
    fontSize: 13,
  },
});
