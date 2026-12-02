/**
 * BODY MAP — client (concept A: the body is the menu)
 *
 * A white-tape outline of a body on concrete, like a crime scene, with
 * evidence markers A–E on the zones. Tap a marker to see tattoo work for
 * that placement. Matches the "O corpo é o menu" mockup, yellow tape included.
 *
 * The floor and tape are a pre-rendered image (assets/images/body-map-floor.jpg,
 * 390×844 design space); markers are real touch targets laid on top.
 */

import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ImageBackground,
  FlatList,
  ActivityIndicator,
  useWindowDimensions,
} from "react-native";
import { Image } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import type { PortfolioPost } from "@/types/models";
import { getRecentPublicPosts } from "@services/firebase/firestore";
import { PortfolioPostModal } from "@components/portfolio/PortfolioPostModal";
import { ZONE_MARKERS, BODY_MAP_WIDTH, BODY_MAP_HEIGHT, postZone, BodyZone } from "@utils/bodyZones";
import { fonts } from "@theme";

const FLOOR = require("../../../assets/images/body-map-floor.jpg");
const BONE = "#EDE6DA";
const TAPE_WHITE = "#F4F1EA";
const RED = "#E8553F";
const TAPE_YELLOW = "#F2CF7A";
const INK = "#121110";

/** Evidence tent: a trapezoid with a darker base strip and a letter. */
function EvidenceMarker({ label, selected, scale }: { label: string; selected: boolean; scale: number }) {
  const fill = selected ? RED : TAPE_WHITE;
  return (
    <View style={{ alignItems: "center", transform: [{ scale }] }}>
      <View style={{ width: 20, height: 0, borderBottomWidth: 26, borderLeftWidth: 3, borderRightWidth: 3, borderBottomColor: fill, borderLeftColor: "transparent", borderRightColor: "transparent" }} />
      <View style={{ width: 26, height: 0, borderTopWidth: 4, borderLeftWidth: 3, borderRightWidth: 3, borderTopColor: "#9A958C", borderLeftColor: "transparent", borderRightColor: "transparent" }} />
      <Text style={{ position: "absolute", top: 5, fontSize: 15, fontWeight: "800", color: INK }}>{label}</Text>
    </View>
  );
}

