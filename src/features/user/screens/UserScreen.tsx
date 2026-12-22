import React, { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import {
  Bell,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Flame,
  HelpCircle,
  Info,
  LogIn,
  LogOut,
  Palette,
  ShieldCheck,
  Target,
  UserRound,
} from "lucide-react-native";
import ScreenHeader from "../../../components/ScreenHeader";
import { useAuth } from "../context/AuthContext";
import { useActivityStats } from "../hooks/useActivityStats";
import { UserRoute } from "../types/user";
import { FROSTED_CARD_STYLE, PrimaryButton, StatusBanner, UserAvatar } from "../components/AuthFormFields";
import SettingsSubViews from "../components/SettingsSubViews";
import SignInView from "../components/SignInView";
import SignUpView from "../components/SignUpView";

interface UserScreenProps {
  active?: boolean;
  statsRefreshKey?: number;
  onAuthNavigateHome?: () => void;
}

const SETTINGS_ROWS: {
  route: Exclude<UserRoute, "main" | "sign_in" | "sign_up" | "edit_profile">;
  label: string;
  subtitle: string;
  Icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
}[] = [
  {
    route: "personal_info",
    label: "Personal information",
    subtitle: "Name, email, and avatar style",
    Icon: UserRound,
  },
  {
    route: "notifications",
    label: "Notifications",
    subtitle: "Reminders and check-in alerts",
    Icon: Bell,
  },
  {
    route: "appearance",
    label: "Appearance and themes",
    subtitle: "Botanical Sage & motion options",
    Icon: Palette,
  },
  {
    route: "privacy",
    label: "Privacy and security",
    subtitle: "Session storage & diary lock status",
    Icon: ShieldCheck,
  },
  {
    route: "help",
    label: "Help and support",
    subtitle: "FAQs and account guidance",
    Icon: HelpCircle,
  },
  {
    route: "about",
    label: "About Daymark",
    subtitle: "Version and architecture details",
    Icon: Info,
  },
];

export default function UserScreen({
  active = true,
  statsRefreshKey = 0,
  onAuthNavigateHome,
}: UserScreenProps) {
  const {
    status,
    user,
    ownerId,
    accountVersion,
    guestDataAvailable,
    guestMigrationDismissed,
    signOut,
    migrateGuestData,
    dismissGuestMigration,
  } = useAuth();
  const [route, setRoute] = useState<UserRoute>("main");
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [migrationBanner, setMigrationBanner] = useState<string | null>(null);
  const { stats, refresh: refreshStats } = useActivityStats(ownerId, statsRefreshKey + accountVersion);

  useEffect(() => {
    if (active) refreshStats();
  }, [active, refreshStats]);

  const handleConfirmLogout = async () => {
    setLogoutModalOpen(false);
    await signOut();
    setMigrationBanner(null);
    setRoute("sign_in");
  };

  const handleAuthSuccess = () => {
    setRoute("main");
    refreshStats();
    onAuthNavigateHome?.();
  };

  const handleMigrateGuest = () => {
    const count = migrateGuestData();
    setMigrationBanner(
      count > 0
        ? `Copied ${count} guest item${count === 1 ? "" : "s"} into your account.`
        : "No new guest items needed to be copied.",
    );
    refreshStats();
  };

  const headerTitle =
    route === "sign_in"
      ? "Sign in"
      : route === "sign_up"
        ? "Create account"
        : "Your space";
  const headerSubtitle =
    route === "sign_in"
      ? "Access your Daymark account."
      : route === "sign_up"
        ? "Start with your private account."
        : "Profile, activity, and preferences.";

  return (
    <View className="flex-1">
      <ScreenHeader title={headerTitle} subtitle={headerSubtitle} />

      {route === "sign_in" ? (
        <SignInView
          onSuccess={handleAuthSuccess}
          onGoToSignUp={() => setRoute("sign_up")}
          onBack={() => setRoute("main")}
        />
      ) : route === "sign_up" ? (
        <SignUpView
          onSuccess={handleAuthSuccess}
          onGoToSignIn={() => setRoute("sign_in")}
          onBack={() => setRoute("main")}
        />
      ) : route !== "main" ? (
        <SettingsSubViews
          route={route}
          onBack={() => { setRoute("main"); refreshStats(); }}
          onOpenSignIn={() => setRoute("sign_in")}
        />
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Profile Card */}
          <View className="rounded-[24px] p-5" style={FROSTED_CARD_STYLE}>
            <View className="flex-row items-center gap-3.5">
              <UserAvatar
                fullName={user ? user.fullName : "Guest"}
                presetId={user?.avatarPreset ?? "sage"}
                size={64}
              />
              <View className="min-w-0 flex-1">
                <View className="flex-row items-center gap-2">
                  <Text
                    numberOfLines={1}
                    className="flex-shrink text-[19px] font-extrabold tracking-tight"
                    style={{ color: "#121212" }}
                  >
                    {user ? user.fullName : "Guest user"}
                  </Text>
                  <View
                    className="rounded-full px-2 py-0.5"
                    style={{
                      backgroundColor: status === "authenticated" ? "#2d2e2b" : "#b9cabe",
                    }}
                  >
                    <Text
                      className="text-[10px] font-bold"
                      style={{ color: status === "authenticated" ? "#ebf1ed" : "#121212" }}
                    >
                      {status === "authenticated" ? "Signed in" : "Guest"}
                    </Text>
                  </View>
                </View>
                <Text
                  numberOfLines={1}
                  className="mt-0.5 text-[12px]"
                  style={{ color: "#50605a" }}
                >
                  {user ? user.email : "Using local guest workspace"}
                </Text>
              </View>
            </View>

            <View className="mt-4">
              {status === "authenticated" ? (
                <Pressable
                  onPress={() => setRoute("edit_profile")}
                  accessibilityRole="button"
                  accessibilityLabel="Edit profile"
                  className="min-h-[44px] items-center justify-center rounded-2xl active:opacity-80"
                  style={{ backgroundColor: "#b9cabe", borderWidth: 1, borderColor: "#81938a" }}
                >
                  <Text className="text-[13px] font-extrabold" style={{ color: "#121212" }}>
                    Edit profile
                  </Text>
                </Pressable>
              ) : (
                <View className="gap-2.5">
                  <PrimaryButton
                    label="Sign in / Create account"
                    onPress={() => setRoute("sign_in")}
                  />
                  <Pressable
                    onPress={() => setRoute("sign_up")}
                    accessibilityRole="button"
                    accessibilityLabel="Create a new account"
                    className="flex-row items-center justify-center gap-1.5 py-1.5 active:opacity-70"
                  >
                    <LogIn size={14} color="#2d2e2b" strokeWidth={2.2} />
                    <Text className="text-[12px] font-bold" style={{ color: "#2d2e2b" }}>
                      New here? Create an account
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>
          </View>

          {migrationBanner ? (
            <View className="mt-3.5">
              <StatusBanner tone="success" message={migrationBanner} />
            </View>
          ) : null}

          {guestDataAvailable && !guestMigrationDismissed ? (
            <View className="mt-3.5 rounded-[22px] p-4" style={FROSTED_CARD_STYLE}>
              <Text className="text-[13px] font-extrabold" style={{ color: "#121212" }}>
                Import guest workspace?
              </Text>
              <Text className="mt-1 text-[12px] leading-4" style={{ color: "#50605a" }}>
                Copy tasks, goals, and streaks created as a guest into your signed-in account without deleting guest data.
              </Text>
              <View className="mt-3 flex-row gap-2.5">
                <Pressable
                  onPress={handleMigrateGuest}
                  accessibilityRole="button"
                  accessibilityLabel="Import guest data"
                  className="flex-1 items-center justify-center rounded-xl py-2.5 active:opacity-85"
                  style={{ backgroundColor: "#2d2e2b" }}
                >
                  <Text className="text-[12px] font-bold" style={{ color: "#ebf1ed" }}>
                    Copy data
                  </Text>
                </Pressable>
                <Pressable
                  onPress={dismissGuestMigration}
                  accessibilityRole="button"
                  accessibilityLabel="Not now"
                  className="flex-1 items-center justify-center rounded-xl py-2.5 active:opacity-80"
                  style={{ backgroundColor: "#b9cabe" }}
                >
                  <Text className="text-[12px] font-bold" style={{ color: "#121212" }}>
                    Not now
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {/* Personal Activity */}
          <Text className="mb-2.5 mt-5 px-1 text-[13px] font-extrabold tracking-wide" style={{ color: "#2d2e2b" }}>
            Personal activity
          </Text>
          <View className="flex-row flex-wrap gap-3">
            <StatTile
              label="Tasks completed"
              value={stats.totalTasksCompleted}
              Icon={CheckCircle2}
            />
            <StatTile
              label="Current streak"
              value={stats.currentStreak}
              suffix={stats.currentStreak === 1 ? "day" : "days"}
              Icon={Flame}
            />
            <StatTile
              label="Goals achieved"
              value={stats.goalsAchieved}
              Icon={Target}
            />
            <StatTile
              label="Diary entries"
              value={stats.totalDiaryEntries}
              Icon={BookOpen}
            />
          </View>

          {/* Account Settings */}
          <Text className="mb-2.5 mt-5 px-1 text-[13px] font-extrabold tracking-wide" style={{ color: "#2d2e2b" }}>
            Account settings
          </Text>
          <View className="rounded-[24px] px-4 py-1" style={FROSTED_CARD_STYLE}>
            {SETTINGS_ROWS.map((row, index) => {
              const Icon = row.Icon;
              const isLast = index === SETTINGS_ROWS.length - 1;
              return (
                <Pressable
                  key={row.route}
                  onPress={() => setRoute(row.route)}
                  accessibilityRole="button"
                  accessibilityLabel={row.label}
                  className="flex-row items-center gap-3 py-3.5 active:opacity-70"
                  style={{
                    borderBottomWidth: isLast ? 0 : 1,
                    borderBottomColor: "rgba(129, 147, 138, 0.3)",
                  }}
                >
                  <View
                    className="h-9 w-9 items-center justify-center rounded-xl"
                    style={{ backgroundColor: "rgba(185, 202, 190, 0.65)" }}
                  >
                    <Icon size={17} color="#121212" strokeWidth={2} />
                  </View>
                  <View className="min-w-0 flex-1">
                    <Text className="text-[14px] font-bold" style={{ color: "#121212" }}>
                      {row.label}
                    </Text>
                    <Text numberOfLines={1} className="text-[11px]" style={{ color: "#50605a" }}>
                      {row.subtitle}
                    </Text>
                  </View>
                  <ChevronRight size={17} color="#50605a" strokeWidth={2.2} />
                </Pressable>
              );
            })}
          </View>

          {/* Logout */}
          {status === "authenticated" ? (
            <Pressable
              onPress={() => setLogoutModalOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Log out"
              className="mt-4 min-h-[50px] flex-row items-center justify-center gap-2 rounded-2xl active:opacity-80"
              style={{
                backgroundColor: "rgba(235, 241, 237, 0.55)",
                borderWidth: 1,
                borderColor: "#2d2e2b",
              }}
            >
              <LogOut size={17} color="#2d2e2b" strokeWidth={2.2} />
              <Text className="text-[14px] font-extrabold" style={{ color: "#2d2e2b" }}>
                Log out
              </Text>
            </Pressable>
          ) : null}
        </ScrollView>
      )}

      {/* Logout Confirmation Modal */}
      <Modal
        visible={logoutModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLogoutModalOpen(false)}
      >
        <View
          className="flex-1 items-center justify-center px-6"
          style={{ backgroundColor: "rgba(18, 18, 18, 0.5)" }}
        >
          <View
            className="w-full max-w-[340px] rounded-[24px] p-5"
            style={{ backgroundColor: "#ebf1ed", borderWidth: 1, borderColor: "#81938a" }}
          >
            <Text className="text-[19px] font-extrabold tracking-tight" style={{ color: "#121212" }}>
              Log out
            </Text>
            <Text className="mt-2 text-[13px] leading-5" style={{ color: "#50605a" }}>
              Are you sure you want to log out? Your account and stored data will not be deleted.
            </Text>
            <View className="mt-5 flex-row gap-2.5">
              <Pressable
                onPress={() => setLogoutModalOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Cancel logout"
                className="min-h-[44px] flex-1 items-center justify-center rounded-2xl active:opacity-80"
                style={{ backgroundColor: "#b9cabe" }}
              >
                <Text className="text-[13px] font-extrabold" style={{ color: "#121212" }}>
                  Cancel
                </Text>
              </Pressable>
              <Pressable
                onPress={() => void handleConfirmLogout()}
                accessibilityRole="button"
                accessibilityLabel="Confirm logout"
                className="min-h-[44px] flex-1 items-center justify-center rounded-2xl active:opacity-85"
                style={{ backgroundColor: "#2d2e2b" }}
              >
                <Text className="text-[13px] font-extrabold" style={{ color: "#ebf1ed" }}>
                  Logout
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function StatTile({
  label,
  value,
  suffix,
  Icon,
}: {
  label: string;
  value: number;
  suffix?: string;
  Icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
}) {
  return (
    <View
      className="rounded-[20px] p-4"
      style={{
        ...FROSTED_CARD_STYLE,
        width: "48%",
        flexGrow: 1,
      }}
    >
      <View
        className="mb-2.5 h-8 w-8 items-center justify-center rounded-xl"
        style={{ backgroundColor: "#b9cabe" }}
      >
        <Icon size={16} color="#121212" strokeWidth={2.2} />
      </View>
      <View className="flex-row items-baseline gap-1">
        <Text className="text-[22px] font-extrabold tracking-tight" style={{ color: "#121212" }}>
          {value}
        </Text>
        {suffix ? (
          <Text className="text-[11px] font-semibold" style={{ color: "#50605a" }}>
            {suffix}
          </Text>
        ) : null}
      </View>
      <Text className="mt-0.5 text-[11px] font-semibold" style={{ color: "#50605a" }}>
        {label}
      </Text>
    </View>
  );
}
