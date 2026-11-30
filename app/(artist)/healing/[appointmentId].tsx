/**
 * ARTIST · HEALING DIARY
 *
 * Read-only timeline of the client's healing photos, plus a note the artist
 * can send. Shows a short message until the client opens their diary.
 */

import React from "react";
import { useLocalSearchParams } from "expo-router";
import { HealingDiary } from "@components/healing/HealingDiary";

export default function ArtistHealingScreen() {
  const { appointmentId } = useLocalSearchParams<{ appointmentId: string }>();
  return <HealingDiary appointmentId={appointmentId} role="artist" />;
}
