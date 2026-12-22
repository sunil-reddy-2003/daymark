import React, { useState } from "react";
import { Pressable, ScrollView, Switch, Text, View } from "react-native";
import {
  ArrowLeft,
  Bell,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Info,
  Lock,
  Palette,
  ShieldCheck,
} from "lucide-react-native";
import { useAuth } from "../context/AuthContext";
import { isHardwareSecureStorageAvailable } from "../services/secureStorage";
import { AVATAR_PRESETS, AvatarPresetId, UserRoute } from "../types/user";
import {
  FROSTED_CARD_STYLE,
  LabeledInput,
  PrimaryButton,
  StatusBanner,
  UserAvatar,
} from "./AuthFormFields";

interface SettingsSubViewProps {
  route: Exclude<UserRoute, "main" | "sign_in" | "sign_up">;
  onBack: () => void;
  onOpenSignIn: () => void;
}

const TITLES: Record<SettingsSubViewProps["route"], string> = {
  edit_profile: "Edit profile",
  personal_info: "Personal information",
  notifications: "Notifications",
  appearance: "Appearance & themes",
  privacy: "Privacy & security",
  help: "Help & support",
  about: "About Daymark",
};

const FAQ_ITEMS = [
  {
    q: "Where is my data stored right now?",
    a: "Your tasks, goals, and streaks are kept in memory, partitioned per account, while the backend API is pending. They reset when the app process closes.",
  },
  {
    q: "Can I use Daymark without an account?",
    a: "Yes. Guest mode gives you full access to Home, Tasks, Goals, and Streaks without signing in.",
  },
  {
    q: "What happens when I log out?",
    a: "Your active session is cleared and your in-memory view switches back to Guest mode. Logging out never deletes your account or stored data.",
  },
  {
    q: "Why is Diary not active yet?",
    a: "Diary entries are sensitive and intentionally remain unavailable until end-to-end encryption and recovery keys are finalized.",
  },
];

