import React, { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronRight,
  KeyRound,
  LogIn,
  LogOut,
  Pencil,
  Settings,
  UserRoundPen,
} from "lucide-react-native";
import { useAuth } from "../context/AuthContext";
import { useActivityStats } from "../hooks/useActivityStats";
import { ActivityCategory, UserRoute } from "../types/user";
import ActivityDetailView from "../components/ActivityDetailView";
import {
  FROSTED_CARD_STYLE,
  PrimaryButton,
  StatusBanner,
  UserAvatar,
} from "../components/AuthFormFields";
import ChangePasswordView from "../components/ChangePasswordView";
import SettingsView, { EditProfileView } from "../components/SettingsSubViews";
import SignInView from "../components/SignInView";
import SignUpView from "../components/SignUpView";

interface UserScreenProps {
  active?: boolean;
  statsRefreshKey?: number;
  onAuthNavigateHome?: () => void;
}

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
  const [selectedActivity, setSelectedActivity] = useState<ActivityCategory>("daily_tasks");
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [migrationBanner, setMigrationBanner] = useState<string | null>(null);
  const { details, refresh: refreshStats } = useActivityStats(
    ownerId,
    statsRefreshKey + accountVersion,
  );

  useEffect(() => {
    if (active) refreshStats();
  }, [active, refreshStats]);

  const openActivityDetail = (category: ActivityCategory) => {
    setSelectedActivity(category);
    setRoute("activity_detail");
  };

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

  if (route === "sign_in") {
    return (
      <View className="flex-1 pt-2">
        <SignInView
          onSuccess={handleAuthSuccess}
          onGoToSignUp={() => setRoute("sign_up")}
          onBack={() => setRoute("main")}
        />
      </View>
    );
  }

  if (route === "sign_up") {
    return (
      <View className="flex-1 pt-2">
        <SignUpView
          onSuccess={handleAuthSuccess}
          onGoToSignIn={() => setRoute("sign_in")}
          onBack={() => setRoute("main")}
        />
      </View>
    );
  }

  if (route === "edit_profile") {
    return (
      <EditProfileView
        onBack={() => { setRoute("main"); refreshStats(); }}
        onOpenSignIn={() => setRoute("sign_in")}
      />
    );
  }

  if (route === "settings") {
    return <SettingsView onBack={() => setRoute("main")} />;
  }

  if (route === "change_password") {
    return (
      <ChangePasswordView
        onBack={() => setRoute("main")}
        onOpenSignIn={() => setRoute("sign_in")}
      />
    );
  }

  if (route === "activity_detail") {
    return (
      <ActivityDetailView
        category={selectedActivity}
        ownerId={ownerId}
        details={details}
        onBack={() => { setRoute("main"); refreshStats(); }}
      />
    );
  }

  const activityCards: {
    category: ActivityCategory;
    title: string;
    value: string;
    subtitle: string;
    fullWidth?: boolean;
  }[] = [
    {
      category: "daily_tasks",
      title: "Daily tasks",
      value: String(details.dailyTasks.completed),
      subtitle: `${details.dailyTasks.pending} pending`,
    },
    {
      category: "common_tasks",
      title: "Common tasks",
      value: String(details.commonTasks.completed),
      subtitle: `${details.commonTasks.pending} pending`,
    },
    {
      category: "goals",
      title: "Goals",
      value: String(details.goals.completed),
      subtitle: `${details.goals.active} active`,
    },
    {
      category: "streaks",
      title: "Streaks",
      value: `${details.streaks.bestStreak}d`,
      subtitle: `${details.streaks.checkedInToday} checked in`,
    },
    {
      category: "diary",
      title: "Diary",
      value: String(details.diary.totalEntries),
      subtitle: "Pending encryption",
      fullWidth: true,
    },
  ];

  return (
    <View className="flex-1">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120, paddingTop: 12 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Top bar matching Frame 1: Back left, Edit pencil right */}
        <View className="flex-row items-center justify-between">
          <Pressable
            onPress={() => onAuthNavigateHome?.()}
            accessibilityRole="button"
            accessibilityLabel="Back to home"
            className="h-10 w-10 items-center justify-center rounded-full active:opacity-75"
            style={FROSTED_CARD_STYLE}
          >
            <ArrowLeft size={19} color="#121212" strokeWidth={2.2} />
          </Pressable>
          <Pressable
            onPress={() => setRoute(status === "authenticated" ? "edit_profile" : "sign_in")}
            accessibilityRole="button"
            accessibilityLabel={status === "authenticated" ? "Edit profile" : "Sign in"}
            className="h-10 w-10 items-center justify-center rounded-full active:opacity-75"
            style={FROSTED_CARD_STYLE}
          >
            <Pencil size={17} color="#121212" strokeWidth={2.1} />
          </Pressable>
        </View>

        {/* Centered Profile Hero matching Frame 1 */}
        <View className="mb-6 mt-2 items-center">
          <UserAvatar
            fullName={user ? user.fullName : "Guest"}
            presetId={user?.avatarPreset ?? "sage"}
            size={88}
          />
          <View className="mt-3.5 flex-row items-center gap-2">
            <Text
              numberOfLines={1}
              className="text-[22px] font-extrabold tracking-tight"
              style={{ color: "#121212" }}
            >
              {user ? user.fullName : "Guest user"}
            </Text>
            <View
              className="rounded-full px-2.5 py-0.5"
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
          <Text numberOfLines={1} className="mt-0.5 text-[13px]" style={{ color: "#50605a" }}>
            {user ? user.email : "Using local guest workspace"}
          </Text>

          {status !== "authenticated" ? (
            <View className="mt-4 w-full max-w-[260px]">
              <PrimaryButton
                label="Sign in / Create account"
                onPress={() => setRoute("sign_in")}
              />
            </View>
          ) : null}
        </View>

        {migrationBanner ? (
          <View className="mb-4">
            <StatusBanner tone="success" message={migrationBanner} />
          </View>
        ) : null}

        {guestDataAvailable && !guestMigrationDismissed ? (
          <View className="mb-5 rounded-[22px] p-4" style={FROSTED_CARD_STYLE}>
            <Text className="text-[13px] font-extrabold" style={{ color: "#121212" }}>
              Import guest workspace?
            </Text>
            <Text className="mt-1 text-[12px] leading-4" style={{ color: "#50605a" }}>
              Copy guest tasks, goals, and streaks into your signed-in account without deleting guest data.
            </Text>
            <View className="mt-3 flex-row gap-2.5">
              <Pressable
                onPress={handleMigrateGuest}
                accessibilityRole="button"
                accessibilityLabel="Copy guest data"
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

        {/* Your activity — 5 cards with top-right arrow linking to detailed stats */}
        <Text
          className="mb-3 px-1 text-[14px] font-extrabold tracking-tight"
          style={{ color: "#121212" }}
        >
          Your activity
        </Text>
        <View className="gap-3">
          <View className="flex-row gap-3">
            <ActivityCard card={activityCards[0]} onPress={openActivityDetail} />
            <ActivityCard card={activityCards[1]} onPress={openActivityDetail} />
          </View>
          <View className="flex-row gap-3">
            <ActivityCard card={activityCards[2]} onPress={openActivityDetail} />
            <ActivityCard card={activityCards[3]} onPress={openActivityDetail} />
          </View>
          <ActivityCard card={activityCards[4]} onPress={openActivityDetail} />
        </View>

        {/* Bottom action menu card matching Frame 1 */}
        <View className="mt-5 rounded-[26px] px-4 py-1.5" style={FROSTED_CARD_STYLE}>
          <MenuActionRow
            label="Edit profile"
            Icon={UserRoundPen}
            onPress={() => setRoute("edit_profile")}
          />
          <MenuActionRow
            label="Settings"
            Icon={Settings}
            onPress={() => setRoute("settings")}
          />
          <MenuActionRow
            label="Change password"
            Icon={KeyRound}
            onPress={() => setRoute("change_password")}
          />
          {status === "authenticated" ? (
            <MenuActionRow
              label="Logout"
              Icon={LogOut}
              onPress={() => setLogoutModalOpen(true)}
              last
            />
          ) : (
            <MenuActionRow
              label="Sign in"
              Icon={LogIn}
              onPress={() => setRoute("sign_in")}
              last
            />
          )}
        </View>
      </ScrollView>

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

function ActivityCard({
  card,
  onPress,
}: {
  card: {
    category: ActivityCategory;
    title: string;
    value: string;
    subtitle: string;
    fullWidth?: boolean;
  };
  onPress: (category: ActivityCategory) => void;
}) {
  return (
    <Pressable
      onPress={() => onPress(card.category)}
      accessibilityRole="button"
      accessibilityLabel={`${card.title}: ${card.value}, view details`}
      className="rounded-[22px] p-4 active:opacity-80"
      style={{
        ...FROSTED_CARD_STYLE,
        flex: 1,
        minHeight: card.fullWidth ? 82 : 104,
        justifyContent: "space-between",
      }}
    >
      <View className="flex-row items-start justify-between">
        <Text
          numberOfLines={1}
          className="flex-1 pr-2 text-[12px] font-bold"
          style={{ color: "#2d2e2b" }}
        >
          {card.title}
        </Text>
        <View
          className="h-7 w-7 items-center justify-center rounded-full"
          style={{ backgroundColor: "rgba(185, 202, 190, 0.72)" }}
        >
          <ArrowUpRight size={15} color="#121212" strokeWidth={2.3} />
        </View>
      </View>
      <View className={card.fullWidth ? "mt-1 flex-row items-baseline justify-between" : "mt-2"}>
        <Text className="text-[26px] font-extrabold tracking-tight" style={{ color: "#121212" }}>
          {card.value}
        </Text>
        <Text numberOfLines={1} className="text-[11px] font-medium" style={{ color: "#50605a" }}>
          {card.subtitle}
        </Text>
      </View>
    </Pressable>
  );
}

function MenuActionRow({
  label,
  Icon,
  onPress,
  last = false,
}: {
  label: string;
  Icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  onPress: () => void;
  last?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="flex-row items-center gap-3.5 py-4 active:opacity-75"
      style={{
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: "rgba(129, 147, 138, 0.3)",
      }}
    >
      <View
        className="h-9 w-9 items-center justify-center rounded-xl"
        style={{ backgroundColor: "rgba(185, 202, 190, 0.65)" }}
      >
        <Icon size={17} color="#121212" strokeWidth={2.1} />
      </View>
      <Text className="flex-1 text-[14.5px] font-bold" style={{ color: "#121212" }}>
        {label}
      </Text>
      <ChevronRight size={18} color="#50605a" strokeWidth={2.2} />
    </Pressable>
  );
}
