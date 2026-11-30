/**
 * A design draft in the chat, printed like a sheet pinned to the studio wall:
 * version number, the drawing, the artist's note, and its status. The client
 * approves the version waiting for an answer with one tap.
 */

import React from "react";
import { View, Text, TouchableOpacity, ActivityIndicator } from "react-native";
import Feather from "@expo/vector-icons/Feather";
import { useTranslation } from "react-i18next";
import { format } from "date-fns";
import { fonts } from "@theme";
import { dateLocale } from "@utils/dateLocale";
import type { SketchStatus } from "@utils/sketches";
import { StatusStamp } from "@components/ui/Stamp";
import { ImageMessage } from "./ImageMessage";

const PAPER = "#EDE6DA";
const INK = "#121110";
const MUTED = "#5E574E";

export function SketchCard({
  version, imageUrl, note, sentAt, status, viewer, onApprove, approving,
}: {
  version: number;
  imageUrl: string | null;
  note: string;
  sentAt: Date | null;
  status: SketchStatus;
  viewer: "client" | "artist";
  onApprove?: () => void;
  approving?: boolean;
}) {
  const { t } = useTranslation();
  const faded = status === "superseded";
  return (
    <View style={{ alignSelf: viewer === "artist" ? "flex-end" : "flex-start", width: "82%", backgroundColor: PAPER, borderRadius: 6, padding: 12, gap: 10, opacity: faded ? 0.6 : 1 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
        <Text style={{ fontFamily: fonts.display, fontSize: 26, color: INK, textTransform: "uppercase" }}>
          {t("sketch.title", { version })}
        </Text>
        {sentAt ? <Text style={{ fontSize: 11, color: MUTED }}>{format(sentAt, "d MMM, p", { locale: dateLocale() })}</Text> : null}
      </View>

      {imageUrl ? (
        <View style={{ alignItems: "center", backgroundColor: "#FFFFFF", borderRadius: 4, paddingVertical: 6 }}>
          <ImageMessage uri={imageUrl} size={220} />
        </View>
      ) : null}

      {note ? <Text style={{ fontSize: 14, lineHeight: 20, color: INK }}>{note}</Text> : null}

      {status === "approved" ? (
        <StatusStamp label={t("sketch.approved")} color="#2E7D52" tilt={-4} />
      ) : status === "superseded" ? (
        <Text style={{ fontSize: 12, color: MUTED }}>{t("sketch.superseded")}</Text>
      ) : viewer === "client" ? (
        <TouchableOpacity
          onPress={onApprove}
          disabled={approving}
          accessibilityRole="button"
          style={{ height: 46, borderRadius: 4, backgroundColor: "#E8553F", alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 }}
        >
          {approving ? <ActivityIndicator color={INK} /> : (
            <>
              <Feather name="check" size={18} color={INK} />
              <Text style={{ color: INK, fontSize: 15, fontWeight: "800" }}>{t("sketch.approve")}</Text>
            </>
          )}
        </TouchableOpacity>
      ) : (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Feather name="clock" size={13} color={MUTED} />
          <Text style={{ fontSize: 12, color: MUTED }}>{t("sketch.awaitingArtist")}</Text>
        </View>
      )}
    </View>
  );
}

/** Centered line in the chat when the client approves a version. */
export function SketchApprovalLine({ name, version, mine = false }: { name: string; version: number; mine?: boolean }) {
  const { t } = useTranslation();
  return (
    <View style={{ alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 4, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: "#2E7D52" }}>
      <Feather name="check-circle" size={13} color="#4CAF7D" />
      <Text style={{ color: "#4CAF7D", fontSize: 12, fontWeight: "700" }}>{mine ? t("sketch.approvalLineYou", { version }) : t("sketch.approvalLine", { name, version })}</Text>
    </View>
  );
}