export default function SettingsSubViews({ route, onBack, onOpenSignIn }: SettingsSubViewProps) {
  const { user, status, preferences, updateProfile, updatePreferences, isRemoteAuth } = useAuth();
  const [nameDraft, setNameDraft] = useState(user?.fullName ?? "");
  const [emailDraft, setEmailDraft] = useState(user?.email ?? "");
  const [avatarDraft, setAvatarDraft] = useState<AvatarPresetId>(user?.avatarPreset ?? "sage");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "error" | "success"; message: string } | null>(null);
  const [expandedFaq, setExpandedFaq] = useState<number | null>(0);

  const handleSaveProfile = async () => {
    if (saving || !user) return;
    setFeedback(null);
    setSaving(true);
    try {
      const result = await updateProfile({
        fullName: nameDraft,
        email: emailDraft,
        avatarPreset: avatarDraft,
      });
      if (!result.ok) {
        setFeedback({ tone: "error", message: result.error ?? "Unable to save profile." });
        return;
      }
      setFeedback({ tone: "success", message: "Profile updated." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView
      className="flex-1"
      contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120, paddingTop: 4 }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View className="mb-4 flex-row items-center gap-3">
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Back to User profile"
          className="h-10 w-10 items-center justify-center rounded-full active:opacity-75"
          style={FROSTED_CARD_STYLE}
        >
          <ArrowLeft size={18} color="#121212" strokeWidth={2.2} />
        </Pressable>
        <Text className="text-[20px] font-extrabold tracking-tight" style={{ color: "#121212" }}>
          {TITLES[route]}
        </Text>
      </View>

      {(route === "edit_profile" || route === "personal_info") ? (
        <View className="rounded-[24px] p-5" style={FROSTED_CARD_STYLE}>
          {status !== "authenticated" || !user ? (
            <View className="items-center py-4">
              <Text className="text-center text-[15px] font-bold" style={{ color: "#121212" }}>
                You are browsing as a Guest
              </Text>
              <Text className="mt-1.5 mb-5 text-center text-[13px] leading-5" style={{ color: "#50605a" }}>
                Sign in or create an account to save your name, email, and avatar preferences.
              </Text>
              <View className="w-full">
                <PrimaryButton label="Sign in / Create account" onPress={onOpenSignIn} />
              </View>
            </View>
          ) : (
            <>
              <View className="mb-5 items-center">
                <UserAvatar fullName={nameDraft || user.fullName} presetId={avatarDraft} size={78} />
                <Text className="mt-3 text-[12px] font-bold" style={{ color: "#50605a" }}>
                  Choose profile avatar style
                </Text>
                <View className="mt-2.5 flex-row flex-wrap justify-center gap-2.5">
                  {AVATAR_PRESETS.map((preset) => {
                    const selected = avatarDraft === preset.id;
                    return (
                      <Pressable
                        key={preset.id}
                        onPress={() => setAvatarDraft(preset.id)}
                        accessibilityRole="button"
                        accessibilityLabel={`Select ${preset.label} avatar`}
                        className="h-9 w-9 rounded-full active:opacity-80"
                        style={{
                          backgroundColor: preset.backgroundColor,
                          borderWidth: selected ? 2.5 : 1,
                          borderColor: selected ? "#121212" : "rgba(235, 241, 237, 0.9)",
                        }}
                      />
                    );
                  })}
                </View>
              </View>

              {feedback ? <StatusBanner tone={feedback.tone} message={feedback.message} /> : null}

              <LabeledInput
                label="Full name"
                value={nameDraft}
                onChangeText={(value) => { setNameDraft(value); setFeedback(null); }}
                placeholder="Your full name"
                autoCapitalize="words"
                autoComplete="name"
                maxLength={60}
              />
              <LabeledInput
                label="Email address"
                value={emailDraft}
                onChangeText={(value) => { setEmailDraft(value); setFeedback(null); }}
                placeholder="you@example.com"
                keyboardType="email-address"
                autoComplete="email"
              />
              <PrimaryButton label="Save changes" onPress={() => void handleSaveProfile()} loading={saving} />
            </>
          )}
        </View>
      ) : null}

      {route === "notifications" ? (
        <View className="rounded-[24px] p-5" style={FROSTED_CARD_STYLE}>
          <View className="mb-4 flex-row items-center gap-2.5">
            <Bell size={18} color="#121212" strokeWidth={2.2} />
            <Text className="text-[14px] font-bold" style={{ color: "#121212" }}>
              Reminder preferences
            </Text>
          </View>
          <PreferenceRow
            title="Goal pause reminders"
            subtitle="Nudge when a countdown goal stays paused for 2 days."
            value={preferences.goalPauseReminders}
            onValueChange={(value) => void updatePreferences({ goalPauseReminders: value })}
          />
          <PreferenceRow
            title="Streak check-in reminders"
            subtitle="Daily afternoon reminder if a streak isn't checked in."
            value={preferences.streakReminders}
            onValueChange={(value) => void updatePreferences({ streakReminders: value })}
          />
          <PreferenceRow
            title="Daily summary reminders"
            subtitle="Optional morning overview of scheduled tasks."
            value={preferences.dailySummaryReminders}
            onValueChange={(value) => void updatePreferences({ dailySummaryReminders: value })}
            last
          />
        </View>
      ) : null}

      {route === "appearance" ? (
        <View className="rounded-[24px] p-5" style={FROSTED_CARD_STYLE}>
          <View className="mb-4 flex-row items-center gap-2.5">
            <Palette size={18} color="#121212" strokeWidth={2.2} />
            <Text className="text-[14px] font-bold" style={{ color: "#121212" }}>
              Botanical Sage theme
            </Text>
          </View>
          <View className="mb-4 flex-row gap-2">
            {["#ebf1ed", "#b9cabe", "#81938a", "#50605a", "#2d2e2b", "#121212"].map((hex) => (
              <View
                key={hex}
                className="h-9 flex-1 rounded-xl"
                style={{
                  backgroundColor: hex,
                  borderWidth: 1,
                  borderColor: "rgba(18, 18, 18, 0.12)",
                }}
              />
            ))}
          </View>
          <PreferenceRow
            title="Compact card spacing"
            subtitle="Slightly tighter padding for longer task lists."
            value={preferences.compactCards}
            onValueChange={(value) => void updatePreferences({ compactCards: value })}
          />
          <PreferenceRow
            title="Reduce motion"
            subtitle="Minimize non-essential transitions and sweeps."
            value={preferences.reduceMotion}
            onValueChange={(value) => void updatePreferences({ reduceMotion: value })}
            last
          />
        </View>
      ) : null}

      {route === "privacy" ? (
        <View className="gap-3.5">
          <View className="rounded-[24px] p-5" style={FROSTED_CARD_STYLE}>
            <View className="mb-3 flex-row items-center gap-2.5">
              <ShieldCheck size={18} color="#121212" strokeWidth={2.2} />
              <Text className="text-[14px] font-bold" style={{ color: "#121212" }}>
                Account & session security
              </Text>
            </View>
            <InfoRow
              label="Account status"
              value={status === "authenticated" ? "Signed in" : "Guest"}
            />
            <InfoRow
              label="Authentication mode"
              value={isRemoteAuth ? "Remote API (TLS)" : "Local in-memory"}
            />
            <InfoRow
              label="Secure storage"
              value={isHardwareSecureStorageAvailable() ? "Expo SecureStore" : "In-memory fallback"}
            />
            <InfoRow
              label="Password storage"
              value="Never stored in plain text"
              last
            />
          </View>

          <View className="rounded-[24px] p-5" style={FROSTED_CARD_STYLE}>
            <View className="mb-2 flex-row items-center gap-2.5">
              <Lock size={17} color="#121212" strokeWidth={2.2} />
              <Text className="text-[14px] font-bold" style={{ color: "#121212" }}>
                Diary encryption
              </Text>
            </View>
            <Text className="text-[12px] leading-5" style={{ color: "#50605a" }}>
              Diary content remains disabled until end-to-end encryption, key derivation, and recovery flow review are complete. Plaintext diary entries are never stored or logged.
            </Text>
          </View>
        </View>
      ) : null}

      {route === "help" ? (
        <View className="rounded-[24px] p-5" style={FROSTED_CARD_STYLE}>
          <View className="mb-3 flex-row items-center gap-2.5">
            <HelpCircle size={18} color="#121212" strokeWidth={2.2} />
            <Text className="text-[14px] font-bold" style={{ color: "#121212" }}>
              Frequently asked questions
            </Text>
          </View>
          {FAQ_ITEMS.map((item, index) => {
            const expanded = expandedFaq === index;
            return (
              <View
                key={item.q}
                style={{
                  borderBottomWidth: index === FAQ_ITEMS.length - 1 ? 0 : 1,
                  borderBottomColor: "rgba(129, 147, 138, 0.35)",
                }}
              >
                <Pressable
                  onPress={() => setExpandedFaq(expanded ? null : index)}
                  accessibilityRole="button"
                  className="flex-row items-center justify-between py-3.5"
                >
                  <Text className="flex-1 pr-3 text-[13px] font-bold" style={{ color: "#121212" }}>
                    {item.q}
                  </Text>
                  {expanded ? (
                    <ChevronUp size={16} color="#50605a" strokeWidth={2.2} />
                  ) : (
                    <ChevronDown size={16} color="#50605a" strokeWidth={2.2} />
                  )}
                </Pressable>
                {expanded ? (
                  <Text className="pb-3.5 text-[12px] leading-5" style={{ color: "#50605a" }}>
                    {item.a}
                  </Text>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}

      {route === "about" ? (
        <View className="rounded-[24px] p-5" style={FROSTED_CARD_STYLE}>
          <View className="mb-3 flex-row items-center gap-2.5">
            <Info size={18} color="#121212" strokeWidth={2.2} />
            <Text className="text-[14px] font-bold" style={{ color: "#121212" }}>
              Daymark Mobile
            </Text>
          </View>
          <InfoRow label="Version" value="1.0.0" />
          <InfoRow label="Framework" value="Expo SDK 58 / React Native" />
          <InfoRow label="Architecture" value="Local-first modular client" />
          <InfoRow label="Data isolation" value="Owner-scoped stores" last />
          <Text className="mt-3 text-[12px] leading-5" style={{ color: "#50605a" }}>
            Designed as a calm, private daily planning companion for tasks, countdown goals, streaks, and encrypted journaling.
          </Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

function PreferenceRow({
  title,
  subtitle,
  value,
  onValueChange,
  last = false,
}: {
  title: string;
  subtitle: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  last?: boolean;
}) {
  return (
    <View
      className="flex-row items-center justify-between py-3"
      style={{
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: "rgba(129, 147, 138, 0.35)",
      }}
    >
      <View className="flex-1 pr-3">
        <Text className="text-[13px] font-bold" style={{ color: "#121212" }}>
          {title}
        </Text>
        <Text className="mt-0.5 text-[11px] leading-4" style={{ color: "#50605a" }}>
          {subtitle}
        </Text>
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: "#81938a", true: "#2d2e2b" }}
        thumbColor="#ebf1ed"
        accessibilityLabel={title}
      />
    </View>
  );
}

function InfoRow({
  label,
  value,
  last = false,
}: {
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View
      className="flex-row items-center justify-between py-2.5"
      style={{
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: "rgba(129, 147, 138, 0.3)",
      }}
    >
      <Text className="text-[12px] font-semibold" style={{ color: "#50605a" }}>
        {label}
      </Text>
      <Text className="text-[12px] font-bold" style={{ color: "#121212" }}>
        {value}
      </Text>
    </View>
  );
}