export default function BodyMapScreen() {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const { top } = useSafeAreaInsets();
  const scale = width / BODY_MAP_WIDTH;
  const canvasHeight = BODY_MAP_HEIGHT * scale;

  const [zone, setZone] = useState<BodyZone>("arm");
  const [openPost, setOpenPost] = useState<PortfolioPost | null>(null);

  const { data: posts, isLoading } = useQuery({ queryKey: ["recentPublicPosts"], queryFn: () => getRecentPublicPosts() });
  const byZone = useMemo(() => {
    const m = new Map<BodyZone, PortfolioPost[]>();
    for (const p of posts ?? []) {
      const z = postZone(p);
      if (z) m.set(z, [...(m.get(z) ?? []), p]);
    }
    return m;
  }, [posts]);
  const zonePosts = byZone.get(zone) ?? [];
  const marker = ZONE_MARKERS.find((m) => m.zone === zone)!;

  return (
    <View style={{ flex: 1, backgroundColor: "#1E1C1A", overflow: "hidden" }}>
      <ImageBackground source={FLOOR} style={{ width, height: canvasHeight, position: "absolute", top: 0, left: 0 }} resizeMode="cover">
        {ZONE_MARKERS.map((m) => (
          <TouchableOpacity
            key={m.zone}
            onPress={() => setZone(m.zone)}
            accessibilityRole="button"
            accessibilityState={{ selected: m.zone === zone }}
            accessibilityLabel={t("bodyMap.evidence", { label: m.label, zone: t(`bodyMap.zones.${m.zone}`) })}
            hitSlop={12}
            style={{ position: "absolute", left: m.x * scale - 22, top: m.y * scale - 26, width: 44, height: 48, alignItems: "center", justifyContent: "center" }}
          >
            <EvidenceMarker label={m.label} selected={m.zone === zone} scale={scale} />
          </TouchableOpacity>
        ))}
      </ImageBackground>

      {/* Yellow tape across the scene */}
      <View
        pointerEvents="none"
        style={{
          position: "absolute", left: -30, right: -30, top: 196 * scale, height: 30,
          backgroundColor: TAPE_YELLOW, transform: [{ rotate: "-4deg" }],
          alignItems: "center", justifyContent: "center", overflow: "hidden",
          shadowColor: "#000", shadowOpacity: 0.5, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 4,
        }}
      >
        <Text numberOfLines={1} style={{ fontFamily: fonts.display, fontSize: 17, letterSpacing: 3, color: INK }}>
          {t("bodyMap.tape")}
        </Text>
      </View>

      {/* Title */}
      <View style={{ position: "absolute", left: 0, right: 0, top: 0, paddingTop: top + 16, paddingHorizontal: 24, gap: 6 }}>
        <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" style={{ marginBottom: 6 }}>
          <Text style={{ color: "#F07A66", fontSize: 15 }}>← {t("common.back")}</Text>
        </TouchableOpacity>
        <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: 44, lineHeight: 40, color: BONE, textTransform: "uppercase" }}>
          {t("bodyMap.title")}
        </Text>
        <Text style={{ fontSize: 14, color: "#CFC7BA" }}>{t("bodyMap.subtitle")}</Text>
      </View>

      {/* Evidence sheet */}
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingTop: 16, paddingHorizontal: 20, paddingBottom: 30, backgroundColor: "#1C1A18", borderTopLeftRadius: 28, borderTopRightRadius: 28, gap: 12 }}>
        <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: "#34302B", alignSelf: "center" }} />
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
          <Text style={{ fontWeight: "600", fontSize: 16, color: BONE, flexShrink: 1 }}>
            {t("bodyMap.evidence", { label: marker.label, zone: t(`bodyMap.zones.${zone}`) })}
          </Text>
          <Text style={{ fontSize: 13, color: "#A39C90" }}>{t("bodyMap.count", { count: zonePosts.length })}</Text>
        </View>
        {isLoading ? (
          <ActivityIndicator color={RED} style={{ height: 88 }} />
        ) : zonePosts.length === 0 ? (
          <Text style={{ fontSize: 13, lineHeight: 19, color: "#8A8378", minHeight: 88 }}>{t("bodyMap.empty")}</Text>
        ) : (
          <FlatList
            horizontal
            data={zonePosts}
            keyExtractor={(p) => p.id}
            showsHorizontalScrollIndicator={false}
            ItemSeparatorComponent={() => <View style={{ width: 8 }} />}
            renderItem={({ item }) => (
              <TouchableOpacity onPress={() => setOpenPost(item)} accessibilityRole="imagebutton" accessibilityLabel={item.caption || item.bodyPart || ""}>
                <Image source={{ uri: item.thumbnailUrl || item.mediaUrl }} style={{ width: 108, height: 88, borderRadius: 12, backgroundColor: "#2B2723" }} />
                <TouchableOpacity
                  onPress={() => router.push({ pathname: "/(client)/tryon", params: { imageUrl: item.mediaUrl, title: item.caption } } as any)}
                  accessibilityRole="button"
                  accessibilityLabel={t("tryOn.open")}
                  style={{ position: "absolute", right: 6, bottom: 6, paddingHorizontal: 8, height: 22, borderRadius: 11, backgroundColor: "rgba(18,17,16,0.85)", justifyContent: "center" }}
                >
                  <Text style={{ color: "#EDE6DA", fontSize: 11, fontWeight: "700" }}>{t("tryOn.open")}</Text>
                </TouchableOpacity>
              </TouchableOpacity>
            )}
          />
        )}
      </View>

      <PortfolioPostModal post={openPost} artistId={openPost?.artistId} visible={!!openPost} onClose={() => setOpenPost(null)} />
    </View>
  );
}
