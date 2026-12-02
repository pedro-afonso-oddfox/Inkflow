/**
 * ARTIST PORTFOLIO MANAGEMENT SCREEN — with real upload
 *
 * 📚 LESSON: The upload flow has three distinct states to handle:
 * 1. Idle — show the grid + "Upload" button
 * 2. Uploading — show progress bar, disable navigation
 * 3. Error — show what went wrong, let user retry
 *
 * We keep these states in a local `uploadState` object rather than
 * three separate useState calls — grouping related state together
 * makes it easier to reason about transitions.
 */

import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Dimensions,
  Alert,
  Modal,
  ScrollView,
  TextInput,
  ActivityIndicator,
} from "react-native";
import { Image } from "expo-image";
import { SafeAreaView } from "react-native-safe-area-context";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button, Badge, EmptyState, ProgressBar } from "@components/ui";
import { useAuthStore, selectArtistProfile } from "@stores/authStore";
import { useQueryClient } from "@tanstack/react-query";
import { createPortfolioPost } from "@services/firebase/firestore";
import { useArtistPortfolio } from "@hooks/usePortfolio";
import { queryKeys } from "@config/queryClient";
import { useMediaUpload } from "@hooks/useMediaUpload";
import { zoneForPlacement } from "@utils/bodyZones";
import { useGamification } from "@hooks/useGamification";
import { STORAGE_PATHS } from "@utils/constants";
import { useTranslation } from "react-i18next";
import { TattooStyle, PortfolioPost } from "@/types/models";
import { nanoid } from "@/utils/nanoid";
import { PortfolioPostModal } from "@components/portfolio/PortfolioPostModal";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const THUMB = (SCREEN_WIDTH - 4) / 3;

const ALL_STYLES = Object.values(TattooStyle);

// Validation messages are i18n keys, translated at display.
const uploadSchema = z.object({
  caption: z.string().min(1, "artistPortfolio.captionRequired"),
  bodyPart: z.string().optional(),
});
type UploadForm = z.infer<typeof uploadSchema>;

interface UploadState {
  phase: "idle" | "picked" | "uploading" | "done" | "error";
  localUri?: string;
  localType?: "image" | "video";
  progress: number;
  errorMessage?: string;
}

