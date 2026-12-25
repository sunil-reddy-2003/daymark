import React, { useState } from "react";
import { Pressable, ScrollView, Switch, Text, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Camera, ChevronDown, ChevronUp, Undo2 } from "lucide-react-native";
import { useAuth } from "../context/AuthContext";
import { isHardwareSecureStorageAvailable } from "../services/secureStorage";
import {
  FROSTED_CARD_STYLE,
  LabeledInput,
  PrimaryButton,
  StatusBanner,
  UserAvatar,
} from "./AuthFormFields";

type AccordionSection =
  | "notifications"
  | "appearance"
  | "privacy"
  | "help"
  | "about";

const FAQ_ITEMS = [
  {
    q: "Where is my data stored?",
    a: "Your tasks, goals, and streaks are kept per account in memory while the backend API is pending. They reset when the app process closes.",
  },
  {
    q: "Can I use Daymark as a guest?",
    a: "Yes. Guest mode gives you full access to Home, Tasks, Goals, and Streaks without signing in.",
  },
  {
    q: "What happens when I log out?",
    a: "Your session is cleared and the workspace switches back to Guest mode. Your account and data are not deleted.",
  },
  {
    q: "Why is Diary disabled?",
    a: "Diary stays locked until end-to-end encryption and recovery keys are finalized.",
  },
];

