/**
 * The passport's data page: photo, holder, number and a machine-readable
 * strip at the bottom, printed on bone paper.
 */

import React from "react";
import { View, Text, TouchableOpacity, ActivityIndicator, Platform } from "react-native";
import { Image } from "expo-image";
import Feather from "@expo/vector-icons/Feather";
import { useTranslation } from "react-i18next";
import { fonts } from "@theme";

const PAPER = "#EDE6DA";
const INK = "#121110";
const MUTED = "#5E574E";
const RED_ON_PAPER = "#B83A27";
const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });

/** Two MRZ-style lines from the holder's name and number (decoration, not a real MRZ). */
export function mrzLines(name: string, number: string): [string, string] {
  const clean = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z]+/g, "<");
  const parts = name.trim().split(/\s+/);
  const surname = parts.length > 1 ? parts[parts.length - 1] : parts[0] ?? "";
  const given = parts.length > 1 ? parts.slice(0, -1).join(" ") : "";
  const l1 = `P<INK${clean(surname)}<<${clean(given)}`.padEnd(30, "<").slice(0, 30);
  const l2 = `${number}<<INKFLOW<<<<<<<<<<<<<<<<<<<<`.slice(0, 30);
  return [l1, l2];
}

export function PassportDataPage({
  name, email, number, avatarUrl, summary, uploading, onPhoto,
}: {
  name: string; email: string; number: string; avatarUrl: string | null; summary: string;
  uploading: boolean; onPhoto: () => void;
}) {
  const { t } = useTranslation();
  const [l1, l2] = mrzLines(name, number);
  const initials = name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  return (
    <View style={{ backgroundColor: PAPER, borderRadius: 8, padding: 16, gap: 14 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
        <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: 32, lineHeight: 34, color: RED_ON_PAPER, textTransform: "uppercase" }}>
          {t("passport.title")}
        </Text>
        <Text style={{ fontFamily: MONO, fontSize: 12, color: MUTED }}>{t("passport.number", { number })}</Text>
      </View>

      <View style={{ flexDirection: "row", gap: 14 }}>
        <TouchableOpacity onPress={onPhoto} disabled={uploading} accessibilityRole="imagebutton" accessibilityLabel={t("clientProfile.tapPhoto")}>
          <View style={{ width: 88, height: 108, borderRadius: 4, backgroundColor: "#D6CCBC", overflow: "hidden", alignItems: "center", justifyContent: "center" }}>
            {avatarUrl ? (
              <Image source={{ uri: avatarUrl }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
            ) : (
              <Text style={{ fontFamily: fonts.display, fontSize: 34, color: MUTED }}>{initials}</Text>
            )}
            {uploading && (
              <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(18,17,16,0.5)", alignItems: "center", justifyContent: "center" }}>
                <ActivityIndicator color={PAPER} />
              </View>
            )}
          </View>
          <View style={{ position: "absolute", right: -6, bottom: -6, width: 26, height: 26, borderRadius: 13, backgroundColor: INK, alignItems: "center", justifyContent: "center" }}>
            <Feather name="camera" size={13} color={PAPER} />
          </View>
        </TouchableOpacity>

        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontSize: 11, color: MUTED, fontWeight: "600" }}>{t("passport.holder")}</Text>
          <Text style={{ fontSize: 19, fontWeight: "800", color: INK }} numberOfLines={2}>{name}</Text>
          <Text style={{ fontSize: 13, color: MUTED }} numberOfLines={1}>{email}</Text>
          <Text style={{ fontSize: 13, color: INK, marginTop: 6, fontWeight: "600" }}>{summary}</Text>
        </View>
      </View>

      <View style={{ borderTopWidth: 1, borderColor: "#C9BFAF", paddingTop: 8 }}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: MONO, fontSize: 13, letterSpacing: 1, color: INK }}>{l1}</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: MONO, fontSize: 13, letterSpacing: 1, color: INK }}>{l2}</Text>
      </View>
    </View>
  );
}
