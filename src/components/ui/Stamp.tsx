/**
 * Rubber stamp: a round double-ringed mark, slightly tilted, in stencil type.
 * Used for passport stamps and the status mark on a session ticket.
 */

import React from "react";
import { View, Text } from "react-native";
import { fonts } from "@theme";

export function Stamp({
  title, top, bottom, tilt = 0, color = "#E8553F", size = 112,
}: { title: string; top?: string; bottom?: string; tilt?: number; color?: string; size?: number }) {
  return (
    <View
      style={{
        width: size, height: size, borderRadius: size / 2, borderWidth: 2.5, borderColor: color,
        alignItems: "center", justifyContent: "center", transform: [{ rotate: `${tilt}deg` }], opacity: 0.92,
      }}
    >
      <View style={{ position: "absolute", top: 5, left: 5, right: 5, bottom: 5, borderRadius: size, borderWidth: 1, borderColor: color }} />
      {top ? <Text numberOfLines={1} style={{ color, fontSize: 9, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase", maxWidth: size - 26 }}>{top}</Text> : null}
      <Text
        numberOfLines={2}
        adjustsFontSizeToFit
        style={{ color, fontFamily: fonts.display, fontSize: size / 5.2, lineHeight: size / 5, textAlign: "center", textTransform: "uppercase", maxWidth: size - 22, marginVertical: 2 }}
      >
        {title}
      </Text>
      {bottom ? <Text numberOfLines={1} style={{ color, fontSize: 9, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase", maxWidth: size - 26 }}>{bottom}</Text> : null}
    </View>
  );
}

/** Rectangular stamp for short status words ("PAGO", "FEITA"). */
export function StatusStamp({ label, color = "#E8553F", tilt = -6 }: { label: string; color?: string; tilt?: number }) {
  return (
    <View style={{ borderWidth: 2.5, borderColor: color, borderRadius: 4, paddingHorizontal: 10, paddingVertical: 3, transform: [{ rotate: `${tilt}deg` }], alignSelf: "flex-start" }}>
      <Text style={{ color, fontFamily: fonts.display, fontSize: 20, textTransform: "uppercase", letterSpacing: 1 }}>{label}</Text>
    </View>
  );
}