export default function PortfolioScreen() {
  const { t } = useTranslation();
  const artist = useAuthStore(selectArtistProfile);
  const queryClient = useQueryClient();
  const { pickMedia, uploadToStorage, uploadThumbnail } = useMediaUpload({
    onProgress: (p) => setUploadState((s) => ({ ...s, progress: p })),
  });
  const { recordPortfolioPost } = useGamification();

  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadState, setUploadState] = useState<UploadState>({ phase: "idle", progress: 0 });
  const [selectedPost, setSelectedPost] = useState<PortfolioPost | null>(null);
  const openPost = useCallback((post: PortfolioPost) => setSelectedPost(post), []);
  const closePost = useCallback(() => setSelectedPost(null), []);
  const [selectedStyles, setSelectedStyles] = useState<TattooStyle[]>([]);
  const [isPublic, setIsPublic] = useState(true);

  const {
    data: portfolioPages,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useArtistPortfolio(artist?.id);
  const posts = portfolioPages?.pages.flatMap((p) => p.data);

  const { control, handleSubmit, reset, formState: { errors } } = useForm<UploadForm>({
    resolver: zodResolver(uploadSchema),
    defaultValues: { caption: "", bodyPart: "" },
  });

  const handlePickMedia = async () => {
    const asset = await pickMedia("all", false);
    if (!asset) return;
    setUploadState({
      phase: "picked",
      localUri: asset.uri,
      localType: (asset.type as "image" | "video") ?? "image",
      progress: 0,
    });
    setShowUploadModal(true);
  };

  const handleUpload = async (formData: UploadForm) => {
    if (!artist || !uploadState.localUri) return;

    const postId = nanoid();
    const ext = uploadState.localType === "video" ? "mp4" : "jpg";
    const storagePath = STORAGE_PATHS.portfolio(artist.id, `${postId}.${ext}`);
    const mimeType = uploadState.localType === "video" ? "video/mp4" : "image/jpeg";

    setUploadState((s) => ({ ...s, phase: "uploading" }));

    try {
      const downloadUrl = await uploadToStorage(uploadState.localUri, storagePath, mimeType);
      // Small thumbnail for grids (images only). If it fails, the grid simply
      // falls back to the full image.
      const thumbnailUrl =
        uploadState.localType === "video"
          ? downloadUrl
          : await uploadThumbnail(
              uploadState.localUri,
              STORAGE_PATHS.portfolio(artist.id, `${postId}_thumb.jpg`)
            ).catch(() => downloadUrl);

      // Save the post to Firestore
      await createPortfolioPost({
        artistId: artist.id,
        mediaUrl: downloadUrl,
        thumbnailUrl,
        mediaType: uploadState.localType ?? "image",
        caption: formData.caption,
        styles: selectedStyles,
        bodyPart: formData.bodyPart || null,
        bodyZone: zoneForPlacement(formData.bodyPart),
        sessionDurationHours: null,
        isPublic,
      });

      // Refresh the portfolio grid + award XP for posting
      queryClient.invalidateQueries({ queryKey: queryKeys.artistPortfolio(artist.id) });
      recordPortfolioPost();

      setUploadState({ phase: "done", progress: 1 });
      setTimeout(() => {
        setShowUploadModal(false);
        resetUploadForm();
      }, 800);
    } catch (err: any) {
      setUploadState((s) => ({
        ...s,
        phase: "error",
        errorMessage: err.message ?? t("artistPortfolio.uploadFailed"),
      }));
    }
  };

  const resetUploadForm = () => {
    setUploadState({ phase: "idle", progress: 0 });
    setSelectedStyles([]);
    setIsPublic(true);
    reset();
  };

  const toggleStyle = (style: TattooStyle) => {
    setSelectedStyles((prev) =>
      prev.includes(style) ? prev.filter((s) => s !== style) : [...prev, style]
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }} edges={["bottom"]}>
      {/* Header */}
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16 }}>
        <View>
          <Text accessibilityRole="header" style={{ color: "#EDE6DA", fontSize: 22, fontWeight: "800" }}>{t("artistPortfolio.title")}</Text>
          <Text style={{ color: "#A39C90", fontSize: 13 }}>{t("artistPortfolio.postCount", { count: posts?.length ?? 0 })}</Text>
        </View>
        <Button variant="primary" size="sm" onPress={handlePickMedia}>
          {t("artistPortfolio.uploadButton")}
        </Button>
      </View>

      {/* Grid */}
      {posts?.length === 0 ? (
        <EmptyState
          emoji="🎨"
          title={t("artistPortfolio.emptyTitle")}
          subtitle={t("artistPortfolio.emptySubtitle")}
          actionLabel={t("artistPortfolio.uploadWork")}
          onAction={handlePickMedia}
        />
      ) : (
        <FlatList
          data={posts}
          keyExtractor={(item) => item.id}
          numColumns={3}
          contentContainerStyle={{ paddingBottom: 20 }}
          onEndReached={() => { if (hasNextPage && !isFetchingNextPage) fetchNextPage(); }}
          onEndReachedThreshold={0.4}
          ListFooterComponent={isFetchingNextPage ? <ActivityIndicator color="#E8553F" style={{ marginVertical: 12 }} /> : null}
          renderItem={({ item: post }) => (
            <TouchableOpacity accessibilityRole="imagebutton" accessibilityLabel={post.caption || t("a11y.portfolioImage")} testID="portfolio-grid-item" style={{ width: THUMB, height: THUMB, padding: 1 }} onPress={() => openPost(post)}>
              <Image
                source={{ uri: post.thumbnailUrl }}
                style={{ width: "100%", height: "100%", backgroundColor: "#26231F" }}
                contentFit="cover"
              />
              {post.mediaType === "video" && (
                <View style={{ position: "absolute", top: 6, right: 6, backgroundColor: "rgba(0,0,0,0.6)", borderRadius: 4, padding: 3 }}>
                  <Text style={{ color: "#EDE6DA", fontSize: 11 }}>▶</Text>
                </View>
              )}
              {!post.isPublic && (
                <View style={{ position: "absolute", bottom: 6, left: 6 }}>
                  <Badge label={t("artistPortfolio.draft")} variant="neutral" size="sm" />
                </View>
              )}
              {post.likeCount > 0 && (
                <View style={{ position: "absolute", bottom: 6, right: 6, flexDirection: "row", alignItems: "center", backgroundColor: "rgba(0,0,0,0.6)", borderRadius: 4, paddingHorizontal: 5, paddingVertical: 2 }}>
                  <Text style={{ color: "#EDE6DA", fontSize: 10 }}>❤️ {post.likeCount}</Text>
                </View>
              )}
            </TouchableOpacity>
          )}
        />
      )}

      {/* Upload Modal */}
      <Modal
        visible={showUploadModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => {
          if (uploadState.phase !== "uploading") {
            setShowUploadModal(false);
            resetUploadForm();
          }
        }}
      >
        <View style={{ flex: 1, backgroundColor: "#121110" }}>
          {/* Modal header */}
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16, borderBottomWidth: 1, borderBottomColor: "#1C1A18" }}>
            <TouchableOpacity accessibilityRole="button"
              onPress={() => {
                if (uploadState.phase !== "uploading") {
                  setShowUploadModal(false);
                  resetUploadForm();
                }
              }}
            >
              <Text style={{ color: "#F07A66", fontSize: 16 }}>{t("common.cancel")}</Text>
            </TouchableOpacity>
            <Text style={{ color: "#EDE6DA", fontSize: 16, fontWeight: "700" }}>{t("artistPortfolio.newPost")}</Text>
            <View style={{ width: 60 }} />
          </View>

          <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
            {/* Preview */}
            {uploadState.localUri && (
              <View style={{ height: 240, backgroundColor: "#1C1A18", borderRadius: 16, overflow: "hidden", marginBottom: 20 }}>
                <Image
                  source={{ uri: uploadState.localUri }}
                  style={{ width: "100%", height: "100%" }}
                  contentFit="cover"
                />
                {uploadState.localType === "video" && (
                  <View style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center" }}>
                    <Text style={{ fontSize: 50 }}>▶️</Text>
                  </View>
                )}
              </View>
            )}

            {/* Upload progress */}
            {uploadState.phase === "uploading" && (
              <View style={{ marginBottom: 20 }}>
                <ProgressBar
                  progress={uploadState.progress}
                  label={t("artistPortfolio.uploading")}
                  color="#E8553F"
                />
              </View>
            )}

            {uploadState.phase === "done" && (
              <View style={{ alignItems: "center", marginBottom: 20 }}>
                <Text style={{ fontSize: 40 }}>✅</Text>
                <Text style={{ color: "#10b981", fontSize: 16, fontWeight: "700", marginTop: 8 }}>{t("artistPortfolio.posted")}</Text>
              </View>
            )}

            {uploadState.phase === "error" && (
              <View style={{ backgroundColor: "#450a0a", borderRadius: 12, padding: 14, marginBottom: 20 }}>
                <Text style={{ color: "#ef4444", fontSize: 14 }}>
                  {uploadState.errorMessage}
                </Text>
                <TouchableOpacity accessibilityRole="button" onPress={() => setUploadState((s) => ({ ...s, phase: "picked" }))} style={{ marginTop: 8 }}>
                  <Text style={{ color: "#f87171", fontSize: 13 }}>{t("artistPortfolio.tapToRetry")}</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Caption */}
            <Controller
              control={control}
              name="caption"
              render={({ field: { onChange, onBlur, value } }) => (
                <View style={{ marginBottom: 16 }}>
                  <Text style={{ color: "#A39C90", fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 }}>
                    {t("artistPortfolio.caption")}
                  </Text>
                  <View style={{ backgroundColor: "#1C1A18", borderRadius: 12, borderWidth: 1, borderColor: errors.caption ? "#ef4444" : "#34302B", padding: 12 }}>
                    <TextInput accessibilityLabel={t("artistPortfolio.captionPlaceholder")}
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      placeholder={t("artistPortfolio.captionPlaceholder")}
                      placeholderTextColor="#8A8378"
                      multiline
                      numberOfLines={3}
                      style={{ color: "#EDE6DA", fontSize: 15, minHeight: 70, textAlignVertical: "top" }}
                    />
                  </View>
                  {errors.caption && <Text style={{ color: "#ef4444", fontSize: 12, marginTop: 4 }}>{t(errors.caption.message ?? "")}</Text>}
                </View>
              )}
            />

            {/* Body part */}
            <Controller
              control={control}
              name="bodyPart"
              render={({ field: { onChange, onBlur, value } }) => (
                <View style={{ marginBottom: 20 }}>
                  <Text style={{ color: "#A39C90", fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 }}>
                    {t("artistPortfolio.bodyPlacement")}
                  </Text>
                  <View style={{ backgroundColor: "#1C1A18", borderRadius: 12, borderWidth: 1, borderColor: "#34302B", padding: 12 }}>
                    <TextInput accessibilityLabel={t("artistPortfolio.bodyPlacementPlaceholder")}
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      placeholder={t("artistPortfolio.bodyPlacementPlaceholder")}
                      placeholderTextColor="#8A8378"
                      style={{ color: "#EDE6DA", fontSize: 15 }}
                    />
                  </View>
                </View>
              )}
            />

            {/* Style tags */}
            <Text style={{ color: "#A39C90", fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 10 }}>
              {t("artistPortfolio.styles")}
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 20 }}>
              {ALL_STYLES.map((style) => {
                const selected = selectedStyles.includes(style);
                return (
                  <TouchableOpacity accessibilityRole="button"
                    key={style}
                    onPress={() => toggleStyle(style)}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 7,
                      borderRadius: 20,
                      borderWidth: 1.5,
                      borderColor: selected ? "#E8553F" : "#34302B",
                      backgroundColor: selected ? "#3A1D17" : "transparent",
                    }}
                  >
                    <Text style={{ color: selected ? "#F2A595" : "#A39C90", fontSize: 13, fontWeight: "600" }}>
                      {t(`styleNames.${style}`)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Visibility toggle */}
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 32 }}>
              <View>
                <Text style={{ color: "#EDE6DA", fontSize: 15 }}>{t("artistPortfolio.publicPost")}</Text>
                <Text style={{ color: "#8A8378", fontSize: 12 }}>{t("artistPortfolio.publicPostSubtitle")}</Text>
              </View>
              <TouchableOpacity accessibilityRole="switch"
                accessibilityLabel={t("a11y.visibleToPublic")}
                accessibilityState={{ checked: isPublic }}
                onPress={() => setIsPublic((v) => !v)}
                style={{
                  width: 48,
                  height: 26,
                  borderRadius: 13,
                  backgroundColor: isPublic ? "#C8402B" : "#34302B",
                  justifyContent: "center",
                  paddingHorizontal: 2,
                }}
              >
                <View style={{
                  width: 22,
                  height: 22,
                  borderRadius: 11,
                  backgroundColor: "#EDE6DA",
                  alignSelf: isPublic ? "flex-end" : "flex-start",
                }} />
              </TouchableOpacity>
            </View>

            <Button
              variant="primary"
              size="lg"
              fullWidth
              isLoading={uploadState.phase === "uploading"}
              onPress={handleSubmit(handleUpload)}
            >
              {uploadState.phase === "uploading" ? t("artistPortfolio.uploading") : t("artistPortfolio.post")}
            </Button>
          </ScrollView>
        </View>
      </Modal>

      {/* Post viewer modal */}
      <PortfolioPostModal
        post={selectedPost}
        artistId={artist?.id}
        visible={!!selectedPost}
        onClose={closePost}
      />
    </SafeAreaView>
  );
}
