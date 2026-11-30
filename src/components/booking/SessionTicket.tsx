/**
 * The booking as a printed ticket: who, what and when on the paper, a
 * perforated tear line, and a stub with the status stamp and a countdown.
 */

import React from "react";
import { View, Text } from "react-native";
import Feather from "@expo/vector-icons/Feather";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import { fonts } from "@theme";
import { dateLocale } from "@utils/dateLocale";
import { daysUntil } from "@utils/passport";
import { StatusStamp } from "@components/ui/Stamp";

const PAPER = "#EDE6DA";
const INK = "#121110";
const MUTED = "#5E574E";
const RED_ON_PAPER = "#B83A27";
const GROUND = "#121110";

export function SessionTicket({
  artistName, description, placement, start, end, place, statusLabel, statusTone, done, showTime = true,
}: {
  artistName: string | null;
  description: string;
  placement: string;
  start: Date | null;
  end: Date | null;
  place: string | null;
  statusLabel: string;
  statusTone: "good" | "wait" | "bad" | "done";
  done: boolean;
  /** False when the date comes from completion, not a booked slot (no real session time). */
  showTime?: boolean;
}) {
  const { t } = useTranslation();
  const loc = dateLocale();
  const stampColor = statusTone === "good" ? "#2E7D52" : statusTone === "bad" ? RED_ON_PAPER : statusTone === "wait" ? "#9A6A12" : MUTED;

  let countdown = "";
  if (start) {
    const n = daysUntil(start);
    countdown = done || n < 0 ? t("ticket.past") : n === 0 ? t("ticket.today") : n === 1 ? t("ticket.tomorrow") : t("ticket.inDays", { count: n });
  }

  return (
    <View style={{ backgroundColor: PAPER, borderRadius: 6, overflow: "hidden" }}>
      <View style={{ padding: 18, paddingBottom: 14, gap: 10 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text style={{ color: MUTED, fontSize: 12, fontWeight: "700" }}>{t("ticket.label")}</Text>
          {artistName ? <Text numberOfLines={1} style={{ color: MUTED, fontSize: 12, flexShrink: 1, marginLeft: 12 }}>{t("ticket.with", { name: artistName })}</Text> : null}
        </View>

        {start ? (
          <View>
            <Text style={{ fontFamily: fonts.display, fontSize: 46, lineHeight: 46, color: INK, textTransform: "uppercase" }}>
              {format(start, "EEE d MMM", { locale: loc }).replace(/\./g, "")}
            </Text>
            {showTime && <Text style={{ fontSize: 16, fontWeight: "700", color: INK, marginTop: 2 }}>
              {format(start, "p", { locale: loc })}{end ? ` – ${format(end, "p", { locale: loc })}` : ""}
            </Text>}
          </View>
        ) : (
          <View>
            <Text style={{ fontFamily: fonts.display, fontSize: 40, lineHeight: 42, color: INK, textTransform: "uppercase" }}>{t("ticket.dateTbd")}</Text>
            <Text style={{ fontSize: 13, color: MUTED, marginTop: 2 }}>{t("ticket.dateTbdSub")}</Text>
          </View>
        )}

        <View style={{ gap: 4 }}>
          <Text style={{ fontSize: 15, fontWeight: "600", color: INK }}>{description}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 14, rowGap: 4 }}>
            {placement ? <Meta icon="crosshair" text={placement} /> : null}
            {place ? <Meta icon="map-pin" text={place} /> : null}
          </View>
        </View>
      </View>

      {/* Tear line */}
      <View style={{ height: 22, justifyContent: "center" }}>
        <View style={{ position: "absolute", left: -11, width: 22, height: 22, borderRadius: 11, backgroundColor: GROUND }} />
        <View style={{ position: "absolute", right: -11, width: 22, height: 22, borderRadius: 11, backgroundColor: GROUND }} />
        <View style={{ marginHorizontal: 18, borderTopWidth: 1.5, borderStyle: "dashed", borderColor: "#B4AB9C" }} />
      </View>

      {/* Stub */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 18, paddingTop: 8, paddingBottom: 16, gap: 12 }}>
        <StatusStamp label={statusLabel} color={stampColor} />
        {countdown ? (
          <Text style={{ fontFamily: fonts.display, fontSize: 26, color: done ? MUTED : RED_ON_PAPER, textTransform: "uppercase", flexShrink: 1, textAlign: "right" }}>
            {countdown}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

function Meta({ icon, text }: { icon: React.ComponentProps<typeof Feather>["name"]; text: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5, flexShrink: 1 }}>
      <Feather name={icon} size={13} color={MUTED} />
      <Text style={{ fontSize: 13, color: MUTED, flexShrink: 1 }}>{text}</Text>
    </View>
  );
}
