import React, { memo } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { useAuth } from "../features/user/context/AuthContext";
import { getThemeById } from "../theme/themes";

/**
 * Full-screen descending gradient background driven by the active user theme.
 * Implemented with react-native-svg so no extra native module is required.
 */
function ScreenGradientBackground() {
  const { preferences } = useAuth();
  const theme = getThemeById(preferences.themeId);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={`daymark-screen-bg-${theme.id}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor={theme.gradientTop} />
            <Stop offset="52%" stopColor={theme.gradientMid} />
            <Stop offset="100%" stopColor={theme.gradientBottom} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#daymark-screen-bg-${theme.id})`} />
      </Svg>
    </View>
  );
}

export default memo(ScreenGradientBackground);
