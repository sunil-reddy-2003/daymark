import React, { memo, useCallback, useEffect, useState } from "react";
import { Pressable, Text } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { ChevronDown, ChevronUp } from "lucide-react-native";
import { useTheme } from "../theme/useTheme";

interface CompletedHeaderBarProps {
  count: number;
  expanded: boolean;
  onPress: () => void;
  label?: string;
  className?: string;
}

function CompletedHeaderBar({ count, expanded, onPress, label = "Completed", className = "" }: CompletedHeaderBarProps) {
  const theme = useTheme();
  const spread = useSharedValue(0);
  const pulseOpacity = useSharedValue(0);
  const [rippleKey, setRippleKey] = useState(0);

  useEffect(() => {
    if (rippleKey === 0) return;
    spread.value = 0;
    pulseOpacity.value = 1;
    spread.value = withTiming(1, {
      duration: 280,
      easing: Easing.out(Easing.cubic),
    });
    pulseOpacity.value = withSequence(
      withTiming(1, { duration: 240 }),
      withTiming(0, { duration: 140, easing: Easing.out(Easing.quad) }),
    );
  }, [pulseOpacity, rippleKey, spread]);

  const handlePress = useCallback(() => {
    setRippleKey((k) => k + 1);
    onPress();
  }, [onPress]);

  const rippleStyle = useAnimatedStyle(() => ({
    opacity: pulseOpacity.value,
    transform: [{ scaleX: spread.value }],
  }));

  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      className={`relative flex-row items-center justify-between overflow-hidden px-4 py-4 ${className}`}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            backgroundColor: theme.ripple,
          },
          rippleStyle,
        ]}
      />
      <Text className="text-[15px] font-extrabold" style={{ color: theme.ink }}>
        {label} ({count})
      </Text>
      {expanded ? (
        <ChevronUp size={20} color={theme.muted} strokeWidth={2.2} />
      ) : (
        <ChevronDown size={20} color={theme.muted} strokeWidth={2.2} />
      )}
    </Pressable>
  );
}

export default memo(CompletedHeaderBar);
