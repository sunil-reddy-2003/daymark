import React, { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, Text, TextInput, View } from "react-native";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { AlertCircle, Check, CheckCircle2, Eye, EyeOff } from "lucide-react-native";
import { getPasswordChecks, getPasswordStrength } from "../services/authService";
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

export function FloatingLabel({
  label,
  floated,
  left = 16,
}: {
  label: string;
  floated: boolean;
  left?: number;
}) {
  const progress = useSharedValue(floated ? 1 : 0);

  useEffect(() => {
    progress.set(
      withTiming(floated ? 1 : 0, {
        duration: 180,
        easing: Easing.out(Easing.cubic),
      }),
    );
  }, [floated, progress]);

  const labelStyle = useAnimatedStyle(() => ({
    top: interpolate(progress.value, [0, 1], [18, 8]),
    fontSize: interpolate(progress.value, [0, 1], [14, 11]),
  }));

  return (
    <Animated.Text
      pointerEvents="none"
      numberOfLines={1}
      style={[
        {
          position: "absolute",
          left,
          right: 16,
          color: "#50605a",
          fontWeight: floated ? "600" : "400",
        },
        labelStyle,
      ]}
    >
      {label}
    </Animated.Text>
  );
}

export function LabeledInput({
  label,
  value,
  onChangeText,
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
  placeholder?: string;
  keyboardType?: "default" | "email-address" | "phone-pad" | "numbers-and-punctuation";
  autoCapitalize?: "none" | "words" | "sentences";
  autoComplete?: "name" | "email" | "tel" | "off";
  error?: string | null;
  editable?: boolean;
  maxLength?: number;
}) {
  const [focused, setFocused] = useState(false);
  const floated = focused || value.length > 0;

  return (
    <View className="mb-3.5">
      <View
        className="relative justify-center rounded-2xl"
        style={[
          INPUT_STYLE,
          { height: 56 },
          !editable ? { opacity: 0.65 } : null,
          focused || error ? { borderColor: "#2d2e2b", borderWidth: 1.5 } : null,
        ]}
      >
        <FloatingLabel label={label} floated={floated} />
        <TextInput
          className="h-full px-4 text-[14px]"
          style={{
            color: "#121212",
            paddingTop: 22,
            paddingBottom: 6,
          }}
          value={value}
          onChangeText={onChangeText}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoComplete={autoComplete}
          editable={editable}
          maxLength={maxLength}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          accessibilityLabel={label}
        />
      </View>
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
  error,
  editable = true,
  onFocus,
  onBlur,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  error?: string | null;
  editable?: boolean;
  onFocus?: () => void;
  onBlur?: () => void;
}) {
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  const floated = focused || value.length > 0;

  return (
    <View className="mb-3.5">
      <View
        className="relative flex-row items-center rounded-2xl pr-2"
        style={[
          INPUT_STYLE,
          { height: 56 },
          !editable ? { opacity: 0.65 } : null,
          focused || error ? { borderColor: "#2d2e2b", borderWidth: 1.5 } : null,
        ]}
      >
        <FloatingLabel label={label} floated={floated} />
        <TextInput
          className="h-full flex-1 pl-4 pr-2 text-[14px]"
          style={{
            color: "#121212",
            paddingTop: 22,
            paddingBottom: 6,
          }}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          editable={editable}
          onFocus={() => {
            setFocused(true);
            onFocus?.();
          }}
          onBlur={() => {
            setFocused(false);
            onBlur?.();
          }}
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

export function PasswordStrengthMeter({ password }: { password: string }) {
  const passwordChecks = getPasswordChecks(password);
  const passwordStrength = getPasswordStrength(password);

  const strengthProgress = useSharedValue(passwordStrength.fraction);
  useEffect(() => {
    strengthProgress.value = withTiming(passwordStrength.fraction, {
      duration: 220,
      easing: Easing.out(Easing.cubic),
    });
  }, [passwordStrength.fraction, strengthProgress]);

  const strengthBarStyle = useAnimatedStyle(() => ({
    width: `${strengthProgress.value * 100}%`,
  }));

  return (
    <View
      className="mb-4 rounded-2xl p-3.5"
      style={{
        backgroundColor: "rgba(235, 241, 237, 0.85)",
        borderWidth: 1,
        borderColor: "rgba(129, 147, 138, 0.45)",
      }}
    >
      <View className="mb-2 flex-row items-center justify-between">
        <Text className="text-[11.5px] font-semibold" style={{ color: "#50605a" }}>
          Password strength
        </Text>
        <Text className="text-[11.5px] font-extrabold" style={{ color: "#121212" }}>
          {password ? passwordStrength.label : "Enter password"}
        </Text>
      </View>

      <View
        className="mb-3 h-1.5 w-full overflow-hidden rounded-full"
        style={{ backgroundColor: "rgba(129, 147, 138, 0.35)" }}
      >
        <Animated.View
          className="h-full rounded-full"
          style={[{ backgroundColor: passwordStrength.color }, strengthBarStyle]}
        />
      </View>

      <View className="gap-2">
        {passwordChecks.map((check) => (
          <View key={check.label} className="flex-row items-center gap-2.5">
            <View
              className="h-[18px] w-[18px] items-center justify-center rounded-full"
              style={{
                backgroundColor: check.passed ? "#2E9E5B" : "transparent",
                borderWidth: check.passed ? 0 : 1.5,
                borderColor: "#81938a",
              }}
            >
              {check.passed ? <Check size={11} color="#ebf1ed" strokeWidth={3} /> : null}
            </View>
            <Text
              className="text-[12px] font-medium"
              style={{ color: check.passed ? "#121212" : "#50605a" }}
            >
              {check.label}
            </Text>
          </View>
        ))}
      </View>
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
