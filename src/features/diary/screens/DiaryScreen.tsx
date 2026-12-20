import React from "react";
import { Text, View } from "react-native";
import { BookLock, Sparkles } from "lucide-react-native";
import ScreenHeader from "../../../components/ScreenHeader";

export default function DiaryScreen() {
  return (
    <View className="flex-1">
      <ScreenHeader title="Diary" subtitle="Your private space to write." />
      <View className="flex-1 items-center justify-center px-8 pb-16">
        <View
          className="mb-7 h-[92px] w-[92px] items-center justify-center rounded-[30px]"
          style={{
            backgroundColor: "rgba(235, 241, 237, 0.48)",
            borderWidth: 1,
            borderColor: "rgba(235, 241, 237, 0.85)",
          }}
        >
          <BookLock size={38} color="#2d2e2b" strokeWidth={1.7} />
        </View>
        <View
          className="mb-3 flex-row items-center gap-1.5 rounded-full px-3 py-1.5"
          style={{
            backgroundColor: "rgba(235, 241, 237, 0.72)",
            borderWidth: 1,
            borderColor: "rgba(235, 241, 237, 0.9)",
          }}
        >
          <Sparkles size={13} color="#2d2e2b" />
          <Text className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "#2d2e2b" }}>
            Made for your thoughts
          </Text>
        </View>
        <Text className="text-center text-[23px] font-extrabold leading-7 tracking-tight" style={{ color: "#121212" }}>
          A quieter place to write.
        </Text>
        <Text className="mt-3 max-w-[300px] text-center text-[14px] leading-[22px]" style={{ color: "#2d2e2b" }}>
          Your private diary is in progress. Entries will stay on your device, protected by encryption.
        </Text>
        <View
          className="mt-6 rounded-2xl px-4 py-3"
          style={{
            backgroundColor: "rgba(235, 241, 237, 0.48)",
            borderWidth: 1,
            borderColor: "rgba(235, 241, 237, 0.85)",
          }}
        >
          <Text className="text-center text-[11px] font-semibold leading-[17px]" style={{ color: "#2d2e2b" }}>
            Writing will open after the encryption and recovery setup is ready.
          </Text>
        </View>
      </View>
    </View>
  );
}
