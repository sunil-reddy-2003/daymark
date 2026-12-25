import React, { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Check, Info, Undo2 } from "lucide-react-native";
import { useAuth } from "../context/AuthContext";
import {
  getPasswordChecks,
  validateEmail,
  validatePassword,
} from "../services/authService";
import {
  FROSTED_CARD_STYLE,
  LabeledInput,
  PasswordInput,
  PrimaryButton,
  StatusBanner,
} from "./AuthFormFields";

interface SignUpViewProps {
  onSuccess: () => void;
  onGoToSignIn: () => void;
  onBack: () => void;
}

export default function SignUpView({ onSuccess, onGoToSignIn, onBack }: SignUpViewProps) {
  const { signUp, isRemoteAuth } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const passwordChecks = getPasswordChecks(password);

  const handleSignUp = async () => {
    if (submitting) return;
    setError(null);
    setSuccessMessage(null);

    if (fullName.trim().length < 2) {
      setError("Enter your full name (at least 2 characters).");
      return;
    }
    const emailErr = validateEmail(email);
    if (emailErr) {
      setError(emailErr);
      return;
    }
    const passwordErr = validatePassword(password);
    if (passwordErr) {
      setError(passwordErr);
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const parts = fullName.trim().split(/\s+/).filter(Boolean);
      const first = parts[0] ?? "";
      const last = parts.slice(1).join(" ");
      const result = await signUp(first, last, email, password);
      if (!result.ok) {
        setError(result.error ?? "Unable to create your account.");
        return;
      }
      setSuccessMessage("Account created. Opening your space...");
      onSuccess();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      className="flex-1"
      contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120, paddingTop: 4 }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <Pressable
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel="Go back"
        className="mb-4 flex-row items-center gap-2 self-start rounded-full px-3 py-2 active:opacity-75"
        style={FROSTED_CARD_STYLE}
      >
        <Undo2 size={16} color="#121212" strokeWidth={2.2} />
        <Text className="text-[12px] font-bold" style={{ color: "#121212" }}>
          Back
        </Text>
      </Pressable>

      <View className="rounded-[24px] p-5" style={FROSTED_CARD_STYLE}>
        <Text className="text-[22px] font-extrabold tracking-tight" style={{ color: "#121212" }}>
          Sign up
        </Text>
        <Text className="mb-4 mt-1 text-[13px] leading-5" style={{ color: "#50605a" }}>
          Keep your tasks, goals, and preferences neatly scoped to your account.
        </Text>

        {!isRemoteAuth ? (
          <View
            className="mb-4 flex-row items-start gap-2 rounded-2xl px-3 py-2.5"
            style={{ backgroundColor: "rgba(185, 202, 190, 0.45)", borderWidth: 1, borderColor: "#81938a" }}
          >
            <Info size={14} color="#2d2e2b" strokeWidth={2} style={{ marginTop: 2 }} />
            <Text className="flex-1 text-[11px] leading-4" style={{ color: "#2d2e2b" }}>
              Local mode: Accounts are created in memory only until the backend API is connected.
            </Text>
          </View>
        ) : null}

        {error ? <StatusBanner tone="error" message={error} /> : null}
        {successMessage ? <StatusBanner tone="success" message={successMessage} /> : null}

        <LabeledInput
          label="Full name"
          value={fullName}
          onChangeText={(value) => { setFullName(value); setError(null); }}
          placeholder="Your name"
          autoCapitalize="words"
          autoComplete="name"
          editable={!submitting}
          maxLength={60}
        />

        <LabeledInput
          label="Email address"
          value={email}
          onChangeText={(value) => { setEmail(value); setError(null); }}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoComplete="email"
          editable={!submitting}
        />

        <PasswordInput
          label="Password"
          value={password}
          onChangeText={(value) => { setPassword(value); setError(null); }}
          placeholder="Create a strong password"
          editable={!submitting}
        />

        <View className="mb-3.5 flex-row flex-wrap gap-2">
          {passwordChecks.map((check) => (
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
          label="Confirm password"
          value={confirmPassword}
          onChangeText={(value) => { setConfirmPassword(value); setError(null); }}
          placeholder="Re-enter your password"
          error={
            confirmPassword.length > 0 && confirmPassword !== password
              ? "Passwords do not match."
              : null
          }
          editable={!submitting}
        />

        <PrimaryButton
          label="Sign up"
          onPress={() => void handleSignUp()}
          loading={submitting}
        />

        <View className="mt-5 flex-row items-center justify-center gap-1.5">
          <Text className="text-[13px]" style={{ color: "#50605a" }}>
            Already have an account?
          </Text>
          <Pressable
            onPress={onGoToSignIn}
            accessibilityRole="button"
            accessibilityLabel="Sign in"
            className="py-1 active:opacity-70"
          >
            <Text className="text-[13px] font-extrabold" style={{ color: "#121212" }}>
              Sign in
            </Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}
