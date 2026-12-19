import React from "react";
import { Text, View } from "react-native";
import { BookLock, Sparkles } from "lucide-react-native";
import ScreenHeader from "../../../components/ScreenHeader";

export default function DiaryScreen() {
  return <View className="flex-1 bg-canvas">
    <ScreenHeader title="Diary" subtitle="Your private space to write." />
    <View className="flex-1 items-center justify-center px-8 pb-16">
      <View className="mb-7 h-[92px] w-[92px] items-center justify-center rounded-[30px] bg-leaf">
        <BookLock size={38} color="#203D43" strokeWidth={1.7} />
      </View>
      <View className="mb-3 flex-row items-center gap-1.5 rounded-full bg-white px-3 py-1.5">
        <Sparkles size={13} color="#203D43" />
        <Text className="text-[10px] font-bold uppercase tracking-wider text-emerald">Made for your thoughts</Text>
      </View>
      <Text className="text-center text-[23px] font-extrabold leading-7 tracking-tight text-emerald">A quieter place to write.</Text>
      <Text className="mt-3 max-w-[300px] text-center text-[14px] leading-[22px] text-muted">Your private diary is in progress. Entries will stay on your device, protected by encryption.</Text>
      <View className="mt-6 rounded-2xl border border-line bg-white px-4 py-3">
        <Text className="text-center text-[11px] font-semibold leading-[17px] text-emerald">Writing will open after the encryption and recovery setup is ready.</Text>
      </View>
    </View>
  </View>;
}
