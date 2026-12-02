/**
 * HEALING DIARY
 *
 * Shared by the client and the artist screens:
 * - client: sees day N of 28, today's aftercare checklist, adds one photo a
 *   day, reads the artist's note and, from day 28, decides whether the healed
 *   photo may go in the artist's portfolio.
 * - artist: sees the same timeline and photos and can leave a note.
 *
 * The checklist ticks are local to the device (they are reminders, not data
 * anyone else needs).
 */

import React, { useEffect, useMemo, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, Alert, TextInput, ActivityIndicator } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import Feather from "@expo/vector-icons/Feather";
import { Button, Checkbox } from "@components/ui";
import { colors, fonts, spacing, radii, typography } from "@theme";
import { HealingEntry, HealingJournal } from "@/types/models";
import {
  HEALING_DAYS, HEALING_STAGES, PHOTO_DAYS, STAGE_TASK_KEYS,
  canOfferToPortfolio, healingDay, healingProgress, healingStage,
} from "@utils/healing";
import {
  saveHealingPhoto, setHealingArtistNote, setHealingPortfolioConsent,
  subscribeHealingEntries, subscribeHealingJournal,
} from "@services/firebase/healing";
import { useMediaUpload } from "@hooks/useMediaUpload";
import { useScreenFocused } from "@hooks/useScreenFocused";

interface Props {
  appointmentId: string;
  role: "client" | "artist";
  /** Client side: the diary is created before this mounts. */
  initialJournal?: HealingJournal | null;
}

