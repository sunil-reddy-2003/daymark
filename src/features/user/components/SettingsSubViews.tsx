import { hexToRgba } from "../../../theme/themes";
import React, { useCallback, useEffect, useState } from "react";
import { useTheme } from "../../../theme/useTheme";
import { Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import * as ImagePicker from "expo-image-picker";
import { Calendar, Camera, Check, ChevronDown, Search, Undo2, X } from "lucide-react-native";
import { APP_THEMES } from "../../../theme/themes";
import { useAuth } from "../context/AuthContext";
import { isHardwareSecureStorageAvailable } from "../services/secureStorage";
import DobCalendarModal from "./DobCalendarModal";
import {
  FloatingLabel,
  LabeledInput,
  PrimaryButton,
  StatusBanner,
  UserAvatar,
} from "./AuthFormFields";

interface CountryCodeOption {
  code: string;
  iso: string;
  name: string;
  flag: string;
}

const COUNTRY_CODES: CountryCodeOption[] = [
  { code: "+91", iso: "IN", name: "India", flag: "🇮🇳" },
  { code: "+1", iso: "US", name: "United States", flag: "🇺🇸" },
  { code: "+44", iso: "GB", name: "United Kingdom", flag: "🇬🇧" },
  { code: "+1", iso: "CA", name: "Canada", flag: "🇨🇦" },
  { code: "+61", iso: "AU", name: "Australia", flag: "🇦🇺" },
  { code: "+65", iso: "SG", name: "Singapore", flag: "🇸🇬" },
  { code: "+971", iso: "AE", name: "United Arab Emirates", flag: "🇦🇪" },
  { code: "+49", iso: "DE", name: "Germany", flag: "🇩🇪" },
  { code: "+33", iso: "FR", name: "France", flag: "🇫🇷" },
  { code: "+81", iso: "JP", name: "Japan", flag: "🇯🇵" },
  { code: "+82", iso: "KR", name: "South Korea", flag: "🇰🇷" },
  { code: "+60", iso: "MY", name: "Malaysia", flag: "🇲🇾" },
  { code: "+64", iso: "NZ", name: "New Zealand", flag: "🇳🇿" },
  { code: "+94", iso: "LK", name: "Sri Lanka", flag: "🇱🇰" },
  { code: "+977", iso: "NP", name: "Nepal", flag: "🇳🇵" },
  { code: "+880", iso: "BD", name: "Bangladesh", flag: "🇧🇩" },
  { code: "+92", iso: "PK", name: "Pakistan", flag: "🇵🇰" },
];

function formatDobDisplay(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return value;
  const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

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
  onSaveSuccess,
}: {
  onBack: () => void;
  onOpenSignIn: () => void;
  onSaveSuccess?: () => void;
}) {
  const theme = useTheme();
  const { user, status, updateProfile } = useAuth();
  const [firstNameDraft, setFirstNameDraft] = useState(user?.firstName ?? "");
  const [lastNameDraft, setLastNameDraft] = useState(user?.lastName ?? "");
  const [emailDraft, setEmailDraft] = useState(user?.email ?? "");
  const [dobDraft, setDobDraft] = useState(user?.dateOfBirth ?? "");
  const [dobModalOpen, setDobModalOpen] = useState(false);
  const [countryCodeDraft, setCountryCodeDraft] = useState(user?.phoneCountryCode ?? "+91");
  const [countryPickerOpen, setCountryPickerOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState("");
  const [countryTriggerWidth, setCountryTriggerWidth] = useState(0);
  const [phoneDraft, setPhoneDraft] = useState(user?.phoneNumber ?? "");
  const [phoneFocused, setPhoneFocused] = useState(false);
  const [avatarUriDraft, setAvatarUriDraft] = useState<string | null>(user?.avatarUri ?? null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "error" | "success"; message: string } | null>(
    null,
  );
  const previewFullName = `${firstNameDraft.trim()} ${lastNameDraft.trim()}`.trim();
  const selectedCountry =
    COUNTRY_CODES.find((c) => c.code === countryCodeDraft) ?? COUNTRY_CODES[0];
  const digitsQuery = countrySearch.replace(/\D/g, "");
  const filteredCountries = digitsQuery
    ? COUNTRY_CODES.filter((c) => c.code.replace(/\D/g, "").includes(digitsQuery))
    : COUNTRY_CODES;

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
        firstName: firstNameDraft,
        lastName: lastNameDraft,
        email: emailDraft,
        dateOfBirth: dobDraft,
        phoneCountryCode: countryCodeDraft,
        phoneNumber: phoneDraft,
        avatarUri: avatarUriDraft,
      });
      if (!result.ok) {
        setFeedback({ tone: "error", message: result.error ?? "Unable to save profile." });
        return;
      }
      if (onSaveSuccess) {
        onSaveSuccess();
      } else {
        setFeedback({ tone: "success", message: "Profile updated successfully." });
      }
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

      <View className="rounded-[26px] p-5" style={theme.frostedCard}>
        {status !== "authenticated" || !user ? (
          <View className="items-center py-4">
            <Text className="text-center text-[15px] font-bold" style={{ color: "#121212" }}>
              Browsing as a Guest
            </Text>
            <Text className="mb-5 mt-1.5 text-center text-[13px] leading-5" style={{ color: theme.muted }}>
              Sign in or sign up to edit your name, email, and avatar style.
            </Text>
            <View className="w-full">
              <PrimaryButton label="Sign in / Sign up" onPress={onOpenSignIn} />
            </View>
          </View>
        ) : (
          <>
            <View className="mb-5 items-center">
              <UserAvatar
                fullName={previewFullName || user.fullName}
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
                    backgroundColor: theme.mid,
                    borderWidth: 1,
                    borderColor: theme.slate,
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
                      backgroundColor: hexToRgba(theme.surface, 0.7),
                      borderWidth: 1,
                      borderColor: theme.slate,
                    }}
                  >
                    <Text className="text-[12px] font-bold" style={{ color: theme.muted }}>
                      Remove
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>

            {feedback ? <StatusBanner tone={feedback.tone} message={feedback.message} /> : null}

            <View className="flex-row gap-2.5">
              <View className="flex-1">
                <LabeledInput
                  label="First name"
                  value={firstNameDraft}
                  onChangeText={(value) => { setFirstNameDraft(value); setFeedback(null); }}
                  placeholder="eg. John"
                  autoCapitalize="words"
                  autoComplete="name"
                  maxLength={30}
                />
              </View>
              <View className="flex-1">
                <LabeledInput
                  label="Last name"
                  value={lastNameDraft}
                  onChangeText={(value) => { setLastNameDraft(value); setFeedback(null); }}
                  placeholder="eg. Francisco"
                  autoCapitalize="words"
                  maxLength={30}
                />
              </View>
            </View>
            <LabeledInput
              label="Email address"
              value={emailDraft}
              onChangeText={(value) => { setEmailDraft(value); setFeedback(null); }}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoComplete="email"
            />
            <View className="mb-3.5">
              <Pressable
                onPress={() => { setDobModalOpen(true); setFeedback(null); }}
                accessibilityRole="button"
                accessibilityLabel="Select date of birth"
                className="relative flex-row items-center justify-between rounded-2xl px-4 active:opacity-80"
                style={[
                  theme.inputStyle,
                  { height: 56 },
                  dobModalOpen ? { borderColor: theme.charcoal, borderWidth: 1.5 } : null,
                ]}
              >
                <FloatingLabel label="Date of birth (optional)" floated={Boolean(dobDraft) || dobModalOpen} />
                <Text
                  className="flex-1 text-[14px]"
                  style={{
                    color: "#121212",
                    paddingTop: dobDraft ? 14 : 0,
                  }}
                >
                  {dobDraft ? formatDobDisplay(dobDraft) : ""}
                </Text>
                <Calendar size={18} color={theme.charcoal} strokeWidth={2.2} />
              </Pressable>
            </View>

            <View className="relative mb-4" style={{ zIndex: 20 }}>
              <View className="relative">
                <View className="flex-row gap-2">
                  <View
                    style={{
                      width: countryTriggerWidth > 0 ? countryTriggerWidth : undefined,
                    }}
                  >
                    <Pressable
                      onLayout={(event) => {
                        const nextWidth = event.nativeEvent.layout.width;
                        if (nextWidth > 0 && nextWidth !== countryTriggerWidth) {
                          setCountryTriggerWidth(nextWidth);
                        }
                      }}
                      onPress={() => {
                        setCountrySearch("");
                        setCountryPickerOpen(true);
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: countryPickerOpen }}
                      accessibilityLabel={`Country code ${selectedCountry.name} ${selectedCountry.code}`}
                      className="flex-row items-center gap-1.5 rounded-2xl px-3 active:opacity-80"
                      style={[
                        theme.inputStyle,
                        { height: 56 },
                        countryPickerOpen ? { opacity: 0 } : null,
                      ]}
                    >
                      <Text className="text-[15px]">{selectedCountry.flag}</Text>
                      <Text className="text-[13.5px] font-bold" style={{ color: "#121212" }}>
                        {selectedCountry.code}
                      </Text>
                      <ChevronDown size={14} color={theme.muted} strokeWidth={2.3} />
                    </Pressable>
                  </View>
                  <View
                    className="relative flex-1 justify-center rounded-2xl"
                    style={[
                      theme.inputStyle,
                      { height: 56 },
                      phoneFocused ? { borderColor: theme.charcoal, borderWidth: 1.5 } : null,
                    ]}
                  >
                    <FloatingLabel
                      label="Mobile number (optional)"
                      floated={phoneFocused || phoneDraft.length > 0}
                    />
                    <TextInput
                      className="h-full px-4 text-[14px]"
                      style={{
                        color: "#121212",
                        paddingTop: 22,
                        paddingBottom: 6,
                      }}
                      value={phoneDraft}
                      onChangeText={(value) => {
                        setPhoneDraft(value.replace(/[^0-9\s-]/g, ""));
                        setFeedback(null);
                      }}
                      onFocus={() => setPhoneFocused(true)}
                      onBlur={() => setPhoneFocused(false)}
                      keyboardType="phone-pad"
                      autoComplete="tel"
                      maxLength={15}
                      accessibilityLabel="Mobile number"
                    />
                  </View>
                </View>

                {countryPickerOpen ? (
                  <View
                    className="overflow-hidden rounded-2xl"
                    style={{
                      position: "absolute",
                      bottom: 0,
                      left: 0,
                      width: countryTriggerWidth > 0 ? countryTriggerWidth : undefined,
                      zIndex: 50,
                      backgroundColor: theme.surface,
                      borderWidth: 1,
                      borderColor: theme.slate,
                      shadowColor: "#121212",
                      shadowOpacity: 0.16,
                      shadowRadius: 12,
                      shadowOffset: { width: 0, height: -4 },
                      elevation: 8,
                    }}
                  >
                    <ScrollView
                      style={{ maxHeight: 200 }}
                      nestedScrollEnabled
                      keyboardShouldPersistTaps="handled"
                      showsVerticalScrollIndicator={false}
                    >
                      {filteredCountries.length === 0 ? (
                        <Text
                          className="px-2 py-3 text-center text-[12px]"
                          style={{ color: theme.muted }}
                        >
                          None
                        </Text>
                      ) : (
                        filteredCountries.map((item) => {
                          const isSelected =
                            item.code === countryCodeDraft && item.iso === selectedCountry.iso;
                          return (
                            <Pressable
                              key={`${item.iso}-${item.code}`}
                              onPress={() => {
                                setCountryCodeDraft(item.code);
                                setCountryPickerOpen(false);
                                setCountrySearch("");
                                setFeedback(null);
                              }}
                              className="flex-row items-center justify-center gap-1.5 px-2.5 py-2.5 active:opacity-75"
                              style={
                                isSelected
                                  ? { backgroundColor: hexToRgba(theme.mid, 0.55) }
                                  : undefined
                              }
                            >
                              <Text className="text-[15px]">{item.flag}</Text>
                              <Text
                                className="text-[13px] font-bold"
                                style={{ color: "#121212" }}
                              >
                                {item.code}
                              </Text>
                            </Pressable>
                          );
                        })
                      )}
                    </ScrollView>
                    <View
                      className="flex-row items-center gap-1 px-2.5"
                      style={{
                        height: 56,
                        borderTopWidth: 1,
                        borderTopColor: hexToRgba(theme.slate, 0.35),
                      }}
                    >
                      <Search size={14} color={theme.muted} strokeWidth={2.2} />
                      <TextInput
                        autoFocus
                        className="flex-1 py-2 text-[13px]"
                        style={{ color: "#121212" }}
                        value={countrySearch}
                        onChangeText={(text) => setCountrySearch(text.replace(/[^0-9]/g, ""))}
                        placeholder="Search"
                        placeholderTextColor={theme.muted}
                        keyboardType="number-pad"
                        maxLength={4}
                        accessibilityLabel="Search country code number"
                      />
                      {countrySearch ? (
                        <Pressable
                          onPress={() => setCountrySearch("")}
                          accessibilityRole="button"
                          accessibilityLabel="Clear search"
                          className="h-5 w-5 items-center justify-center active:opacity-60"
                        >
                          <X size={12} color={theme.muted} strokeWidth={2.2} />
                        </Pressable>
                      ) : null}
                    </View>
                  </View>
                ) : null}
              </View>
            </View>

            <PrimaryButton label="Save changes" onPress={() => void handleSaveProfile()} loading={saving} />

            <DobCalendarModal
              visible={dobModalOpen}
              value={dobDraft}
              onSelect={(next) => { setDobDraft(next); setFeedback(null); }}
              onClose={() => setDobModalOpen(false)}
            />
          </>
        )}
      </View>
    </ScrollView>
  );
}

