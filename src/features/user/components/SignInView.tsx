import React, { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { ArrowLeft, Info } from "lucide-react-native";
import { useAuth } from "../context/AuthContext";
import { validateEmail } from "../services/authService";
import {
  FROSTED_CARD_STYLE,
  LabeledInput,
  PasswordInput,
  PrimaryButton,
  StatusBanner,
} from "./AuthFormFields";

interface SignInViewProps {
  onSuccess: () => void;
  onGoToSignUp: () => void;
  onBack: () => void;
}

export default function SignInView({ onSuccess, onGoToSignUp, onBack }: SignInViewProps) {
  const { signIn, requestPasswordReset, isRemoteAuth } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [forgotMode, setForgotMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const handleSignIn = async () => {
    if (submitting) return;
    setError(null);
    setInfoMessage(null);

    const emailErr = validateEmail(email);
    if (emailErr) {
      setError(emailErr);
      return;
    }
    if (!password) {
      setError("Enter your password.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await signIn(email, password);
      if (!result.ok) {
        setError(result.error ?? "Unable to sign in.");
        return;
      }
      onSuccess();
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    if (submitting) return;
    setError(null);
    setInfoMessage(null);

    const emailErr = validateEmail(email);
    if (emailErr) {
      setError(emailErr);
      return;
    }

    setSubmitting(true);
    try {
      const result = await requestPasswordReset(email);
      if (!result.ok) {
        setError(result.error ?? "Unable to process password reset.");
        return;
      }
      setInfoMessage(result.data ?? "Reset instructions requested.");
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
        onPress={forgotMode ? () => { setForgotMode(false); setError(null); setInfoMessage(null); } : onBack}
        accessibilityRole="button"
        accessibilityLabel="Go back"
        className="mb-4 flex-row items-center gap-2 self-start rounded-full px-3 py-2 active:opacity-75"
        style={FROSTED_CARD_STYLE}
      >
        <ArrowLeft size={16} color="#121212" strokeWidth={2.2} />
        <Text className="text-[12px] font-bold" style={{ color: "#121212" }}>
          {forgotMode ? "Back to sign in" : "Back"}
        </Text>
      </Pressable>

      <View className="rounded-[24px] p-5" style={FROSTED_CARD_STYLE}>
        <Text className="text-[22px] font-extrabold tracking-tight" style={{ color: "#121212" }}>
          {forgotMode ? "Reset password" : "Welcome back"}
        </Text>
        <Text className="mb-4 mt-1 text-[13px] leading-5" style={{ color: "#50605a" }}>
          {forgotMode
            ? "Enter the email linked to your Daymark account."
            : "Sign in to access your tasks, goals, and preferences."}
        </Text>

        {!isRemoteAuth ? (
          <View
            className="mb-4 flex-row items-start gap-2 rounded-2xl px-3 py-2.5"
            style={{ backgroundColor: "rgba(185, 202, 190, 0.45)", borderWidth: 1, borderColor: "#81938a" }}
          >
            <Info size={14} color="#2d2e2b" strokeWidth={2} style={{ marginTop: 2 }} />
            <Text className="flex-1 text-[11px] leading-4" style={{ color: "#2d2e2b" }}>
              Local mode: No backend API is configured yet. Accounts stay isolated in-memory for this session.
            </Text>
          </View>
        ) : null}

        {error ? <StatusBanner tone="error" message={error} /> : null}
        {infoMessage ? <StatusBanner tone="success" message={infoMessage} /> : null}

        <LabeledInput
          label="Email address"
          value={email}
          onChangeText={(value) => { setEmail(value); setError(null); }}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoComplete="email"
          editable={!submitting}
        />

        {!forgotMode ? (
          <>
            <PasswordInput
              label="Password"
              value={password}
              onChangeText={(value) => { setPassword(value); setError(null); }}
              placeholder="Enter your password"
              editable={!submitting}
            />
            <Pressable
              onPress={() => { setForgotMode(true); setError(null); setInfoMessage(null); }}
              accessibilityRole="button"
              accessibilityLabel="Forgot password"
              className="mb-4 self-end py-1 active:opacity-70"
            >
              <Text className="text-[12px] font-bold" style={{ color: "#2d2e2b" }}>
                Forgot password?
              </Text>
            </Pressable>
            <PrimaryButton label="Sign in" onPress={() => void handleSignIn()} loading={submitting} />
          </>
        ) : (
          <PrimaryButton
            label="Send reset link"
            onPress={() => void handleForgotPassword()}
            loading={submitting}
          />
        )}

        {!forgotMode ? (
          <View className="mt-5 flex-row items-center justify-center gap-1.5">
            <Text className="text-[13px]" style={{ color: "#50605a" }}>
              New to Daymark?
            </Text>
            <Pressable
              onPress={onGoToSignUp}
              accessibilityRole="button"
              accessibilityLabel="Create an account"
              className="py-1 active:opacity-70"
            >
              <Text className="text-[13px] font-extrabold" style={{ color: "#121212" }}>
                Create account
              </Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      <Pressable
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel="Continue as guest"
        className="mt-4 items-center py-2.5 active:opacity-70"
      >
        <Text className="text-[13px] font-bold" style={{ color: "#2d2e2b" }}>
          Continue as guest
        </Text>
      </Pressable>
    </ScrollView>
  );
}
