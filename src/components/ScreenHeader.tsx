import React, { memo } from "react";
import { Text, View } from "react-native";
import { CircleUserRound } from "lucide-react-native";

interface ScreenHeaderProps {
  title: string;
  subtitle: string;
  right?: React.ReactNode;
}

function ScreenHeader({ title, subtitle, right }: ScreenHeaderProps) {
  return (
    <View className="flex-row items-center justify-between px-5 pb-4 pt-5">
      <View className="min-w-0 flex-1 flex-row items-center gap-3 pr-2">
        <View
          className="h-[50px] w-[50px] shrink-0 items-center justify-center rounded-full"
          style={{
            backgroundColor: "rgba(235, 241, 237, 0.48)",
            borderWidth: 1,
            borderColor: "rgba(235, 241, 237, 0.85)",
          }}
        >
          <CircleUserRound size={27} color="#2d2e2b" strokeWidth={1.8} />
        </View>
        <View className="min-w-0 flex-1">
          <Text numberOfLines={1} className="text-[23px] font-extrabold tracking-tight" style={{ color: "#121212" }}>
            {title}
          </Text>
          <Text numberOfLines={1} className="mt-0.5 text-[12px]" style={{ color: "#50605a" }}>
            {subtitle}
          </Text>
        </View>
      </View>
      {right ? <View className="shrink-0 flex-row items-center gap-2">{right}</View> : null}
    </View>
  );
}

export default memo(ScreenHeader);
