/**
 * TAB BAR ICON
 *
 * Stroke icons (Feather, bundled with Expo) instead of emoji, so the tab bars
 * look the same on iOS and Android and take the active/inactive tint.
 */

import React from "react";
import Feather from "@expo/vector-icons/Feather";

export type TabIconName = React.ComponentProps<typeof Feather>["name"];

export function TabIcon({ name, color, focused }: { name: TabIconName; color: string; focused: boolean }) {
  return <Feather name={name} size={focused ? 23 : 22} color={color} />;
}
