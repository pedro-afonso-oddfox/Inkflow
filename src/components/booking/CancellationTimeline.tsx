/**
 * The deposit policy drawn as time: a bar from today to the session, green
 * while cancelling still refunds the deposit, red once it doesn't.
 */

import React from "react";
import { View, Text } from "react-native";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import { dateLocale } from "@utils/dateLocale";
import type { PolicyTimeline } from "@utils/cancellation";

const GREEN = "#4CAF7D";
const RED = "#E8553F";

export function CancellationTimeline({ timeline }: { timeline: PolicyTimeline }) {
  const { t } = useTranslation();
  const { state, freeFraction, deadline } = timeline;
  const freePct = `${Math.max(0, Math.min(1, freeFraction)) * 100}%` as const;
  const deadlineText = deadline ? format(deadline, "d MMM, p", { locale: dateLocale() }) : "";

  return (
    <View style={{ backgroundColor: "#1C1A18", borderRadius: 14, borderWidth: 1, borderColor: "#34302B", padding: 16, gap: 10 }}>
      {state === "free" && (
        // Date label sits over the green/red boundary, pinned inside the card near the ends
        <Text
          numberOfLines={1}
          style={
            freeFraction < 0.3
              ? { color: GREEN, fontSize: 13, fontWeight: "700" }
              : freeFraction > 0.7
              ? { color: GREEN, fontSize: 13, fontWeight: "700", textAlign: "right" }
              : { color: GREEN, fontSize: 13, fontWeight: "700", marginLeft: freePct, transform: [{ translateX: -48 }], width: 96, textAlign: "center" }
          }
        >
          {deadlineText}
        </Text>
      )}
      <View style={{ height: 10, borderRadius: 5, backgroundColor: RED, overflow: "hidden", flexDirection: "row" }}>
        {state === "free" && <View style={{ width: freePct, backgroundColor: GREEN }} />}
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={{ color: "#A39C90", fontSize: 12 }}>{t("timelineCopy.now")}</Text>
        <Text style={{ color: "#A39C90", fontSize: 12 }}>{t("timelineCopy.session")}</Text>
      </View>
      <Text style={{ color: "#EDE6DA", fontSize: 14, lineHeight: 20 }}>
        {state === "free"
          ? `${t("timelineCopy.free", { date: deadlineText })}. ${t("timelineCopy.after")}`
          : state === "locked"
          ? t("timelineCopy.locked")
          : t("timelineCopy.none")}
      </Text>
      <Text style={{ color: "#8A8378", fontSize: 13, lineHeight: 19 }}>{t("timelineCopy.artist")}</Text>
    </View>
  );
}