/** Frame 2 — Accordion Settings screen with Notifications expanded by default. */
export default function SettingsView({ onBack }: { onBack: () => void }) {
  const theme = useTheme();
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
        <View className="rounded-[22px] px-4 py-1" style={theme.frostedCard}>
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
        <View className="rounded-[22px] p-4" style={theme.frostedCard}>
          <Text className="mb-2.5 text-[11.5px] font-semibold" style={{ color: theme.muted }}>
            Choose a theme
          </Text>
          <View className="mb-3 gap-2">
            {APP_THEMES.map((t) => {
              const isActive = (preferences.themeId ?? "sage") === t.id;
              return (
                <Pressable
                  key={t.id}
                  onPress={() => void updatePreferences({ themeId: t.id })}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isActive }}
                  accessibilityLabel={`${t.name} theme${t.isDefault ? ", default" : ""}`}
                  className="rounded-2xl p-2.5 active:opacity-80"
                  style={{
                    backgroundColor: isActive
                      ? hexToRgba(theme.surface, 0.85)
                      : hexToRgba(theme.surface, 0.35),
                    borderWidth: isActive ? 1.5 : 1,
                    borderColor: isActive ? t.charcoal : hexToRgba(theme.slate, 0.35),
                  }}
                >
                  <View className="mb-2 flex-row items-center justify-between">
                    <View className="flex-row items-center gap-2">
                      <Text className="text-[13px] font-bold" style={{ color: "#121212" }}>
                        {t.name}
                      </Text>
                      {t.isDefault ? (
                        <View
                          className="rounded-full px-2 py-0.5"
                          style={{ backgroundColor: hexToRgba(theme.mid, 0.65) }}
                        >
                          <Text className="text-[9.5px] font-bold" style={{ color: "#121212" }}>
                            Default
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    {isActive ? (
                      <View
                        className="h-5 w-5 items-center justify-center rounded-full"
                        style={{ backgroundColor: t.charcoal }}
                      >
                        <Check size={12} color={theme.surface} strokeWidth={3} />
                      </View>
                    ) : null}
                  </View>
                  <View className="flex-row gap-1.5">
                    {t.swatches.map((hex) => (
                      <View
                        key={hex}
                        className="h-5 flex-1 rounded-lg"
                        style={{
                          backgroundColor: hex,
                          borderWidth: 1,
                          borderColor: "rgba(18, 18, 18, 0.12)",
                        }}
                      />
                    ))}
                  </View>
                </Pressable>
              );
            })}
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
        <View className="rounded-[22px] px-4 py-1.5" style={theme.frostedCard}>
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
        <View className="rounded-[22px] px-4 py-2" style={theme.frostedCard}>
          {FAQ_ITEMS.map((item, idx) => (
            <View
              key={item.q}
              className="py-2.5"
              style={{
                borderBottomWidth: idx === FAQ_ITEMS.length - 1 ? 0 : 1,
                borderBottomColor: hexToRgba(theme.slate, 0.3),
              }}
            >
              <Text className="text-[12.5px] font-bold" style={{ color: "#121212" }}>
                {item.q}
              </Text>
              <Text className="mt-1 text-[11.5px] leading-4" style={{ color: theme.muted }}>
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
        <View className="rounded-[22px] px-4 py-1.5" style={theme.frostedCard}>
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
  const theme = useTheme();
  const spread = useSharedValue(0);
  const pulseOpacity = useSharedValue(0);
  const progress = useSharedValue(expanded ? 1 : 0);
  const [contentHeight, setContentHeight] = useState(0);

  useEffect(() => {
    progress.set(
      withTiming(expanded ? 1 : 0, {
        duration: 240,
        easing: Easing.out(Easing.cubic),
      }),
    );
  }, [expanded, progress]);

  const handlePress = useCallback(() => {
    spread.set(0);
    pulseOpacity.set(1);
    spread.set(
      withTiming(1, {
        duration: 280,
        easing: Easing.out(Easing.cubic),
      }),
    );
    pulseOpacity.set(
      withSequence(
        withTiming(1, { duration: 240 }),
        withTiming(0, { duration: 140, easing: Easing.out(Easing.quad) }),
      ),
    );
    onPress();
  }, [onPress, pulseOpacity, spread]);

  const rippleStyle = useAnimatedStyle(() => ({
    opacity: pulseOpacity.value,
    transform: [{ scaleX: spread.value }],
  }));

  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${progress.value * 180}deg` }],
  }));

  const bodyContainerStyle = useAnimatedStyle(() => ({
    height: contentHeight > 0 ? contentHeight * progress.value : expanded ? undefined : 0,
    opacity: progress.value,
    marginTop: 4 * progress.value,
  }));

  const bodyInnerStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * -6 }],
  }));

  return (
    <View className="mb-2">
      <Pressable
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={title}
        className="relative flex-row items-center justify-between overflow-hidden rounded-2xl px-2 py-3.5"
      >
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              right: 0,
              backgroundColor: hexToRgba(theme.slate, 0.42),
            },
            rippleStyle,
          ]}
        />
        <Text className="text-[15px] font-bold" style={{ color: "#121212" }}>
          {title}
        </Text>
        <Animated.View style={chevronStyle}>
          <ChevronDown size={19} color={expanded ? theme.charcoal : theme.muted} strokeWidth={2.2} />
        </Animated.View>
      </Pressable>

      <Animated.View
        pointerEvents={expanded ? "auto" : "none"}
        style={[{ overflow: "hidden" }, bodyContainerStyle]}
      >
        <Animated.View
          onLayout={(event) => {
            const measured = event.nativeEvent.layout.height;
            if (measured > 0 && Math.abs(measured - contentHeight) > 0.5) {
              setContentHeight(measured);
            }
          }}
          style={[
            { position: "absolute", left: 0, right: 0, top: 0 },
            bodyInnerStyle,
          ]}
        >
          {children}
        </Animated.View>
      </Animated.View>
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
  const theme = useTheme();
  return (
    <View
      className="flex-row items-center justify-between py-3"
      style={{
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: hexToRgba(theme.slate, 0.28),
      }}
    >
      <Text className="flex-1 pr-3 text-[13.5px] font-medium" style={{ color: "#121212" }}>
        {label}
      </Text>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: theme.slate, true: theme.charcoal }}
        thumbColor={theme.surface}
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
  const theme = useTheme();
  return (
    <View
      className="flex-row items-center justify-between py-2.5"
      style={{
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: hexToRgba(theme.slate, 0.28),
      }}
    >
      <Text className="text-[12.5px] font-medium" style={{ color: theme.muted }}>
        {label}
      </Text>
      <Text className="text-[12.5px] font-bold" style={{ color: "#121212" }}>
        {value}
      </Text>
    </View>
  );
}
