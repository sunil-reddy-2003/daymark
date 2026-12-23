import React, { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { ArrowLeft, Check } from "lucide-react-native";
import { useAuth } from "../context/AuthContext";
import { getPasswordChecks, validatePassword } from "../services/authService";
import {
  FROSTED_CARD_STYLE,
  PasswordInput,
  PrimaryButton,
  StatusBanner,
} from "./AuthFormFields";

interface ChangePasswordViewProps {
  onBack: () => void;
  onOpenSignIn: () => void;
}

export default function ChangePasswordView({
  onBack,
  onOpenSignIn,
}: ChangePasswordViewProps) {
  const { status, changePassword } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "error" | "success"; message: string } | null>(
    null,
  );

  const checks = getPasswordChecks(newPassword);

  const handleSubmit = async () => {
    if (submitting) return;
    setFeedback(null);

    if (!currentPassword) {
      setFeedback({ tone: "error", message: "Enter your current password." });
      return;
    }
    const err = validatePassword(newPassword);
    if (err) {
      setFeedback({ tone: "error", message: err });
      return;
    }
    if (newPassword !== confirmPassword) {
      setFeedback({ tone: "error", message: "New passwords do not match." });
      return;
    }

    setSubmitting(true);
    try {
      const result = await changePassword(currentPassword, newPassword);
      if (!result.ok) {
        setFeedback({ tone: "error", message: result.error ?? "Unable to update password." });
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setFeedback({ tone: "success", message: result.data ?? "Password updated." });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      className="flex-1"
      contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120, paddingTop: 12 }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View className="mb-5 flex-row items-center gap-3">
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Back to profile"
          className="h-10 w-10 items-center justify-center rounded-full active:opacity-75"
          style={FROSTED_CARD_STYLE}
        >
          <ArrowLeft size={19} color="#121212" strokeWidth={2.2} />
        </Pressable>
        <Text className="text-[21px] font-extrabold tracking-tight" style={{ color: "#121212" }}>
          Change password
        </Text>
      </View>

      <View className="rounded-[26px] p-5" style={FROSTED_CARD_STYLE}>
        {status !== "authenticated" ? (
          <View className="items-center py-4">
            <Text className="text-center text-[15px] font-bold" style={{ color: "#121212" }}>
              Sign in required
            </Text>
            <Text className="mb-5 mt-1.5 text-center text-[13px] leading-5" style={{ color: "#50605a" }}>
              Sign in to your account to manage or update your password.
            </Text>
            <View className="w-full">
              <PrimaryButton label="Sign in / Create account" onPress={onOpenSignIn} />
            </View>
          </View>
        ) : (
          <>
            {feedback ? <StatusBanner tone={feedback.tone} message={feedback.message} /> : null}

            <PasswordInput
              label="Current password"
              value={currentPassword}
              onChangeText={(value) => { setCurrentPassword(value); setFeedback(null); }}
              placeholder="Enter current password"
              editable={!submitting}
            />

            <PasswordInput
              label="New password"
              value={newPassword}
              onChangeText={(value) => { setNewPassword(value); setFeedback(null); }}
              placeholder="Enter new password"
              editable={!submitting}
            />

            <View className="mb-3.5 flex-row flex-wrap gap-2">
              {checks.map((check) => (
                <View
                  key={check.label}
                  className="flex-row items-center gap-1 rounded-full px-2.5 py-1"
                  style={{
                    backgroundColor: check.passed ? "#b9cabe" : "rgba(235, 241, 237, 0.5)",
                    borderWidth: 1,
                    borderColor: check.passed ? "#2d2e2b" : "#81938a",
                  }}
                >
                  {check.passed ? <Check size={11} color="#121212" strokeWidth={2.6} /> : null}
                  <Text
                    className="text-[11px] font-semibold"
                    style={{ color: check.passed ? "#121212" : "#50605a" }}
                  >
                    {check.label}
                  </Text>
                </View>
              ))}
            </View>

            <PasswordInput
              label="Confirm new password"
              value={confirmPassword}
              onChangeText={(value) => { setConfirmPassword(value); setFeedback(null); }}
              placeholder="Re-enter new password"
              error={
                confirmPassword.length > 0 && confirmPassword !== newPassword
                  ? "Passwords do not match."
                  : null
              }
              editable={!submitting}
            />

            <PrimaryButton
              label="Update password"
              onPress={() => void handleSubmit()}
              loading={submitting}
            />
          </>
        )}
      </View>
    </ScrollView>
  );
}
