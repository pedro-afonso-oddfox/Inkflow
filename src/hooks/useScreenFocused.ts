/**
 * True while the screen is the one on show.
 *
 * Every screen in our tab navigators stays mounted after the first visit
 * (including chats, the map and the healing diary, which are hidden tab
 * routes). Without this, their live Firestore listeners, GPS dot and timers
 * keep running in the background, using data and battery for a screen
 * nobody is looking at. Gate that work on this hook.
 *
 * Outside a navigator (unit tests, previews) it simply returns true.
 */
import { useContext, useEffect, useState } from "react";
import { NavigationContext } from "@react-navigation/native";

export function useScreenFocused(): boolean {
  const navigation = useContext(NavigationContext);
  const [focused, setFocused] = useState(() => navigation?.isFocused() ?? true);

  useEffect(() => {
    if (!navigation) return;
    setFocused(navigation.isFocused());
    const offFocus = navigation.addListener("focus", () => setFocused(true));
    const offBlur = navigation.addListener("blur", () => setFocused(false));
    return () => {
      offFocus();
      offBlur();
    };
  }, [navigation]);

  return focused;
}
