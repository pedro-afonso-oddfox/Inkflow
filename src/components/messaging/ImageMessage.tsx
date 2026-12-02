/**
 * ImageMessage component
 *
 * Renders a tappable image inside a message bubble.
 * Tapping opens the image full-screen in a modal with a close button.
 */

import React, { useState } from "react";
import {
  TouchableOpacity,
  Modal,
  View,
  Text,
  StatusBar,
  Dimensions,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { Image } from "expo-image";
import { useTranslation } from "react-i18next";

const SCREEN = Dimensions.get("window");

interface ImageMessageProps {
  uri: string;
  /** Constrain thumbnail size. Defaults to 200×200. */
  size?: number;
}

export function ImageMessage({ uri, size = 200 }: ImageMessageProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  return (
    <>
      <TouchableOpacity
        testID="image-message-thumbnail"
        activeOpacity={0.85}
        onPress={() => setOpen(true)}
        accessibilityRole="imagebutton"
        accessibilityLabel={t("ui.image.openA11y")}
        style={[styles.thumbnail, { width: size, height: size }]}
      >
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFillObject}
          contentFit="cover"
          onLoadEnd={() => setLoading(false)}
          testID="image-message-img"
        />
        {loading && (
          <View style={styles.loadingOverlay} testID="image-message-loading">
            <ActivityIndicator color="#E8553F" />
          </View>
        )}
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
        statusBarTranslucent
        testID="image-message-modal"
      >
        <StatusBar hidden />
        <View style={styles.modalBackdrop}>
          <View style={styles.modalInner}>
            {/* Close button */}
            <TouchableOpacity
              testID="image-message-close"
              onPress={() => setOpen(false)}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel={t("common.close")}
            >
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>

            <Image
              accessible
              accessibilityRole="image"
              accessibilityLabel={t("a11y.chatImage")}
              source={{ uri }}
              style={{
                width: SCREEN.width,
                height: SCREEN.height * 0.8,
              }}
              contentFit="contain"
              testID="image-message-fullscreen"
            />
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  thumbnail: {
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#1C1A18",
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1C1A18",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.95)",
    alignItems: "center",
    justifyContent: "center",
  },
  modalInner: {
    flex: 1,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 48,
  },
  closeBtn: {
    position: "absolute",
    top: 16,
    right: 16,
    zIndex: 10,
    backgroundColor: "rgba(0,0,0,0.5)",
    borderRadius: 20,
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  closeText: {
    color: "#EDE6DA",
    fontSize: 16,
    fontWeight: "700",
  },
});
