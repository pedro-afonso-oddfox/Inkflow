import React from "react";
import { Image, Text, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { openOddfox } from "@utils/oddfox";

const FOX = require("../../assets/images/oddfox.png");

/** "Made with care by Oddfox" row: small fox on the left, text on the right, opens oddfox.pt. */
export function MadeByOddfox() {
  const { t } = useTranslation();
  return (
    <TouchableOpacity
      accessibilityRole="link"
      testID="made-by-oddfox"
      onPress={() => openOddfox()}
      style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14, paddingHorizontal: 4, marginBottom: 16 }}
    >
      <Image source={FOX} style={{ width: 32, height: 35 }} accessibilityIgnoresInvertColors />
      <View style={{ flex: 1 }}>
        <Text style={{ color: "#EDE6DA", fontSize: 14, fontWeight: "600" }}>{t("madeByOddfox.title")}</Text>
        <Text style={{ color: "#8A8378", fontSize: 13, marginTop: 2 }}>{t("madeByOddfox.cta")}</Text>
      </View>
      <Feather name="external-link" size={15} color="#8A8378" />
    </TouchableOpacity>
  );
}
