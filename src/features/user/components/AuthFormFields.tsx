import React, { useState } from "react";
import { ActivityIndicator, Image, Pressable, Text, TextInput, View } from "react-native";
import { AlertCircle, CheckCircle2, Eye, EyeOff } from "lucide-react-native";
import { AVATAR_PRESETS, AvatarPresetId } from "../types/user";

export const FROSTED_CARD_STYLE = {
  backgroundColor: "rgba(235, 241, 237, 0.48)",
  borderWidth: 1,
  borderColor: "rgba(235, 241, 237, 0.85)",
} as const;

export const INPUT_STYLE = {
  backgroundColor: "#ebf1ed",
  borderWidth: 1,
  borderColor: "#81938a",
  color: "#121212",
} as const;

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "DM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function getAvatarPreset(presetId?: AvatarPresetId) {
  return AVATAR_PRESETS.find((preset) => preset.id === presetId) ?? AVATAR_PRESETS[0];
}

export function UserAvatar({
  fullName,
  presetId,
  avatarUri,
  size = 64,
}: {
  fullName: string;
  presetId?: AvatarPresetId;
  avatarUri?: string | null;
  size?: number;
}) {
  const preset = getAvatarPreset(presetId);
  return (
    <View
      className="items-center justify-center overflow-hidden rounded-full"
      style={{
        width: size,
        height: size,
        backgroundColor: preset.backgroundColor,
        borderWidth: 2,
        borderColor: "rgba(235, 241, 237, 0.9)",
      }}
    >
      {avatarUri ? (
        <Image
          source={{ uri: avatarUri }}
          style={{ width: size, height: size, borderRadius: size / 2 }}
          resizeMode="cover"
          accessibilityLabel={`${fullName} profile photo`}
        />
      ) : (
        <Text
          className="font-extrabold tracking-wide"
          style={{
            color: preset.foregroundColor,
            fontSize: Math.round(size * 0.36),
          }}
        >
          {getInitials(fullName)}
        </Text>
      )}
    </View>
  );
}

export function LabeledInput({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = "default",
  autoCapitalize = "none",
  autoComplete,
  error,
  editable = true,
  maxLength = 120,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  keyboardType?: "default" | "email-address";
  autoCapitalize?: "none" | "words" | "sentences";
  autoComplete?: "name" | "email" | "off";
  error?: string | null;
  editable?: boolean;
  maxLength?: number;
}) {
  return (
    <View className="mb-3.5">
      <Text className="mb-1.5 text-[12px] font-bold" style={{ color: "#2d2e2b" }}>
        {label}
      </Text>
      <TextInput
        className="min-h-[48px] rounded-2xl px-4 py-3 text-[14px]"
        style={[
          INPUT_STYLE,
          !editable ? { opacity: 0.65 } : null,
          error ? { borderColor: "#2d2e2b", borderWidth: 1.5 } : null,
        ]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#50605a"
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoComplete={autoComplete}
        editable={editable}
        maxLength={maxLength}
        accessibilityLabel={label}
      />
      {error ? (
        <Text className="mt-1 text-[11px] font-semibold" style={{ color: "#2d2e2b" }}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export function PasswordInput({
  label,
  value,
  onChangeText,
  placeholder,
  error,
  editable = true,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  error?: string | null;
  editable?: boolean;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <View className="mb-3.5">
      <Text className="mb-1.5 text-[12px] font-bold" style={{ color: "#2d2e2b" }}>
        {label}
      </Text>
      <View
        className="min-h-[48px] flex-row items-center rounded-2xl pl-4 pr-2"
        style={[
          INPUT_STYLE,
          !editable ? { opacity: 0.65 } : null,
          error ? { borderColor: "#2d2e2b", borderWidth: 1.5 } : null,
        ]}
      >
        <TextInput
          className="flex-1 py-3 text-[14px]"
          style={{ color: "#121212" }}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#50605a"
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          editable={editable}
          accessibilityLabel={label}
        />
        <Pressable
          onPress={() => setVisible((prev) => !prev)}
          accessibilityRole="button"
          accessibilityLabel={visible ? `Hide ${label}` : `Show ${label}`}
          className="h-9 w-9 items-center justify-center rounded-xl active:opacity-70"
        >
          {visible ? (
            <EyeOff size={18} color="#50605a" strokeWidth={2} />
          ) : (
            <Eye size={18} color="#50605a" strokeWidth={2} />
          )}
        </Pressable>
      </View>
      {error ? (
        <Text className="mt-1 text-[11px] font-semibold" style={{ color: "#2d2e2b" }}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export function StatusBanner({
  tone,
  message,
}: {
  tone: "error" | "success" | "info";
  message: string;
}) {
  const isError = tone === "error";
  const isSuccess = tone === "success";
  return (
    <View
      className="mb-3.5 flex-row items-start gap-2.5 rounded-2xl px-3.5 py-3"
      style={{
        backgroundColor: isError
          ? "rgba(45, 46, 43, 0.12)"
          : isSuccess
            ? "rgba(185, 202, 190, 0.55)"
            : "rgba(235, 241, 237, 0.65)",
        borderWidth: 1,
        borderColor: isError ? "#2d2e2b" : "#81938a",
      }}
    >
      {isSuccess ? (
        <CheckCircle2 size={16} color="#121212" strokeWidth={2.2} style={{ marginTop: 1 }} />
      ) : (
        <AlertCircle size={16} color="#2d2e2b" strokeWidth={2.2} style={{ marginTop: 1 }} />
      )}
      <Text className="flex-1 text-[12px] font-semibold leading-4" style={{ color: "#121212" }}>
        {message}
      </Text>
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  loading = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  const isInactive = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={isInactive}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="min-h-[50px] items-center justify-center rounded-2xl px-5 py-3 active:opacity-85"
      style={{ backgroundColor: isInactive ? "#81938a" : "#2d2e2b" }}
    >
      {loading ? (
        <ActivityIndicator color="#ebf1ed" size="small" />
      ) : (
        <Text className="text-[14px] font-extrabold" style={{ color: "#ebf1ed" }}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}