export function EditProfileView({
  onBack,
  onOpenSignIn,
}: {
  onBack: () => void;
  onOpenSignIn: () => void;
}) {
  const { user, status, updateProfile } = useAuth();
  const [nameDraft, setNameDraft] = useState(user?.fullName ?? "");
  const [emailDraft, setEmailDraft] = useState(user?.email ?? "");
  const [avatarUriDraft, setAvatarUriDraft] = useState<string | null>(user?.avatarUri ?? null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "error" | "success"; message: string } | null>(
    null,
  );

  const handlePickPhoto = async () => {
    setFeedback(null);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setFeedback({ tone: "error", message: "Allow photo library access to upload an avatar." });
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (!result.canceled && result.assets?.[0]?.uri) {
        setAvatarUriDraft(result.assets[0].uri);
      }
    } catch {
      setFeedback({ tone: "error", message: "Could not open the photo picker on this device." });
    }
  };

  const handleSaveProfile = async () => {
    if (saving || !user) return;
    setFeedback(null);
    setSaving(true);
    try {
      const result = await updateProfile({
        fullName: nameDraft,
        email: emailDraft,
        avatarUri: avatarUriDraft,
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
      contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120, paddingTop: 12 }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View className="mb-5 flex-row items-center gap-3">
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Back to profile"
          className="h-10 w-10 items-center justify-center active:opacity-60"
        >
          <Undo2 size={21} color="#121212" strokeWidth={2.2} />
        </Pressable>
        <Text className="text-[21px] font-extrabold tracking-tight" style={{ color: "#121212" }}>
          Edit profile
        </Text>
      </View>

      <View className="rounded-[26px] p-5" style={FROSTED_CARD_STYLE}>
        {status !== "authenticated" || !user ? (
          <View className="items-center py-4">
            <Text className="text-center text-[15px] font-bold" style={{ color: "#121212" }}>
              Browsing as a Guest
            </Text>
            <Text className="mb-5 mt-1.5 text-center text-[13px] leading-5" style={{ color: "#50605a" }}>
              Sign in or create an account to edit your name, email, and avatar style.
            </Text>
            <View className="w-full">
              <PrimaryButton label="Sign in / Create account" onPress={onOpenSignIn} />
            </View>
          </View>
        ) : (
          <>
            <View className="mb-5 items-center">
              <UserAvatar
                fullName={nameDraft || user.fullName}
                presetId="sage"
                avatarUri={avatarUriDraft}
                size={88}
              />
              <View className="mt-3 flex-row items-center gap-2.5">
                <Pressable
                  onPress={() => void handlePickPhoto()}
                  accessibilityRole="button"
                  accessibilityLabel="Upload profile photo"
                  className="flex-row items-center gap-1.5 rounded-xl px-3.5 py-2 active:opacity-80"
                  style={{
                    backgroundColor: "#b9cabe",
                    borderWidth: 1,
                    borderColor: "#81938a",
                  }}
                >
                  <Camera size={14} color="#121212" strokeWidth={2.2} />
                  <Text className="text-[12px] font-bold" style={{ color: "#121212" }}>
                    {avatarUriDraft ? "Change photo" : "Upload photo"}
                  </Text>
                </Pressable>
                {avatarUriDraft ? (
                  <Pressable
                    onPress={() => { setAvatarUriDraft(null); setFeedback(null); }}
                    accessibilityRole="button"
                    accessibilityLabel="Remove profile photo"
                    className="rounded-xl px-3 py-2 active:opacity-75"
                    style={{
                      backgroundColor: "rgba(235, 241, 237, 0.7)",
                      borderWidth: 1,
                      borderColor: "#81938a",
                    }}
                  >
                    <Text className="text-[12px] font-bold" style={{ color: "#50605a" }}>
                      Remove
                    </Text>
                  </Pressable>
                ) : null}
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
    </ScrollView>
  );
}

/** Frame 2 — Accordion Settings screen with Notifications expanded by default. */
export default function SettingsView({ onBack }: { onBack: () => void }) {
  const { status, preferences, updatePreferences, isRemoteAuth } = useAuth();
  const [openSection, setOpenSection] = useState<AccordionSection | null>("notifications");

  const toggleSection = (section: AccordionSection) => {
    setOpenSection((prev) => (prev === section ? null : section));
  };

  return (
    <ScrollView
      className="flex-1"
      contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120, paddingTop: 12 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Top Bar matching Frame 2 */}
      <View className="mb-6 flex-row items-center gap-3">
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Back to profile"
          className="h-10 w-10 items-center justify-center active:opacity-60"
        >
          <Undo2 size={21} color="#121212" strokeWidth={2.2} />
        </Pressable>
        <Text className="text-[21px] font-extrabold tracking-tight" style={{ color: "#121212" }}>
          Settings
        </Text>
      </View>

      {/* Accordion Sections */}
      <AccordionItem
        title="Notifications"
        expanded={openSection === "notifications"}
        onPress={() => toggleSection("notifications")}
      >
        <View className="rounded-[22px] px-4 py-1" style={FROSTED_CARD_STYLE}>
          <PreferenceSwitchRow
            label="Goal pause reminders"
            value={preferences.goalPauseReminders}
            onValueChange={(value) => void updatePreferences({ goalPauseReminders: value })}
          />
          <PreferenceSwitchRow
            label="Streak check-in reminders"
            value={preferences.streakReminders}
            onValueChange={(value) => void updatePreferences({ streakReminders: value })}
          />
          <PreferenceSwitchRow
            label="Daily summary reminders"
            value={preferences.dailySummaryReminders}
            onValueChange={(value) => void updatePreferences({ dailySummaryReminders: value })}
            last
          />
        </View>
      </AccordionItem>

      <AccordionItem
        title="Appearance and themes"
        expanded={openSection === "appearance"}
        onPress={() => toggleSection("appearance")}
      >
        <View className="rounded-[22px] p-4" style={FROSTED_CARD_STYLE}>
          <Text className="mb-2.5 text-[11.5px] font-semibold" style={{ color: "#50605a" }}>
            Botanical Sage palette
          </Text>
          <View className="mb-3 flex-row gap-2">
            {["#ebf1ed", "#b9cabe", "#81938a", "#50605a", "#2d2e2b", "#121212"].map((hex) => (
              <View
                key={hex}
                className="h-8 flex-1 rounded-xl"
                style={{
                  backgroundColor: hex,
                  borderWidth: 1,
                  borderColor: "rgba(18, 18, 18, 0.12)",
                }}
              />
            ))}
          </View>
          <PreferenceSwitchRow
            label="Compact card spacing"
            value={preferences.compactCards}
            onValueChange={(value) => void updatePreferences({ compactCards: value })}
          />
          <PreferenceSwitchRow
            label="Reduce motion"
            value={preferences.reduceMotion}
            onValueChange={(value) => void updatePreferences({ reduceMotion: value })}
            last
          />
        </View>
      </AccordionItem>

      <AccordionItem
        title="Privacy and security"
        expanded={openSection === "privacy"}
        onPress={() => toggleSection("privacy")}
      >
        <View className="rounded-[22px] px-4 py-1.5" style={FROSTED_CARD_STYLE}>
          <InfoRow label="Account status" value={status === "authenticated" ? "Signed in" : "Guest"} />
          <InfoRow label="Auth mode" value={isRemoteAuth ? "Remote API (TLS)" : "Local in-memory"} />
          <InfoRow
            label="Secure storage"
            value={isHardwareSecureStorageAvailable() ? "Expo SecureStore" : "In-memory fallback"}
          />
          <InfoRow label="Password storage" value="Never plain text" />
          <InfoRow label="Diary encryption" value="Pending review" last />
        </View>
      </AccordionItem>

      <AccordionItem
        title="Help and support"
        expanded={openSection === "help"}
        onPress={() => toggleSection("help")}
      >
        <View className="rounded-[22px] px-4 py-2" style={FROSTED_CARD_STYLE}>
          {FAQ_ITEMS.map((item, idx) => (
            <View
              key={item.q}
              className="py-2.5"
              style={{
                borderBottomWidth: idx === FAQ_ITEMS.length - 1 ? 0 : 1,
                borderBottomColor: "rgba(129, 147, 138, 0.3)",
              }}
            >
              <Text className="text-[12.5px] font-bold" style={{ color: "#121212" }}>
                {item.q}
              </Text>
              <Text className="mt-1 text-[11.5px] leading-4" style={{ color: "#50605a" }}>
                {item.a}
              </Text>
            </View>
          ))}
        </View>
      </AccordionItem>

      <AccordionItem
        title="About"
        expanded={openSection === "about"}
        onPress={() => toggleSection("about")}
      >
        <View className="rounded-[22px] px-4 py-1.5" style={FROSTED_CARD_STYLE}>
          <InfoRow label="App" value="Daymark Mobile" />
          <InfoRow label="Version" value="1.0.0" />
          <InfoRow label="Framework" value="Expo SDK 58" />
          <InfoRow label="Architecture" value="Local-first" last />
        </View>
      </AccordionItem>
    </ScrollView>
  );
}

function AccordionItem({
  title,
  expanded,
  onPress,
  children,
}: {
  title: string;
  expanded: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <View className="mb-3">
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={title}
        className="flex-row items-center justify-between px-1 py-3 active:opacity-75"
      >
        <Text className="text-[15px] font-bold" style={{ color: "#121212" }}>
          {title}
        </Text>
        {expanded ? (
          <ChevronUp size={19} color="#2d2e2b" strokeWidth={2.2} />
        ) : (
          <ChevronDown size={19} color="#50605a" strokeWidth={2.2} />
        )}
      </Pressable>
      {expanded ? <View className="mt-1">{children}</View> : null}
    </View>
  );
}

function PreferenceSwitchRow({
  label,
  value,
  onValueChange,
  last = false,
}: {
  label: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  last?: boolean;
}) {
  return (
    <View
      className="flex-row items-center justify-between py-3"
      style={{
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: "rgba(129, 147, 138, 0.28)",
      }}
    >
      <Text className="flex-1 pr-3 text-[13.5px] font-medium" style={{ color: "#121212" }}>
        {label}
      </Text>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: "#81938a", true: "#2d2e2b" }}
        thumbColor="#ebf1ed"
        accessibilityLabel={label}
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
        borderBottomColor: "rgba(129, 147, 138, 0.28)",
      }}
    >
      <Text className="text-[12.5px] font-medium" style={{ color: "#50605a" }}>
        {label}
      </Text>
      <Text className="text-[12.5px] font-bold" style={{ color: "#121212" }}>
        {value}
      </Text>
    </View>
  );
}
