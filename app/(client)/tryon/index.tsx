/**
 * TRY-ON — see a design on your body before you book (concept A, camera).
 *
 * Live camera with the design laid on top like a stencil. Drag to move,
 * pinch to resize, twist to rotate, and pick how dark the "ink" looks.
 * The shutter freezes the photo; the design can still be adjusted, then
 * the composed picture can be shared (to send to the artist, or friends).
 */

import React, { useRef, useState } from "react";
import { View, Text, TouchableOpacity, Image, StyleSheet, ActivityIndicator, Alert } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { CameraView, useCameraPermissions, CameraType } from "expo-camera";
import { captureRef } from "react-native-view-shot";
import * as Sharing from "expo-sharing";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useSharedValue, useAnimatedStyle } from "react-native-reanimated";
import { fonts } from "@theme";
import { isTrustedImageUrl } from "@utils/safeUrl";

const BONE = "#EDE6DA";
const INK = "#121110";
const RED = "#E8553F";
const INK_LEVELS = [0.55, 0.75, 0.92] as const;

export default function TryOnScreen() {
  const { t } = useTranslation();
  const { top, bottom } = useSafeAreaInsets();
  const params = useLocalSearchParams<{ imageUrl: string; title?: string }>();
  // This screen can be opened by a deep link: only show designs from our storage.
  const imageUrl = isTrustedImageUrl(params.imageUrl) ? params.imageUrl : undefined;
  const title = typeof params.title === "string" ? params.title.slice(0, 80) : undefined;
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>("back");
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [ink, setInk] = useState<number>(INK_LEVELS[1]);
  const [busy, setBusy] = useState(false);
  const cameraRef = useRef<CameraView>(null);
  const stageRef = useRef<View>(null);

  // Design transform (move, pinch, twist)
  const x = useSharedValue(0), y = useSharedValue(0), sx = useSharedValue(0), sy = useSharedValue(0);
  const scale = useSharedValue(1), savedScale = useSharedValue(1);
  const rot = useSharedValue(0), savedRot = useSharedValue(0);
  const pan = Gesture.Pan()
    .onStart(() => { sx.value = x.value; sy.value = y.value; })
    .onUpdate((e) => { x.value = sx.value + e.translationX; y.value = sy.value + e.translationY; });
  const pinch = Gesture.Pinch()
    .onUpdate((e) => { scale.value = Math.min(Math.max(savedScale.value * e.scale, 0.3), 4); })
    .onEnd(() => { savedScale.value = scale.value; });
  const rotate = Gesture.Rotation()
    .onUpdate((e) => { rot.value = savedRot.value + e.rotation; })
    .onEnd(() => { savedRot.value = rot.value; });
  const gesture = Gesture.Simultaneous(pan, pinch, rotate);
  const designStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }, { rotate: `${rot.value}rad` }],
  }));

  async function shoot() {
    if (!cameraRef.current) return;
    setBusy(true);
    try {
      const pic = await cameraRef.current.takePictureAsync({ quality: 0.85, mirror: facing === "front" });
      if (pic?.uri) setPhotoUri(pic.uri);
    } finally {
      setBusy(false);
    }
  }

  async function share() {
    if (!stageRef.current) return;
    setBusy(true);
    try {
      const uri = await captureRef(stageRef, { format: "jpg", quality: 0.9 });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: "image/jpeg", dialogTitle: t("tryOn.shareTitle") });
      else Alert.alert(t("tryOn.shareUnavailable"));
    } catch (e: any) {
      Alert.alert(t("tryOn.shareUnavailable"), e?.message ?? "");
    } finally {
      setBusy(false);
    }
  }

  if (!permission) return <View style={{ flex: 1, backgroundColor: INK }} />;

  if (!permission.granted) {
    return (
      <View style={{ flex: 1, backgroundColor: INK, padding: 24, paddingTop: top + 24, gap: 16, justifyContent: "center" }}>
        <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: 40, lineHeight: 40, color: BONE, textTransform: "uppercase" }}>{t("tryOn.title")}</Text>
        <Text style={{ color: "#A39C90", fontSize: 15, lineHeight: 22 }}>{t("tryOn.permission")}</Text>
        <TouchableOpacity onPress={requestPermission} accessibilityRole="button" style={{ height: 52, borderRadius: 4, backgroundColor: RED, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: INK, fontWeight: "800", fontSize: 16, textTransform: "uppercase" }}>{t("tryOn.allow")}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" style={{ alignItems: "center", padding: 12 }}>
          <Text style={{ color: "#A39C90" }}>{t("common.back")}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: "#000" }}>
      {/* Stage: camera or frozen photo, with the design on top (this is what gets shared) */}
      <View ref={stageRef} collapsable={false} style={StyleSheet.absoluteFill}>
        {photoUri ? (
          <Image source={{ uri: photoUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        ) : (
          <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing={facing} />
        )}
        <GestureDetector gesture={gesture}>
          <Animated.View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}>
            <Animated.Image
              source={{ uri: imageUrl }}
              accessibilityLabel={title ?? t("tryOn.design")}
              resizeMode="contain"
              style={[{ width: 220, height: 220, opacity: ink }, designStyle]}
            />
          </Animated.View>
        </GestureDetector>
      </View>

      {/* Top bar */}
      <View style={{ position: "absolute", top: top + 8, left: 16, right: 16, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={t("common.back")} style={styles.round}>
          <Text style={{ color: BONE, fontSize: 18 }}>←</Text>
        </TouchableOpacity>
        <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: 24, color: BONE, textTransform: "uppercase" }}>{t("tryOn.title")}</Text>
        {!photoUri ? (
          <TouchableOpacity onPress={() => setFacing((f) => (f === "back" ? "front" : "back"))} accessibilityRole="button" accessibilityLabel={t("tryOn.flip")} style={styles.round}>
            <Text style={{ color: BONE, fontSize: 16 }}>⟲</Text>
          </TouchableOpacity>
        ) : <View style={{ width: 44 }} />}
      </View>

      {/* Bottom controls */}
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingBottom: bottom + 20, paddingTop: 14, paddingHorizontal: 20, backgroundColor: "rgba(18,17,16,0.82)", gap: 14 }}>
        <Text style={{ color: "#CFC7BA", fontSize: 13, textAlign: "center" }}>{t("tryOn.hint")}</Text>
        <View style={{ flexDirection: "row", justifyContent: "center", gap: 8 }}>
          {INK_LEVELS.map((lvl, i) => (
            <TouchableOpacity
              key={lvl}
              onPress={() => setInk(lvl)}
              accessibilityRole="radio"
              accessibilityState={{ selected: ink === lvl }}
              style={{ paddingHorizontal: 14, height: 32, borderRadius: 16, justifyContent: "center", borderWidth: 1, borderColor: ink === lvl ? RED : "#34302B" }}
            >
              <Text style={{ color: ink === lvl ? "#F07A66" : BONE, fontSize: 13, fontWeight: "600" }}>{t(`tryOn.ink.${i}`)}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          {photoUri ? (
            <TouchableOpacity onPress={() => setPhotoUri(null)} accessibilityRole="button" style={{ padding: 12 }}>
              <Text style={{ color: BONE, fontSize: 15 }}>{t("tryOn.retake")}</Text>
            </TouchableOpacity>
          ) : <View style={{ width: 80 }} />}
          {photoUri ? (
            <TouchableOpacity onPress={share} disabled={busy} accessibilityRole="button" style={{ height: 52, paddingHorizontal: 24, borderRadius: 4, backgroundColor: RED, justifyContent: "center" }}>
              {busy ? <ActivityIndicator color={INK} /> : <Text style={{ color: INK, fontWeight: "800", fontSize: 16, textTransform: "uppercase" }}>{t("tryOn.share")}</Text>}
            </TouchableOpacity>
          ) : (
            <TouchableOpacity onPress={shoot} disabled={busy} accessibilityRole="button" accessibilityLabel={t("tryOn.capture")} style={{ width: 72, height: 72, borderRadius: 36, borderWidth: 4, borderColor: BONE, alignItems: "center", justifyContent: "center" }}>
              {busy ? <ActivityIndicator color={BONE} /> : <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: BONE }} />}
            </TouchableOpacity>
          )}
          <View style={{ width: 80 }} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(18,17,16,0.7)", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#34302B" },
});