export function HealingDiary({ appointmentId, role, initialJournal = null }: Props) {
  const { t } = useTranslation();
  const [journal, setJournal] = useState<HealingJournal | null>(initialJournal);
  const [entries, setEntries] = useState<HealingEntry[]>([]);
  const [ticked, setTicked] = useState<Record<string, boolean>>({});
  const [note, setNote] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const { takePhoto, pickMedia, uploadToStorage, isUploading } = useMediaUpload();

  // The diary lives on hidden tab screens that stay mounted: listen only
  // while it is on show.
  const focused = useScreenFocused();
  useEffect(() => {
    if (!focused) return;
    return subscribeHealingJournal(appointmentId, setJournal);
  }, [appointmentId, focused]);
  useEffect(() => {
    if (!focused) return;
    return subscribeHealingEntries(appointmentId, setEntries);
  }, [appointmentId, focused]);

  const day = journal ? healingDay(journal.startedAt) : 1;
  const stage = healingStage(day);
  const tasks = STAGE_TASK_KEYS[stage];
  const otherName = role === "client" ? journal?.artistName ?? "" : journal?.clientName ?? "";

  // Photo slots: the suggested days so far, plus any day the client added a photo
  const slots = useMemo(() => {
    const days = new Set<number>([...PHOTO_DAYS.filter((d) => d <= Math.max(day, 1)), ...entries.map((e) => e.day)]);
    return [...days].sort((a, b) => a - b);
  }, [day, entries]);
  const todayEntry = entries.find((e) => e.day === day);

  const upload = async (source: "camera" | "library") => {
    if (!journal) return;
    try {
      const asset = source === "camera" ? await takePhoto() : await pickMedia("images", true);
      if (!asset) return;
      const url = await uploadToStorage(
        asset.uri,
        `healing/${journal.clientId}/${appointmentId}/day-${day}-${Date.now()}.jpg`,
        "image/jpeg"
      );
      await saveHealingPhoto(appointmentId, day, url);
    } catch {
      Alert.alert(t("common.error"), t("healing.uploadFailed"));
    }
  };

  const addPhoto = () =>
    Alert.alert(t("healing.todayPhoto"), undefined, [
      { text: t("healing.camera"), onPress: () => upload("camera") },
      { text: t("healing.library"), onPress: () => upload("library") },
      { text: t("common.cancel"), style: "cancel" },
    ]);

  const sendNote = async () => {
    if (!note.trim()) return;
    setSavingNote(true);
    try {
      await setHealingArtistNote(appointmentId, note);
      setNote("");
    } catch {
      Alert.alert(t("common.error"));
    } finally {
      setSavingNote(false);
    }
  };

  if (!journal) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bgBase, alignItems: "center", justifyContent: "center", padding: spacing.xl }}>
        {role === "artist" ? (
          <Text style={{ color: colors.textSecondary, textAlign: "center" }}>{t("healing.noPhotos")}</Text>
        ) : (
          <ActivityIndicator color={colors.accent} />
        )}
      </SafeAreaView>
    );
  }

  const consentLabel =
    journal.portfolioConsent === true ? t("healing.consentYes")
      : journal.portfolioConsent === false ? t("healing.consentNo")
        : t("healing.consentPending");

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bgBase }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ padding: spacing.xl, paddingBottom: 48, gap: spacing.lg }}>
        <TouchableOpacity
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel={t("common.back")}
          style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.bgCard, alignItems: "center", justifyContent: "center" }}
        >
          <Feather name="chevron-left" size={22} color={colors.textPrimary} />
        </TouchableOpacity>

        {/* Header: what, where, with whom, and the day count */}
        <View style={{ gap: spacing.xs }}>
          <Text style={{ color: colors.textSecondary, fontSize: typography.base }} numberOfLines={2}>
            {[journal.tattooDescription, journal.bodyPlacement, otherName].filter(Boolean).join(" · ")}
          </Text>
          <Text
            accessibilityRole="header"
            style={{ color: colors.textPrimary, fontFamily: fonts.display, fontSize: 48, lineHeight: 46, textTransform: "uppercase" }}
          >
            {t("healing.dayOf", { day: Math.min(day, HEALING_DAYS) })}
            <Text style={{ color: colors.textTertiary }}> {t("healing.of", { total: HEALING_DAYS })}</Text>
          </Text>
        </View>

        {/* Progress and stage labels */}
        <View style={{ gap: spacing.sm }}>
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: HEALING_DAYS, now: Math.min(day, HEALING_DAYS) }}
            style={{ height: 8, borderRadius: 4, backgroundColor: colors.bgCardElevated, overflow: "hidden" }}
          >
            <View style={{ width: `${healingProgress(day) * 100}%`, height: "100%", backgroundColor: colors.accentLine }} />
          </View>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            {HEALING_STAGES.map((s) => (
              <Text
                key={s}
                style={{
                  fontSize: typography.xs,
                  color: s === stage ? colors.textPrimary : colors.textTertiary,
                  fontWeight: s === stage ? typography.semibold : typography.regular,
                }}
              >
                {t(`healing.stages.${s}`)}
              </Text>
            ))}
          </View>
        </View>

        {/* Photo timeline */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
          {slots.map((d) => {
            const entry = entries.find((e) => e.day === d);
            return (
              <View key={d} style={{ width: 104, gap: 6 }}>
                {entry ? (
                  <Image accessible accessibilityRole="image" accessibilityLabel={t("a11y.healingPhoto", { day: d })} source={{ uri: entry.photoUrl }} style={{ width: 104, height: 128, borderRadius: radii.md, backgroundColor: colors.bgCard }} />
                ) : (
                  <View style={{ width: 104, height: 128, borderRadius: radii.md, backgroundColor: colors.bgCard }} />
                )}
                <Text style={{ color: colors.textTertiary, fontSize: typography.xs, textAlign: "center" }}>
                  {t("healing.dayLabel", { day: d })}
                </Text>
              </View>
            );
          })}
          {role === "client" && (
            <TouchableOpacity
              onPress={addPhoto}
              disabled={isUploading}
              accessibilityRole="button"
              accessibilityLabel={todayEntry ? t("healing.replacePhoto") : t("healing.todayPhoto")}
              style={{
                width: 104, height: 128, borderRadius: radii.md, borderWidth: 2, borderStyle: "dashed",
                borderColor: colors.accentLine, alignItems: "center", justifyContent: "center", gap: 6,
              }}
            >
              {isUploading ? (
                <ActivityIndicator color={colors.accent} />
              ) : (
                <>
                  <Feather name="camera" size={24} color={colors.accent} />
                  <Text style={{ color: colors.accent, fontSize: typography.sm, fontWeight: typography.semibold, textAlign: "center" }}>
                    {todayEntry ? t("healing.replacePhoto") : t("healing.todayPhoto")}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </ScrollView>

        {/* Today's aftercare (client only) */}
        {role === "client" && (
          <View style={{ gap: spacing.xs }}>
            <Text style={{ color: colors.textPrimary, fontSize: typography.xl, fontWeight: typography.semibold, marginBottom: spacing.xs }}>
              {t("healing.today")}
            </Text>
            {tasks.map((key) => (
              <Checkbox
                key={key}
                label={t(`healing.tasks.${stage}.${key}`)}
                checked={!!ticked[`${day}:${key}`]}
                onChange={(v) => setTicked((prev) => ({ ...prev, [`${day}:${key}`]: v }))}
              />
            ))}
          </View>
        )}

        {/* Artist note */}
        <View style={{ backgroundColor: colors.bgCard, borderRadius: radii.lg, padding: spacing.lg, gap: spacing.sm }}>
          {role === "client" ? (
            journal.artistNote ? (
              <>
                <Text style={{ color: colors.textSecondary, fontSize: typography.sm }}>{t("healing.artistNote", { name: journal.artistName })}</Text>
                <Text style={{ color: colors.textPrimary, fontSize: typography.md, lineHeight: 20 }}>“{journal.artistNote}”</Text>
              </>
            ) : (
              <Text style={{ color: colors.textSecondary, fontSize: typography.base, lineHeight: 19 }}>
                {t("healing.noArtistNote", { name: journal.artistName })}
              </Text>
            )
          ) : (
            <>
              <Text style={{ color: colors.textSecondary, fontSize: typography.sm }}>{t("healing.writeNote", { name: journal.clientName })}</Text>
              {journal.artistNote ? (
                <Text style={{ color: colors.textTertiary, fontSize: typography.sm }}>“{journal.artistNote}”</Text>
              ) : null}
              <TextInput
                value={note}
                onChangeText={setNote}
                maxLength={500}
                multiline
                placeholderTextColor={colors.textTertiary}
                style={{ color: colors.textPrimary, minHeight: 64, fontSize: typography.md, textAlignVertical: "top" }}
                accessibilityLabel={t("healing.writeNote", { name: journal.clientName })}
              />
              <Button variant="primary" size="sm" onPress={sendNote} isLoading={savingNote} disabled={!note.trim()}>
                {t("healing.sendNote")}
              </Button>
              <Text style={{ color: colors.textTertiary, fontSize: typography.sm }}>
                {t("healing.clientConsent", { state: consentLabel })}
              </Text>
            </>
          )}
        </View>

        {/* Portfolio consent (client, from day 28) */}
        {role === "client" && canOfferToPortfolio(day) && (
          <View style={{ borderRadius: radii.lg, borderWidth: 1, borderColor: colors.bgBorder, padding: spacing.lg, gap: spacing.md }}>
            <Text style={{ color: colors.textPrimary, fontFamily: fonts.displayBold, fontSize: 26, textTransform: "uppercase" }}>
              {t("healing.portfolioTitle")}
            </Text>
            {journal.portfolioConsent === null ? (
              <>
                <Text style={{ color: colors.textSecondary, fontSize: typography.base, lineHeight: 19 }}>
                  {t("healing.portfolioBody", { name: journal.artistName })}
                </Text>
                <View style={{ flexDirection: "row", gap: spacing.sm }}>
                  <View style={{ flex: 1 }}>
                    <Button variant="primary" fullWidth onPress={() => setHealingPortfolioConsent(appointmentId, true)}>
                      {t("healing.portfolioYes")}
                    </Button>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button variant="secondary" fullWidth onPress={() => setHealingPortfolioConsent(appointmentId, false)}>
                      {t("healing.portfolioNo")}
                    </Button>
                  </View>
                </View>
              </>
            ) : (
              <Text style={{ color: colors.textSecondary, fontSize: typography.base }}>
                {journal.portfolioConsent
                  ? t("healing.portfolioYesState", { name: journal.artistName })
                  : t("healing.portfolioNoState")}
              </Text>
            )}
          </View>
        )}

        <Text style={{ color: colors.textTertiary, fontSize: typography.sm, lineHeight: 18 }}>{t("healing.disclaimer")}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
