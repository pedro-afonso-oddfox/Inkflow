import React from "react";
import { router } from "expo-router";
import MapScreen from "@/screens/MapScreen";

/** Map opened from the Explore tab (no longer a tab of its own). */
export default function ClientMapScreen() {
  return <MapScreen onBack={() => router.back()} />;
}
