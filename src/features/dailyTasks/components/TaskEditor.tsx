import React, { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, Text, TextInput, View } from "react-native";

interface TaskEditorProps {
  visible: boolean;
  initialTitle: string;
  onCancel: () => void;
  onSave: (title: string) => void;
}

export default function TaskEditor({ visible, initialTitle, onCancel, onSave }: TaskEditorProps) {
  const [title, setTitle] = useState(initialTitle);
  const save = () => {
    const clean = title.trim();
    if (!clean) return;
    onSave(clean);
    setTitle("");
  };
  const cancel = () => { setTitle(""); onCancel(); };

  return <Modal visible={visible} transparent animationType="fade" onRequestClose={cancel}>
    <KeyboardAvoidingView className="flex-1 items-center justify-center bg-emerald/45 px-6" behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View className="w-full rounded-[26px] border border-line bg-white p-6 shadow-2xl">
        <Text className="text-[21px] font-extrabold tracking-tight text-emerald">{initialTitle ? "Edit task" : "New task"}</Text>
        <Text className="mb-5 mt-1 text-[13px] text-muted">Keep it simple and actionable.</Text>
        <TextInput className="rounded-2xl border border-line bg-[#FAFBF9] px-4 py-3.5 text-[15px] text-emerald" placeholder="What would you like to do?" placeholderTextColor="#96A3A2" value={title} onChangeText={setTitle} maxLength={1000} multiline textAlignVertical="top" style={{ minHeight: 84, maxHeight: 190 }} autoFocus />
        <Text className="mt-1.5 text-right text-[11px] text-muted">{title.length}/1000</Text>
        <View className="mt-6 flex-row justify-end gap-2.5">
          <Pressable className="rounded-xl bg-canvas px-4 py-3 active:opacity-70" onPress={cancel}><Text className="text-[13px] font-bold text-emerald">Cancel</Text></Pressable>
          <Pressable className={`rounded-xl px-5 py-3 ${title.trim() ? "bg-emerald active:opacity-80" : "bg-emerald/40"}`} onPress={save} disabled={!title.trim()}><Text className="text-[13px] font-bold text-leaf">Save task</Text></Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}
