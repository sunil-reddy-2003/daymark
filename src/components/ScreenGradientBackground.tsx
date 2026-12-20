import React, { memo } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

/**
 * Full-screen descending sage gradient background (#ebf1ed -> #b9cabe -> #81938a).
 * Implemented with react-native-svg so no extra native module is required.
 */
function ScreenGradientBackground() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="daymark-screen-bg" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor="#ebf1ed" />
            <Stop offset="52%" stopColor="#b9cabe" />
            <Stop offset="100%" stopColor="#81938a" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#daymark-screen-bg)" />
      </Svg>
    </View>
  );
}

export default memo(ScreenGradientBackground);
