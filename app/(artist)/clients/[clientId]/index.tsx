/**
 * CLIENT DETAIL SCREEN — Artist's private CRM record
 *
 * 📚 LESSON: This is the artist's private notes on a client.
 * The client CANNOT see this screen. Firestore security rules enforce this.
 *
 * New in Phase 3:
 * - Inline note editing (tap notes → TextInput appears → Save)
 * - Media archive with real images + type badges
 * - Add media button uploads before/after/reference photos directly to
 *   Firebase Storage and appends them to the client record's mediaArchive[]
 */

import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Linking,
  TextInput,
  Alert,
  ActivityIndicator,
} from "react-native";
import { Image } from "expo-image";
import { useLocalSearchParams, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar, Badge, Card, Button } from "@components/ui";
import { useAuthStore, selectArtistProfile } from "@stores/authStore";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getClientRecord,
  updateClientRecord,
  addMediaToClientRecord,
} from "@services/firebase/firestore";
import { useMediaUpload } from "@hooks/useMediaUpload";
import { queryKeys } from "@config/queryClient";
import { CHANNEL_LABELS, CHANNEL_COLORS, STORAGE_PATHS } from "@utils/constants";
import { ClientMediaItem } from "@/types/models";
import { nanoid } from "@/utils/nanoid";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import { dateLocale } from "@utils/dateLocale";
import { formatMoney } from "@utils/money";

const MEDIA_TYPES: Array<ClientMediaItem["type"]> = ["before", "after", "healed", "reference", "design"];

const MEDIA_TYPE_COLORS: Record<ClientMediaItem["type"], string> = {
  before: "#d97706",
  after: "#10b981",
  healed: "#06b6d4",
  reference: "#E8553F",
  design: "#ec4899",
};

