/**
 * Your own body on the taped floor of the body map: a red marker on each zone
 * where you have a tattoo (with a count) and an outline where one is booked.
 */

import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Image } from "expo-image";
import { useTranslation } from "react-i18next";
import { ZONE_MARKERS, BODY_MAP_WIDTH, BODY_MAP_HEIGHT, BodyZone } from "@utils/bodyZones";

const FLOOR = require("../../../assets/images/body-map-floor.jpg");
const RED = "#E8553F";
const TAPE = "#F4F1EA";
const INK = "#121110";
/** Vertical slice of the 390×844 floor that holds the outline. */
const CROP_TOP = 250;
const CROP_HEIGHT = 330;

export function BodyRecord({
  width, done, planned, onZone,
}: {
  width: number;
  done: Map<BodyZone, number>;
  planned: Set<BodyZone>;
  onZone: (zone: BodyZone) => void;
}) {
  const { t } = useTranslation();
  const scale = width / BODY_MAP_WIDTH;
  return (
    <View style={{ width, height: CROP_HEIGHT * scale, borderRadius: 14, overflow: "hidden", backgroundColor: "#1E1C1A" }}>
      <Image source={FLOOR} style={{ position: "absolute", left: 0, top: -CROP_TOP * scale, width, height: BODY_MAP_HEIGHT * scale }} contentFit="cover" />
      {ZONE_MARKERS.map((m) => {
        const count = done.get(m.zone) ?? 0;
        const isPlanned = !count && planned.has(m.zone);
        if (!count && !isPlanned) return null;
        return (
          <TouchableOpacity
            key={m.zone}
            onPress={() => onZone(m.zone)}
            accessibilityRole="button"
            accessibilityLabel={`${t(`bodyMap.zones.${m.zone}`)}: ${count ? t("passport.tattoos", { count }) : t("ticket.label")}`}
            hitSlop={10}
            style={{ position: "absolute", left: m.x * scale - 18, top: (m.y - CROP_TOP) * scale - 34, width: 36, height: 40, alignItems: "center", justifyContent: "flex-end" }}
          >
            {/* evidence tent */}
            <View style={{ width: 22, height: 0, borderBottomWidth: 28, borderLeftWidth: 4, borderRightWidth: 4, borderBottomColor: count ? RED : "transparent", borderLeftColor: "transparent", borderRightColor: "transparent" }} />
            {isPlanned && (
              <View style={{ position: "absolute", bottom: 0, width: 24, height: 28, borderWidth: 2, borderColor: TAPE, borderStyle: "dashed", borderRadius: 3 }} />
            )}
            <Text style={{ position: "absolute", bottom: 5, fontSize: 14, fontWeight: "800", color: count ? INK : TAPE }}>{count || "+"}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}
