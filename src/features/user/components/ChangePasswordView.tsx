import React, { useCallback, useEffect, useRef, useState } from "react";
import { useTheme } from "../../../theme/useTheme";
import { Pressable, ScrollView, Text, View } from "react-native";
import { AlertCircle, Undo2 } from "lucide-react-native";
import { useAuth } from "../context/AuthContext";
import { validatePassword } from "../services/authService";
import {
  PasswordInput,
  PasswordStrengthMeter,
  PrimaryButton,
} from "./AuthFormFields";

interface ChangePasswordViewProps {
  onBack: () => void;
  onOpenSignIn: () => void;
  onSaveSuccess?: (message: string) => void;
}

export default function ChangePasswordView({
  onBack,
  onOpenSignIn,
  onSaveSuccess,
}: ChangePasswordViewProps) {
  const theme = useTheme();
  const { status, changePassword } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPasswordFocused, setNewPasswordFocused] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showErrorToast = useCallback((message: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setErrorToast(message);
    toastTimerRef.current = setTimeout(() => {
      setErrorToast(null);
      toastTimerRef.current = null;
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const clearError = () => {
    if (errorToast) setErrorToast(null);
  };

  const handleSubmit = async () => {
    if (submitting) return;
    setErrorToast(null);

    if (!currentPassword) {
      showErrorToast("Enter your current password.");
      return;
    }
    const err = validatePassword(newPassword);
    if (err) {
      setNewPasswordFocused(true);
      showErrorToast(err);
      return;
    }
    if (newPassword !== confirmPassword) {
      showErrorToast("New passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await changePassword(currentPassword, newPassword);
      if (!result.ok) {
        showErrorToast(result.error ?? "Unable to update password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setNewPasswordFocused(false);
      if (onSaveSuccess) {
        onSaveSuccess("Password updated successfully");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View className="flex-1">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120, paddingTop: 12 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Top Bar: Bare back arrow */}
        <View className="mb-3 flex-row items-center">
          <Pressable
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Back to profile"
            className="h-10 w-10 items-center justify-center active:opacity-60"
          >
            <Undo2 size={21} color="#121212" strokeWidth={2.2} />
          </Pressable>
        </View>

        {/* Modern Minimal Header */}
        <View className="mb-6 items-center">
          <Text className="text-[26px] font-extrabold tracking-tight" style={{ color: "#121212" }}>
            Change Password
          </Text>
          <Text className="mt-1 text-[13px]" style={{ color: theme.muted }}>
            Keep your account secure.
          </Text>
        </View>

        <View className="rounded-[24px] p-5" style={theme.frostedCard}>
          {status !== "authenticated" ? (
            <View className="items-center py-4">
              <Text className="text-center text-[15px] font-bold" style={{ color: "#121212" }}>
                Sign in required
              </Text>
              <Text className="mb-5 mt-1.5 text-center text-[13px] leading-5" style={{ color: theme.muted }}>
                Sign in to manage or update your password.
              </Text>
              <View className="w-full">
                <PrimaryButton label="Sign In / Sign Up" onPress={onOpenSignIn} />
              </View>
            </View>
          ) : (
            <>
              <PasswordInput
                label="Current Password"
                value={currentPassword}
                onChangeText={(value) => { setCurrentPassword(value); clearError(); }}
                placeholder="Enter current password"
                editable={!submitting}
              />

              <PasswordInput
                label="New Password"
                value={newPassword}
                onChangeText={(value) => { setNewPassword(value); clearError(); }}
                placeholder="Enter new password"
                editable={!submitting}
                onFocus={() => setNewPasswordFocused(true)}
                onBlur={() => setNewPasswordFocused(false)}
              />

              {newPasswordFocused ? (
                <PasswordStrengthMeter password={newPassword} />
              ) : (
                <Text className="mb-4 -mt-1.5 text-[11px]" style={{ color: theme.muted }}>
                  Must be at least 8 characters.
                </Text>
              )}

              <PasswordInput
                label="Confirm Password"
                value={confirmPassword}
                onChangeText={(value) => { setConfirmPassword(value); clearError(); }}
                placeholder="Re-enter new password"
                error={
                  confirmPassword.length > 0 && confirmPassword !== newPassword
                    ? "Passwords do not match."
                    : null
                }
                editable={!submitting}
              />

              <View className="mt-1">
                <PrimaryButton
                  label="Update Password"
                  onPress={() => void handleSubmit()}
                  loading={submitting}
                />
              </View>
            </>
          )}
        </View>
      </ScrollView>

      {errorToast ? (
        <View
          pointerEvents="none"
          className="absolute left-5 right-5 flex-row items-center gap-2.5 rounded-2xl px-4 py-3.5"
          style={{
            bottom: 108,
            backgroundColor: theme.charcoal,
            shadowColor: "#121212",
            shadowOpacity: 0.2,
            shadowRadius: 10,
            shadowOffset: { width: 0, height: 4 },
            elevation: 6,
          }}
        >
          <AlertCircle size={17} color="#D94B43" strokeWidth={2.4} />
          <Text className="flex-1 text-[13px] font-semibold" style={{ color: theme.surface }}>
            {errorToast}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