export default function ClientDetailScreen() {
  const { clientId } = useLocalSearchParams<{ clientId: string }>();
  const artist = useAuthStore(selectArtistProfile);
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { pickMedia, uploadToStorage } = useMediaUpload();

  const [isEditingNotes, setIsEditingNotes] = useState(false);
  const [notesValue, setNotesValue] = useState("");
  const [isAddingMedia, setIsAddingMedia] = useState(false);
  const [selectedMediaType, setSelectedMediaType] = useState<ClientMediaItem["type"]>("after");

  const { data: record, isLoading } = useQuery({
    queryKey: queryKeys.clientRecord(artist?.id ?? "", clientId ?? ""),
    queryFn: () => getClientRecord(artist!.id, clientId!),
    enabled: !!artist?.id && !!clientId,
  });

  // Sync notes value when record loads
  React.useEffect(() => {
    if (record) setNotesValue(record.notes ?? "");
  }, [record?.id]);

  const saveNotesMutation = useMutation({
    mutationFn: () => updateClientRecord(record!.id, { notes: notesValue }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.clientRecord(artist!.id, clientId!) });
      setIsEditingNotes(false);
    },
  });

  const addMediaMutation = useMutation({
    mutationFn: (media: ClientMediaItem) => addMediaToClientRecord(record!.id, media),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.clientRecord(artist!.id, clientId!) });
      setIsAddingMedia(false);
    },
  });

  const handleAddMedia = async () => {
    if (!artist || !record) return;

    const asset = await pickMedia("images", false);
    if (!asset) return;

    setIsAddingMedia(true);
    try {
      const mediaId = nanoid();
      const url = await uploadToStorage(
        asset.uri,
        STORAGE_PATHS.clientMedia(artist.id, clientId!, `${mediaId}.jpg`),
        "image/jpeg"
      );

      const mediaItem: ClientMediaItem = {
        id: mediaId,
        url,
        thumbnailUrl: url,
        type: selectedMediaType,
        sessionId: null,
        uploadedAt: new Date(),
        uploadedBy: "artist",
        notes: "",
      };

      await addMediaMutation.mutateAsync(mediaItem);
    } catch {
      setIsAddingMedia(false);
      Alert.alert(t("artistClients.uploadFailedTitle"), t("artistClients.uploadFailedBody"));
    }
  };

  if (isLoading || !record) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: "#A39C90" }}>{t("artistClients.loadingRecord")}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }} edges={["bottom"]}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <TouchableOpacity accessibilityRole="button" onPress={() => router.back()} style={{ marginBottom: 20 }}>
          <Text style={{ color: "#F07A66", fontSize: 16 }}>← {t("common.back")}</Text>
        </TouchableOpacity>

        {/* Client header */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16, marginBottom: 24 }}>
          <Avatar uri={record.clientAvatarUrl} name={record.clientName} size="xl" />
          <View style={{ flex: 1 }}>
            <Text accessibilityRole="header" style={{ color: "#EDE6DA", fontSize: 22, fontWeight: "800", marginBottom: 4 }}>
              {record.clientName}
            </Text>
            <Text style={{ color: "#A39C90", fontSize: 14 }}>{record.clientEmail}</Text>
            {record.clientPhone && (
              <Text style={{ color: "#A39C90", fontSize: 14 }}>{record.clientPhone}</Text>
            )}
            <View style={{ flexDirection: "row", gap: 6, marginTop: 8 }}>
              {record.tags.map((tag) => (
                <Badge key={tag} label={tag} variant={tag === "vip" ? "warning" : "neutral"} size="sm" />
              ))}
            </View>
          </View>
        </View>

        {/* Stats */}
        <View style={{ flexDirection: "row", gap: 10, marginBottom: 24 }}>
          {[
            { label: t("artistClients.sessions"), value: record.totalSessions },
            { label: t("artistClients.totalSpend"), value: formatMoney(record.totalSpend ?? 0, artist?.currency) },
          ].map((stat) => (
            <Card key={stat.label} style={{ flex: 1, alignItems: "center" as any }}>
              <Text style={{ color: "#F07A66", fontSize: 20, fontWeight: "800" }}>
                {stat.value}
              </Text>
              <Text style={{ color: "#A39C90", fontSize: 12 }}>{stat.label}</Text>
            </Card>
          ))}
        </View>

        {/* Contact actions */}
        <Text style={{ color: "#A39C90", fontSize: 13, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 12 }}>
          {t("artistClients.contact")}
        </Text>
        <View style={{ flexDirection: "row", gap: 10, marginBottom: 24 }}>
          <Button
            variant="secondary"
            size="sm"
            style={{ flex: 1 }}
            onPress={() => Linking.openURL(`mailto:${record.clientEmail}`)}
          >
            📧 {t("artistClients.email")}
          </Button>
          {record.clientPhone && (
            <Button
              variant="secondary"
              size="sm"
              style={{ flex: 1 }}
              onPress={() => Linking.openURL(`https://wa.me/${record.clientPhone?.replace(/\D/g, "")}`)}
            >
              💬 WhatsApp
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            style={{ flex: 1 }}
            onPress={() => router.push("/(artist)/inbox/index")}
          >
            ✉️ {t("artistClients.inbox")}
          </Button>
        </View>

        {/* Private notes */}
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <Text style={{ color: "#A39C90", fontSize: 13, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5 }}>
            {t("artistClients.privateNotes")}
          </Text>
          {!isEditingNotes ? (
            <TouchableOpacity accessibilityRole="button" onPress={() => { setNotesValue(record.notes ?? ""); setIsEditingNotes(true); }}>
              <Text style={{ color: "#F07A66", fontSize: 13 }}>{t("common.edit")}</Text>
            </TouchableOpacity>
          ) : (
            <View style={{ flexDirection: "row", gap: 12 }}>
              <TouchableOpacity accessibilityRole="button" onPress={() => setIsEditingNotes(false)}>
                <Text style={{ color: "#8A8378", fontSize: 13 }}>{t("common.cancel")}</Text>
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" onPress={() => saveNotesMutation.mutate()} disabled={saveNotesMutation.isPending}>
                {saveNotesMutation.isPending
                  ? <ActivityIndicator size="small" color="#E8553F" />
                  : <Text style={{ color: "#F07A66", fontSize: 13, fontWeight: "700" }}>{t("common.save")}</Text>
                }
              </TouchableOpacity>
            </View>
          )}
        </View>

        <Card style={{ marginBottom: 24 }}>
          {isEditingNotes ? (
            <TextInput accessibilityLabel={t("artistClients.notesPlaceholder")}
              value={notesValue}
              onChangeText={setNotesValue}
              placeholder={t("artistClients.notesPlaceholder")}
              placeholderTextColor="#8A8378"
              multiline
              autoFocus
              style={{
                color: "#EDE6DA", fontSize: 14, lineHeight: 22,
                minHeight: 100, textAlignVertical: "top",
              }}
            />
          ) : (
            <Text style={{ color: record.notes ? "#EDE6DA" : "#8A8378", fontSize: 14, lineHeight: 22 }}>
              {record.notes || t("artistClients.notesEmpty")}
            </Text>
          )}
        </Card>

        {/* Health notes */}
        {record.healthNotes ? (
          <>
            <Text style={{ color: "#A39C90", fontSize: 13, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
              ⚕️ {t("artistClients.healthNotes")}
            </Text>
            <Card style={{ marginBottom: 24, borderColor: "#f59e0b33" }}>
              <Text style={{ color: "#f59e0b", fontSize: 14, lineHeight: 22 }}>
                {record.healthNotes}
              </Text>
            </Card>
          </>
        ) : null}

        {/* Media archive */}
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <Text style={{ color: "#A39C90", fontSize: 13, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5 }}>
            {t("artistClients.mediaArchive")}
          </Text>
        </View>

        {/* Media type selector */}
        <View style={{ flexDirection: "row", gap: 8, marginBottom: 12 }}>
          {MEDIA_TYPES.map((type) => (
            <TouchableOpacity accessibilityRole="button"
              key={type}
              onPress={() => setSelectedMediaType(type)}
              style={{
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: 20,
                borderWidth: 1.5,
                borderColor: selectedMediaType === type ? MEDIA_TYPE_COLORS[type] : "#34302B",
                backgroundColor: selectedMediaType === type ? `${MEDIA_TYPE_COLORS[type]}22` : "transparent",
              }}
            >
              <Text style={{
                color: selectedMediaType === type ? MEDIA_TYPE_COLORS[type] : "#8A8378",
                fontSize: 11, fontWeight: "700", textTransform: "capitalize",
              }}>
                {t(`artistClients.mediaTypes.${type}`)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Media grid */}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
          {record.mediaArchive
            .filter((m) => m.type === selectedMediaType)
            .map((media) => (
              <View key={media.id} style={{ position: "relative" }}>
                <Image
                  accessible
                  accessibilityRole="image"
                  accessibilityLabel={media.notes || t("a11y.clientPhoto")}
                  source={{ uri: media.url }}
                  style={{ width: 90, height: 90, borderRadius: 10, backgroundColor: "#26231F" }}
                  contentFit="cover"
                />
                <View style={{
                  position: "absolute", top: 4, left: 4,
                  backgroundColor: `${MEDIA_TYPE_COLORS[media.type]}cc`,
                  borderRadius: 6, paddingHorizontal: 5, paddingVertical: 2,
                }}>
                  <Text style={{ color: "#EDE6DA", fontSize: 9, fontWeight: "700", textTransform: "capitalize" }}>
                    {t(`artistClients.mediaTypes.${media.type}`)}
                  </Text>
                </View>
              </View>
            ))}

          {/* Add photo button */}
          <TouchableOpacity accessibilityRole="button"
            onPress={handleAddMedia}
            disabled={isAddingMedia}
            style={{
              width: 90, height: 90, borderRadius: 10,
              borderWidth: 1.5, borderStyle: "dashed",
              borderColor: MEDIA_TYPE_COLORS[selectedMediaType],
              alignItems: "center", justifyContent: "center",
              backgroundColor: `${MEDIA_TYPE_COLORS[selectedMediaType]}11`,
            }}
          >
            {isAddingMedia
              ? <ActivityIndicator color={MEDIA_TYPE_COLORS[selectedMediaType]} />
              : <Text style={{ fontSize: 24, color: MEDIA_TYPE_COLORS[selectedMediaType] }}>+</Text>
            }
          </TouchableOpacity>
        </View>

        {record.mediaArchive.filter((m) => m.type === selectedMediaType).length === 0 && (
          <Text style={{ color: "#8A8378", fontSize: 13, marginBottom: 24 }}>
            {t(`artistClients.mediaEmpty.${selectedMediaType}`)}
          </Text>
        )}

        {/* Session history */}
        {record.firstSessionDate && (
          <Text style={{ color: "#8A8378", fontSize: 12, textAlign: "center", marginTop: 8 }}>
            {t("artistClients.firstSession", { date: format(record.firstSessionDate, "PPP", { locale: dateLocale() }) })}
          </Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
