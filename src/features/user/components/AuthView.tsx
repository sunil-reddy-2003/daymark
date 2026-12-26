import { hexToRgba } from "../../../theme/themes";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTheme } from "../../../theme/useTheme";
import { LayoutChangeEvent, Pressable, ScrollView, Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { AlertCircle, Undo2, UserRound } from "lucide-react-native";
import { useAuth } from "../context/AuthContext";
import {
  validateEmail,
  validatePassword,
} from "../services/authService";
import {
  LabeledInput,
  PasswordInput,
  PasswordStrengthMeter,
  PrimaryButton,
  StatusBanner,
} from "./AuthFormFields";

export type AuthMode = "sign_in" | "sign_up";

interface AuthViewProps {
  mode: AuthMode;
  onModeChange: (mode: AuthMode) => void;
  onSuccess: (message: string) => void;
  onBack: () => void;
}

const SEGMENT_PADDING = 4;

export default function AuthView({ mode, onModeChange, onSuccess, onBack }: AuthViewProps) {
  const theme = useTheme();
  const { signIn, signUp, requestPasswordReset } = useAuth();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showError = useCallback((message: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setError(message);
    toastTimerRef.current = setTimeout(() => {
      setError(null);
      toastTimerRef.current = null;
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const [switchWidth, setSwitchWidth] = useState(0);
  const pillIndex = useSharedValue(mode === "sign_up" ? 1 : 0);

  useEffect(() => {
    pillIndex.value = withSpring(mode === "sign_up" ? 1 : 0, {
      damping: 26,
      stiffness: 340,
      mass: 0.7,
    });
  }, [mode, pillIndex]);

  const handleSwitchLayout = (event: LayoutChangeEvent) => {
    setSwitchWidth(event.nativeEvent.layout.width);
  };

  const tabWidth = switchWidth > 0 ? (switchWidth - SEGMENT_PADDING * 2) / 2 : 0;

  const pillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pillIndex.value * tabWidth }],
  }));

  const isSignUp = mode === "sign_up";
  const glowSurfaceStyle = useMemo(
    () => ({
      ...theme.frostedCard,
      borderWidth: 1,
      borderColor: "rgba(255, 255, 255, 0.85)",
      shadowColor: "#ffffff",
      shadowOpacity: 0.45,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 0 },
    }),
    [theme.frostedCard],
  );

  const switchMode = useCallback((nextMode: AuthMode) => {
    setError(null);
    setInfoMessage(null);
    setForgotMode(false);
    setPasswordFocused(false);
    setConfirmPassword("");
    onModeChange(nextMode);
  }, [onModeChange]);

  const swipeX = useSharedValue(0);
  const swipeTriggered = useSharedValue(false);

  const authSwipeGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!forgotMode)
        .activeOffsetX([-14, 14])
        .failOffsetY([-14, 14])
        .onBegin(() => {
          swipeTriggered.set(false);
        })
        .onUpdate((event) => {
          const resisted = event.translationX * 0.35;
          swipeX.set(Math.max(-48, Math.min(48, resisted)));
        })
        .onEnd((event) => {
          const isQuickFlick = Math.abs(event.velocityX) > 280;
          const isDrag = Math.abs(event.translationX) > 42;
          if (isQuickFlick || isDrag) {
            const swipingRight = (isQuickFlick ? event.velocityX : event.translationX) > 0;
            if (swipingRight && mode === "sign_in") {
              swipeTriggered.set(true);
              swipeX.set(-36);
              swipeX.set(withSpring(0, { damping: 24, stiffness: 320, mass: 0.7 }));
              runOnJS(switchMode)("sign_up");
              return;
            }
            if (!swipingRight && mode === "sign_up") {
              swipeTriggered.set(true);
              swipeX.set(36);
              swipeX.set(withSpring(0, { damping: 24, stiffness: 320, mass: 0.7 }));
              runOnJS(switchMode)("sign_in");
              return;
            }
          }
          swipeX.set(withSpring(0, { damping: 24, stiffness: 320, mass: 0.7 }));
        })
        .onFinalize(() => {
          if (!swipeTriggered.get()) {
            swipeX.set(withSpring(0, { damping: 24, stiffness: 320, mass: 0.7 }));
          }
        }),
    [forgotMode, mode, swipeTriggered, swipeX, switchMode],
  );

  const swipeContentStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: swipeX.value }],
    opacity: 1 - Math.min(0.2, Math.abs(swipeX.value) / 240),
  }));

  const handleGooglePress = () => {
    setError(null);
    setInfoMessage("Google sign-in requires OAuth setup on the backend.");
  };

  const handleSignIn = async () => {
    if (submitting) return;
    setError(null);
    setInfoMessage(null);

    const emailErr = validateEmail(email);
    if (emailErr) {
      showError(emailErr);
      return;
    }
    if (!password) {
      showError("Enter your password.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await signIn(email, password);
      if (!result.ok) {
        showError(result.error ?? "Invalid email address or password.");
        return;
      }
      onSuccess("Signed in successfully");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignUp = async () => {
    if (submitting) return;
    setError(null);
    setInfoMessage(null);

    if (firstName.trim().length < 2) {
      showError("Enter your first name.");
      return;
    }
    const emailErr = validateEmail(email);
    if (emailErr) {
      showError(emailErr);
      return;
    }
    const passwordErr = validatePassword(password);
    if (passwordErr) {
      setPasswordFocused(true);
      showError(passwordErr);
      return;
    }
    if (password !== confirmPassword) {
      showError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await signUp(firstName.trim(), lastName.trim(), email, password);
      if (!result.ok) {
        showError(result.error ?? "Unable to sign up.");
        return;
      }
      onSuccess("Account created successfully");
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
      showError(emailErr);
      return;
    }

    setSubmitting(true);
    try {
      const result = await requestPasswordReset(email);
      if (!result.ok) {
        showError(result.error ?? "Unable to send reset link.");
        return;
      }
      setInfoMessage(result.data ?? "Reset instructions requested.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View className="flex-1">
    <GestureDetector gesture={authSwipeGesture}>
    <ScrollView
      className="flex-1"
      contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120, paddingTop: 12 }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {/* Top Bar: Bare back arrow */}
      <View className="mb-3 flex-row items-center">
        <Pressable
          onPress={forgotMode ? () => { setForgotMode(false); setError(null); setInfoMessage(null); } : onBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          className="h-10 w-10 items-center justify-center active:opacity-60"
        >
          <Undo2 size={21} color="#121212" strokeWidth={2.2} />
        </Pressable>
      </View>

      {/* Top Pill Switcher (Sign in | Sign up) */}
      <View
        onLayout={handleSwitchLayout}
        className="relative mb-6 flex-row rounded-full"
        style={{
          ...glowSurfaceStyle,
          padding: SEGMENT_PADDING,
        }}
      >
        {tabWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: "absolute",
                top: SEGMENT_PADDING,
                bottom: SEGMENT_PADDING,
                left: SEGMENT_PADDING,
                width: tabWidth,
                borderRadius: 999,
                backgroundColor: theme.charcoal,
              },
              pillStyle,
            ]}
          />
        ) : null}
        <Pressable
          onPress={() => switchMode("sign_in")}
          accessibilityRole="tab"
          accessibilityState={{ selected: !isSignUp }}
          className="flex-1 items-center justify-center py-2.5"
        >
          <Text
            className="text-[13px] font-extrabold"
            style={{ color: !isSignUp ? theme.surface : theme.charcoal }}
          >
            Sign in
          </Text>
        </Pressable>
        <Pressable
          onPress={() => switchMode("sign_up")}
          accessibilityRole="tab"
          accessibilityState={{ selected: isSignUp }}
          className="flex-1 items-center justify-center py-2.5"
        >
          <Text
            className="text-[13px] font-extrabold"
            style={{ color: isSignUp ? theme.surface : theme.charcoal }}
          >
            Sign up
          </Text>
        </Pressable>
      </View>

      {/* Modern Minimal Header */}
      <Animated.View style={swipeContentStyle}>
      <View className="mb-5 items-center">
        <Text className="text-[26px] font-extrabold tracking-tight" style={{ color: "#121212" }}>
          {forgotMode
            ? "Reset Password"
            : isSignUp
              ? "Sign Up"
              : "Sign In"}
        </Text>
        <Text className="mt-1 text-[13px]" style={{ color: theme.muted }}>
          {forgotMode
            ? "Enter your email address to reset your password."
            : isSignUp
              ? "Create your account to get started."
              : "Welcome back to Dailio."}
        </Text>
      </View>

      {/* Social / Guest quick buttons (Google | Continue as guest) */}
      {!forgotMode ? (
        <>
          <View className="flex-row gap-2.5">
            <Pressable
              onPress={handleGooglePress}
              accessibilityRole="button"
              accessibilityLabel="Continue with Google"
              className="min-h-[48px] flex-1 flex-row items-center justify-center gap-2 rounded-2xl active:opacity-80"
              style={glowSurfaceStyle}
            >
              <GoogleIcon />
              <Text className="text-[13px] font-bold" style={{ color: "#121212" }}>
                Google
              </Text>
            </Pressable>
            <Pressable
              onPress={onBack}
              accessibilityRole="button"
              accessibilityLabel="Continue as guest"
              className="min-h-[48px] flex-1 flex-row items-center justify-center gap-2 rounded-2xl active:opacity-80"
              style={glowSurfaceStyle}
            >
              <UserRound size={16} color="#121212" strokeWidth={2.2} />
              <Text numberOfLines={1} className="text-[13px] font-bold" style={{ color: "#121212" }}>
                Guest
              </Text>
            </Pressable>
          </View>

          <View className="my-5 flex-row items-center gap-3">
            <View className="h-[1px] flex-1" style={{ backgroundColor: hexToRgba(theme.muted, 0.3) }} />
            <Text className="text-[12px] font-semibold" style={{ color: theme.muted }}>
              Or
            </Text>
            <View className="h-[1px] flex-1" style={{ backgroundColor: hexToRgba(theme.muted, 0.3) }} />
          </View>
        </>
      ) : null}

      {infoMessage ? <StatusBanner tone="info" message={infoMessage} /> : null}

      {/* Form Card */}
      <View className="rounded-[24px] p-5" style={glowSurfaceStyle}>
        {isSignUp ? (
          <View className="flex-row gap-2.5">
            <View className="flex-1">
              <LabeledInput
                label="First Name"
                value={firstName}
                onChangeText={(value) => { setFirstName(value); setError(null); }}
                placeholder="eg. John"
                autoCapitalize="words"
                autoComplete="name"
                editable={!submitting}
                maxLength={30}
              />
            </View>
            <View className="flex-1">
              <LabeledInput
                label="Last Name"
                value={lastName}
                onChangeText={(value) => { setLastName(value); setError(null); }}
                placeholder="eg. Francisco"
                autoCapitalize="words"
                editable={!submitting}
                maxLength={30}
              />
            </View>
          </View>
        ) : null}

        <LabeledInput
          label="Email address"
          value={email}
          onChangeText={(value) => { setEmail(value); setError(null); }}
          placeholder="eg. johnfrans@gmail.com"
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
              onFocus={() => setPasswordFocused(true)}
              onBlur={() => setPasswordFocused(false)}
            />

            {/* Password strength meter — visible ONLY when password input is focused during Sign up */}
            {isSignUp && passwordFocused ? (
              <PasswordStrengthMeter password={password} />
            ) : !isSignUp ? (
              <Pressable
                onPress={() => { setForgotMode(true); setError(null); setInfoMessage(null); }}
                accessibilityRole="button"
                accessibilityLabel="Forgot password"
                className="mb-4 self-end py-0.5 active:opacity-70"
              >
                <Text className="text-[12px] font-bold" style={{ color: theme.charcoal }}>
                  Forgot password?
                </Text>
              </Pressable>
            ) : (
              <Text className="mb-3.5 -mt-1.5 text-[11px]" style={{ color: theme.muted }}>
                Must be at least 8 characters.
              </Text>
            )}

            {isSignUp ? (
              <PasswordInput
                label="Re-enter Password"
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
            ) : null}

            <PrimaryButton
              label={isSignUp ? "Sign Up" : "Sign In"}
              onPress={() => void (isSignUp ? handleSignUp() : handleSignIn())}
              loading={submitting}
              glowBorder
            />
          </>
        ) : (
          <PrimaryButton
            label="Send reset link"
            onPress={() => void handleForgotPassword()}
            loading={submitting}
            glowBorder
          />
        )}
      </View>

      {/* Bottom quick switch link */}
      {!forgotMode ? (
        <Pressable
          onPress={() => switchMode(isSignUp ? "sign_in" : "sign_up")}
          accessibilityRole="button"
          accessibilityLabel={isSignUp ? "Already have an account? Sign In" : "Don't have an account? Sign Up"}
          className="mt-5 flex-row items-center justify-center gap-1.5 self-center px-3 py-1.5 active:opacity-70"
        >
          <Text className="text-[13px]" style={{ color: theme.muted }}>
            {isSignUp ? "Already have an account?" : "Don't have an account?"}
          </Text>
          <Text className="text-[13px] font-extrabold" style={{ color: "#121212" }}>
            {isSignUp ? "Sign In" : "Sign Up"}
          </Text>
        </Pressable>
      ) : null}
      </Animated.View>
    </ScrollView>
    </GestureDetector>
    {error ? (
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
          {error}
        </Text>
      </View>
    ) : null}
    </View>
  );
}

function GoogleIcon() {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24">
      <Path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <Path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <Path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <Path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </Svg>
  );
}
