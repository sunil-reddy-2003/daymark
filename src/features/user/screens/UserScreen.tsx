import { hexToRgba } from "../../../theme/themes";
import React, { ComponentRef, useCallback, useEffect, useRef, useState } from "react";
import { useTheme } from "../../../theme/useTheme";
import { Image, LayoutChangeEvent, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import * as ImagePicker from "expo-image-picker";
import {
  ArrowUpRight,
  Camera,
  CheckCircle2,
  ChevronRight,
  ImagePlus,
  KeyRound,
  LogIn,
  LogOut,
  PencilLine,
  Settings,
  Trash2,
  Undo2,
  UserRoundPen,
} from "lucide-react-native";
import LottieView from "lottie-react-native";
import { useAuth } from "../context/AuthContext";
import { useActivityStats } from "../hooks/useActivityStats";
import { ActivityCategory, UserRoute } from "../types/user";
import ScreenGradientBackground from "../../../components/ScreenGradientBackground";
import SharedActivityOverlay, { CardRect, SharedCardSnapshot } from "../components/SharedActivityOverlay";
import {
  PrimaryButton,
  StatusBanner,
  UserAvatar,
} from "../components/AuthFormFields";
import ChangePasswordView from "../components/ChangePasswordView";
import SettingsView, { EditProfileView } from "../components/SettingsSubViews";
import AuthView from "../components/AuthView";
import {
  CARD_NUMBER,
  CARD_SUBTITLE,
  CARD_TITLE,
  WIDE_SUBTITLE_WIDTH,
} from "../components/sharedText";

interface UserScreenProps {
  active?: boolean;
  statsRefreshKey?: number;
  onAuthNavigateHome?: (message?: string) => void;
  onRegisterBackHandler?: (handler: (() => boolean) | null) => void;
  onRegisterResetHandler?: (handler: (() => void) | null) => void;
}

type CardData = {
  category: ActivityCategory;
  title: string;
  value: string;
  subtitle: string;
  fullWidth?: boolean;
};

const ARROW_ANIMATION = require("../../../../assets/arrow-up-right.json");

type ViewNode = ComponentRef<typeof View>;
type TextNode = ComponentRef<typeof Text>;

type CardTextNodes = {
  title: TextNode | null;
  number: TextNode | null;
  subtitle: TextNode | null;
};

function measure(node: ViewNode | TextNode): Promise<CardRect> {
  return new Promise((resolve) => {
    node.measureInWindow((x, y, width, height) => resolve({ x, y, width, height }));
  });
}

export default function UserScreen({
  active = true,
  statsRefreshKey = 0,
  onAuthNavigateHome,
  onRegisterBackHandler,
  onRegisterResetHandler,
}: UserScreenProps) {
  const theme = useTheme();
  const {
    status,
    user,
    ownerId,
    accountVersion,
    guestDataAvailable,
    guestMigrationDismissed,
    signOut,
    updateProfile,
    migrateGuestData,
    dismissGuestMigration,
  } = useAuth();
  const [route, setRoute] = useState<UserRoute>("main");
  const [subRouteClosing, setSubRouteClosing] = useState(false);
  const closingRouteRef = useRef<UserRoute>("main");
  const [activeSnapshot, setActiveSnapshot] = useState<SharedCardSnapshot | null>(null);
  const [overlayClosing, setOverlayClosing] = useState(false);
  // the card whose arrow should animate after its detail view has minimized
  const [landedCategory, setLandedCategory] = useState<ActivityCategory | null>(null);
  const openedCategoryRef = useRef<ActivityCategory | null>(null);
  const [containerSize, setContainerSize] = useState({ width: 390, height: 800 });
  const containerRef = useRef<ComponentRef<typeof View> | null>(null);
  const mainScrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const lastUserTapRef = useRef<number>(0);
  const cardRefs = useRef<Partial<Record<ActivityCategory, ComponentRef<typeof View> | null>>>({});
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [photoViewerOpen, setPhotoViewerOpen] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [migrationBanner, setMigrationBanner] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMessage(message);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);
  const { details, refresh: refreshStats } = useActivityStats(
    ownerId,
    statsRefreshKey + accountVersion,
  );

  useEffect(() => {
    if (active) refreshStats();
  }, [active, refreshStats]);

  const requestCloseActivityOverlay = useCallback(() => {
    if (!activeSnapshot || overlayClosing) return;
    setOverlayClosing(true);
  }, [activeSnapshot, overlayClosing]);

  const finishCloseActivityOverlay = useCallback(() => {
    setActiveSnapshot(null);
    setOverlayClosing(false);
    setLandedCategory(openedCategoryRef.current);
  }, []);

  const openSubRoute = useCallback((nextRoute: UserRoute) => {
    setSubRouteClosing(false);
    setRoute(nextRoute);
  }, []);

  const closeSubRoute = useCallback(() => {
    if (route === "main" || subRouteClosing) return;
    closingRouteRef.current = route;
    setSubRouteClosing(true);
  }, [route, subRouteClosing]);

  const finishCloseSubRoute = useCallback(() => {
    const closed = closingRouteRef.current;
    closingRouteRef.current = "main";
    setRoute("main");
    setSubRouteClosing(false);
    if (closed === "edit_profile") {
      refreshStats();
    }
  }, [refreshStats]);

  useEffect(() => {
    if (!onRegisterBackHandler) return;
    if (!active) {
      onRegisterBackHandler(null);
      return;
    }
    onRegisterBackHandler(() => {
      if (photoViewerOpen) {
        setPhotoViewerOpen(false);
        return true;
      }
      if (photoModalOpen) {
        setPhotoModalOpen(false);
        return true;
      }
      if (logoutModalOpen) {
        setLogoutModalOpen(false);
        return true;
      }
      if (activeSnapshot) {
        requestCloseActivityOverlay();
        return true;
      }
      if (route !== "main") {
        closeSubRoute();
        return true;
      }
      return false;
    });
    return () => onRegisterBackHandler(null);
  }, [active, activeSnapshot, closeSubRoute, logoutModalOpen, onRegisterBackHandler, photoModalOpen, photoViewerOpen, requestCloseActivityOverlay, route]);

  useEffect(() => {
    if (!onRegisterResetHandler) return;
    if (!active) {
      onRegisterResetHandler(null);
      return;
    }
    onRegisterResetHandler(() => {
      if (photoViewerOpen || photoModalOpen || logoutModalOpen || activeSnapshot || route !== "main") {
        lastUserTapRef.current = 0;
        if (photoViewerOpen) setPhotoViewerOpen(false);
        if (photoModalOpen) setPhotoModalOpen(false);
        if (logoutModalOpen) setLogoutModalOpen(false);
        if (activeSnapshot) requestCloseActivityOverlay();
        if (route !== "main") closeSubRoute();
        return;
      }
      const now = Date.now();
      if (now - lastUserTapRef.current <= 400) {
        lastUserTapRef.current = 0;
        mainScrollRef.current?.scrollTo({ y: 0, animated: true });
      } else {
        lastUserTapRef.current = now;
      }
    });
    return () => onRegisterResetHandler(null);
  }, [active, activeSnapshot, closeSubRoute, logoutModalOpen, onRegisterResetHandler, photoModalOpen, photoViewerOpen, requestCloseActivityOverlay, route]);

  const handleContainerLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setContainerSize({ width, height });
  }, []);

  const openActivityDetail = useCallback((card: CardData, texts: CardTextNodes) => {
    const container = containerRef.current;
    const cardNode = cardRefs.current[card.category];
    const { title, number, subtitle } = texts;
    if (!container || !cardNode || !title || !number || !subtitle) return;

    Promise.all([container, cardNode, title, number, subtitle].map(measure)).then(
      ([origin, ...boxes]) => {
        const [rect, titleRect, numberRect, subtitleRect] = boxes.map((box) => ({
          ...box,
          x: box.x - origin.x,
          y: box.y - origin.y,
        }));
        openedCategoryRef.current = card.category;
        setLandedCategory(null);
        setOverlayClosing(false);
        setActiveSnapshot({ ...card, rect, titleRect, numberRect, subtitleRect });
      },
    );
  }, []);

  const handleConfirmLogout = async () => {
    setLogoutModalOpen(false);
    await signOut();
    setMigrationBanner(null);
    setRoute("sign_in");
  };

  const handleAuthSuccess = (message: string) => {
    setRoute("main");
    refreshStats();
    onAuthNavigateHome?.(message);
  };

  const handleAvatarCameraPress = () => {
    if (status !== "authenticated") {
      openSubRoute("sign_in");
      return;
    }
    setPhotoError(null);
    setPhotoModalOpen(true);
  };

  const handleTakePhoto = async () => {
    setPhotoError(null);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setPhotoError("Allow camera access to take a profile photo.");
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (!result.canceled && result.assets?.[0]?.uri) {
        const saved = await updateProfile({ avatarUri: result.assets[0].uri });
        if (!saved.ok) {
          setPhotoError(saved.error ?? "Unable to save photo.");
          return;
        }
        setPhotoModalOpen(false);
      }
    } catch {
      setPhotoError("Camera is unavailable on this device.");
    }
  };

  const handleUploadPhoto = async () => {
    setPhotoError(null);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setPhotoError("Allow photo library access to upload a photo.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (!result.canceled && result.assets?.[0]?.uri) {
        const saved = await updateProfile({ avatarUri: result.assets[0].uri });
        if (!saved.ok) {
          setPhotoError(saved.error ?? "Unable to save photo.");
          return;
        }
        setPhotoModalOpen(false);
      }
    } catch {
      setPhotoError("Could not open the photo picker.");
    }
  };

  const handleRemovePhoto = async () => {
    setPhotoError(null);
    const saved = await updateProfile({ avatarUri: null });
    if (!saved.ok) {
      setPhotoError(saved.error ?? "Unable to remove photo.");
      return;
    }
    setPhotoModalOpen(false);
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

  const activityCards: CardData[] = [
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

  const renderCard = (card: CardData) => (
    <ActivityCard
      card={card}
      hideContent={activeSnapshot?.category === card.category}
      onRegisterRef={(node) => { cardRefs.current[card.category] = node; }}
      onPress={openActivityDetail}
      playArrow={landedCategory === card.category}
      onArrowDone={() => setLandedCategory(null)}
    />
  );

  return (
    <View ref={containerRef} onLayout={handleContainerLayout} className="relative flex-1">
      <ScrollView
        ref={mainScrollRef}
        className="flex-1"
        pointerEvents={route === "main" ? "auto" : "none"}
        accessibilityElementsHidden={route !== "main"}
        importantForAccessibility={route === "main" ? "auto" : "no-hide-descendants"}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120, paddingTop: 12 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-row items-center justify-between">
          <Pressable
            onPress={() => onAuthNavigateHome?.()}
            accessibilityRole="button"
            accessibilityLabel="Back to home"
            className="h-10 w-10 items-center justify-center active:opacity-60"
          >
            <Undo2 size={21} color="#121212" strokeWidth={2.2} />
          </Pressable>
          <Pressable
            onPress={() => openSubRoute(status === "authenticated" ? "edit_profile" : "sign_in")}
            accessibilityRole="button"
            accessibilityLabel={status === "authenticated" ? "Edit profile" : "Sign in"}
            className="h-10 w-10 items-center justify-center active:opacity-60"
          >
            <PencilLine size={20} color="#121212" strokeWidth={2.1} />
          </Pressable>
        </View>

        <View className="mb-6 mt-2 items-center">
          <View className="relative">
            <Pressable
              onPress={() => setPhotoViewerOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="View profile photo"
              className="active:opacity-90"
            >
              <UserAvatar
                fullName={user ? user.fullName : "Guest"}
                presetId="sage"
                avatarUri={user?.avatarUri}
                size={88}
              />
            </Pressable>
            <Pressable
              onPress={handleAvatarCameraPress}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Change profile photo"
              className="absolute bottom-0 right-0 h-[26px] w-[26px] items-center justify-center rounded-full active:opacity-80"
              style={{
                backgroundColor: theme.charcoal,
                borderWidth: 2,
                borderColor: theme.surface,
              }}
            >
              <Camera size={12} color={theme.surface} strokeWidth={2.2} />
            </Pressable>
          </View>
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
              style={{ backgroundColor: status === "authenticated" ? theme.charcoal : theme.mid }}
            >
              <Text
                className="text-[10px] font-bold"
                style={{ color: status === "authenticated" ? theme.surface : "#121212" }}
              >
                {status === "authenticated" ? "Signed in" : "Guest"}
              </Text>
            </View>
          </View>
          <Text numberOfLines={1} className="mt-0.5 text-[13px]" style={{ color: theme.muted }}>
            {user ? user.email : "Using local guest workspace"}
          </Text>

          {status !== "authenticated" ? (
            <View className="mt-4 w-full max-w-[260px]">
              <PrimaryButton
                label="Sign in / Sign up"
                onPress={() => openSubRoute("sign_in")}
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
          <View className="mb-5 rounded-[22px] p-4" style={theme.frostedCard}>
            <Text className="text-[13px] font-extrabold" style={{ color: "#121212" }}>
              Import guest workspace?
            </Text>
            <Text className="mt-1 text-[12px] leading-4" style={{ color: theme.muted }}>
              Copy guest tasks, goals, and streaks into your signed-in account without deleting guest data.
            </Text>
            <View className="mt-3 flex-row gap-2.5">
              <Pressable
                onPress={handleMigrateGuest}
                accessibilityRole="button"
                accessibilityLabel="Copy guest data"
                className="flex-1 items-center justify-center rounded-xl py-2.5 active:opacity-85"
                style={{ backgroundColor: theme.charcoal }}
              >
                <Text className="text-[12px] font-bold" style={{ color: theme.surface }}>
                  Copy data
                </Text>
              </Pressable>
              <Pressable
                onPress={dismissGuestMigration}
                accessibilityRole="button"
                accessibilityLabel="Not now"
                className="flex-1 items-center justify-center rounded-xl py-2.5 active:opacity-80"
                style={{ backgroundColor: theme.mid }}
              >
                <Text className="text-[12px] font-bold" style={{ color: "#121212" }}>
                  Not now
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        <Text
          className="mb-3 px-1 text-[14px] font-extrabold tracking-tight"
          style={{ color: "#121212" }}
        >
          Your activity
        </Text>
        <View className="gap-3">
          <View className="flex-row gap-3">
            {renderCard(activityCards[0])}
            {renderCard(activityCards[1])}
          </View>
          <View className="flex-row gap-3">
            {renderCard(activityCards[2])}
            {renderCard(activityCards[3])}
          </View>
          {renderCard(activityCards[4])}
        </View>

        <View className="mt-5 overflow-hidden rounded-[26px]" style={theme.frostedCard}>
          <MenuActionRow label="Edit profile" Icon={UserRoundPen} onPress={() => openSubRoute("edit_profile")} />
          <MenuActionRow label="Settings" Icon={Settings} onPress={() => openSubRoute("settings")} />
          <MenuActionRow label="Change password" Icon={KeyRound} onPress={() => openSubRoute("change_password")} />
          {status === "authenticated" ? (
            <MenuActionRow label="Logout" Icon={LogOut} onPress={() => setLogoutModalOpen(true)} last />
          ) : (
            <MenuActionRow label="Sign in" Icon={LogIn} onPress={() => openSubRoute("sign_in")} last />
          )}
        </View>
      </ScrollView>

      {/* Sub-routes slide in right->left and out left->right while main ScrollView stays mounted */}
      {route !== "main" ? (
        <SubRouteSlideOverlay
          width={containerSize.width}
          closing={subRouteClosing}
          onCloseComplete={finishCloseSubRoute}
        >
          <ScreenGradientBackground />
          {route === "sign_in" || route === "sign_up" ? (
            <AuthView
              mode={route}
              onModeChange={(nextMode) => setRoute(nextMode)}
              onSuccess={handleAuthSuccess}
              onBack={closeSubRoute}
            />
          ) : route === "edit_profile" ? (
            <EditProfileView
              onBack={closeSubRoute}
              onOpenSignIn={() => openSubRoute("sign_in")}
              onSaveSuccess={() => {
                closeSubRoute();
                showToast("Profile updated successfully");
              }}
            />
          ) : route === "settings" ? (
            <SettingsView onBack={closeSubRoute} />
          ) : route === "change_password" ? (
            <ChangePasswordView
              onBack={closeSubRoute}
              onOpenSignIn={() => openSubRoute("sign_in")}
              onSaveSuccess={(message) => {
                closeSubRoute();
                showToast(message);
              }}
            />
          ) : null}
        </SubRouteSlideOverlay>
      ) : null}

      {toastMessage ? (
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
          <CheckCircle2 size={17} color={theme.mid} strokeWidth={2.4} />
          <Text className="text-[13px] font-semibold" style={{ color: theme.surface }}>
            {toastMessage}
          </Text>
        </View>
      ) : null}

      {activeSnapshot ? (
        <SharedActivityOverlay
          snapshot={activeSnapshot}
          containerSize={containerSize}
          ownerId={ownerId}
          details={details}
          closing={overlayClosing}
          onCloseRequest={requestCloseActivityOverlay}
          onCloseComplete={finishCloseActivityOverlay}
        />
      ) : null}

      <Modal
        visible={photoViewerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPhotoViewerOpen(false)}
      >
        <View
          className="flex-1 items-center justify-center"
          style={{ backgroundColor: "rgba(18, 18, 18, 0.94)" }}
        >
          <Pressable
            className="absolute inset-0"
            onPress={() => setPhotoViewerOpen(false)}
            accessibilityRole="button"
            accessibilityLabel="Close profile photo"
          />
          <Pressable
            onPress={() => setPhotoViewerOpen(false)}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            className="absolute left-5 top-12 z-10 h-11 w-11 items-center justify-center active:opacity-60"
          >
            <Undo2 size={24} color={theme.surface} strokeWidth={2.2} />
          </Pressable>
          <View onStartShouldSetResponder={() => true}>
            {user?.avatarUri ? (
              <Image
                source={{ uri: user.avatarUri }}
                style={{
                  width: Math.min(containerSize.width - 32, 340),
                  height: Math.min(containerSize.width - 32, 340),
                  borderRadius: 24,
                }}
                resizeMode="cover"
                accessibilityLabel={`${user.fullName} profile photo`}
              />
            ) : (
              <UserAvatar
                fullName={user ? user.fullName : "Guest"}
                presetId="sage"
                size={220}
              />
            )}
          </View>
        </View>
      </Modal>

      <Modal
        visible={photoModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPhotoModalOpen(false)}
      >
        <View
          className="flex-1 items-center justify-center px-6"
          style={{ backgroundColor: "rgba(18, 18, 18, 0.5)" }}
        >
          <Pressable
            className="absolute inset-0"
            onPress={() => setPhotoModalOpen(false)}
            accessibilityRole="button"
            accessibilityLabel="Close photo options"
          />
          <View
            className="w-full max-w-[320px] rounded-[24px] p-5"
            style={{ backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.slate }}
          >
            <Text className="mb-3 text-[18px] font-extrabold tracking-tight" style={{ color: "#121212" }}>
              Profile photo
            </Text>

            {photoError ? <StatusBanner tone="error" message={photoError} /> : null}

            <Pressable
              onPress={() => void handleTakePhoto()}
              accessibilityRole="button"
              accessibilityLabel="Take photo with camera"
              className="flex-row items-center gap-3 py-3.5 active:opacity-75"
              style={{ borderBottomWidth: 1, borderBottomColor: hexToRgba(theme.slate, 0.3) }}
            >
              <View className="h-9 w-9 items-center justify-center rounded-xl" style={{ backgroundColor: theme.mid }}>
                <Camera size={17} color="#121212" strokeWidth={2.2} />
              </View>
              <Text className="text-[14px] font-bold" style={{ color: "#121212" }}>
                Take photo
              </Text>
            </Pressable>

            <Pressable
              onPress={() => void handleUploadPhoto()}
              accessibilityRole="button"
              accessibilityLabel="Upload photo from gallery"
              className="flex-row items-center gap-3 py-3.5 active:opacity-75"
              style={{
                borderBottomWidth: user?.avatarUri ? 1 : 0,
                borderBottomColor: hexToRgba(theme.slate, 0.3),
              }}
            >
              <View className="h-9 w-9 items-center justify-center rounded-xl" style={{ backgroundColor: theme.mid }}>
                <ImagePlus size={17} color="#121212" strokeWidth={2.2} />
              </View>
              <Text className="text-[14px] font-bold" style={{ color: "#121212" }}>
                Upload from gallery
              </Text>
            </Pressable>

            {user?.avatarUri ? (
              <Pressable
                onPress={() => void handleRemovePhoto()}
                accessibilityRole="button"
                accessibilityLabel="Remove profile photo"
                className="flex-row items-center gap-3 py-3.5 active:opacity-75"
              >
                <View className="h-9 w-9 items-center justify-center rounded-xl" style={{ backgroundColor: hexToRgba(theme.slate, 0.35) }}>
                  <Trash2 size={17} color={theme.charcoal} strokeWidth={2.1} />
                </View>
                <Text className="text-[14px] font-bold" style={{ color: theme.charcoal }}>
                  Remove photo
                </Text>
              </Pressable>
            ) : null}

            <Pressable
              onPress={() => setPhotoModalOpen(false)}
              accessibilityRole="button"
              accessibilityLabel="Cancel"
              className="mt-3 min-h-[42px] items-center justify-center rounded-2xl active:opacity-80"
              style={{ backgroundColor: theme.mid }}
            >
              <Text className="text-[13px] font-extrabold" style={{ color: "#121212" }}>
                Cancel
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>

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
            style={{ backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.slate }}
          >
            <Text className="text-[19px] font-extrabold tracking-tight" style={{ color: "#121212" }}>
              Log out
            </Text>
            <Text className="mt-2 text-[13px] leading-5" style={{ color: theme.muted }}>
              Are you sure you want to log out? Your account and stored data will not be deleted.
            </Text>
            <View className="mt-5 flex-row gap-2.5">
              <Pressable
                onPress={() => setLogoutModalOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Cancel logout"
                className="min-h-[44px] flex-1 items-center justify-center rounded-2xl active:opacity-80"
                style={{ backgroundColor: theme.mid }}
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
                style={{ backgroundColor: theme.charcoal }}
              >
                <Text className="text-[13px] font-extrabold" style={{ color: theme.surface }}>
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
  hideContent = false,
  onRegisterRef,
  onPress,
  playArrow,
  onArrowDone,
}: {
  card: CardData;
  hideContent?: boolean;
  onRegisterRef: (node: ComponentRef<typeof View> | null) => void;
  onPress: (card: CardData, texts: CardTextNodes) => void;
  playArrow: boolean;
  onArrowDone: () => void;
}) {
  const theme = useTheme();
  const titleRef = useRef<TextNode>(null);
  const numberRef = useRef<TextNode>(null);
  const subtitleRef = useRef<TextNode>(null);

  return (
    <View ref={onRegisterRef} collapsable={false} style={{ flex: 1 }}>
      <Pressable
        onPress={() =>
          onPress(card, {
            title: titleRef.current,
            number: numberRef.current,
            subtitle: subtitleRef.current,
          })
        }
        accessibilityRole="button"
        accessibilityLabel={`${card.title}: ${card.value}, view details`}
        className="relative rounded-[22px]"
        style={{
          ...theme.frostedCard,
          padding: 16,
          minHeight: card.fullWidth ? 82 : 104,
          justifyContent: "space-between",
        }}
      >
        {/* Absolutely positioned, so it never moves the other elements */}
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            right: 14,
            top: 14,
            width: 28,
            height: 28,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "transparent",
            opacity: hideContent ? 0 : 1,
          }}
        >
          {playArrow ? (
            <LottieView
              source={ARROW_ANIMATION}
              autoPlay
              loop={false}
              renderMode="SOFTWARE"
              onAnimationFinish={onArrowDone}
              style={{ width: 22, height: 22, backgroundColor: "transparent" }}
            />
          ) : (
            <ArrowUpRight size={16} color="#121212" strokeWidth={2.8} />
          )}
        </View>
        <View style={{ paddingRight: 34, opacity: hideContent ? 0 : 1 }}>
          <Text ref={titleRef} numberOfLines={1} style={CARD_TITLE}>
            {card.title}
          </Text>
        </View>
        <View
          style={[
            { opacity: hideContent ? 0 : 1, marginTop: card.fullWidth ? 4 : 8 },
            card.fullWidth
              ? { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" }
              : null,
          ]}
        >
          <Text ref={numberRef} style={CARD_NUMBER}>
            {card.value}
          </Text>
          <Text
            ref={subtitleRef}
            numberOfLines={1}
            style={[
              CARD_SUBTITLE,
              { color: theme.muted },
              card.fullWidth
                ? { width: WIDE_SUBTITLE_WIDTH, textAlign: "right", marginBottom: 4 }
                : null,
            ]}
          >
            {card.subtitle}
          </Text>
        </View>
      </Pressable>
    </View>
  );
}

const SUB_ROUTE_OPEN_MS = 300;
const SUB_ROUTE_CLOSE_MS = 260;

function SubRouteSlideOverlay({
  width,
  closing,
  onCloseComplete,
  children,
}: {
  width: number;
  closing: boolean;
  onCloseComplete: () => void;
  children: React.ReactNode;
}) {
  const safeWidth = Math.max(width, 1);
  const translateX = useSharedValue(safeWidth);

  useEffect(() => {
    if (!closing) {
      translateX.value = withTiming(0, {
        duration: SUB_ROUTE_OPEN_MS,
        easing: Easing.out(Easing.cubic),
      });
    } else {
      translateX.value = withTiming(
        safeWidth,
        {
          duration: SUB_ROUTE_CLOSE_MS,
          easing: Easing.in(Easing.cubic),
        },
        (finished) => {
          if (finished) runOnJS(onCloseComplete)();
        },
      );
    }
  }, [closing, onCloseComplete, safeWidth, translateX]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        { zIndex: 25, overflow: "hidden" },
        animatedStyle,
      ]}
    >
      {children}
    </Animated.View>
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
  const theme = useTheme();
  const spread = useSharedValue(0);
  const pulseOpacity = useSharedValue(0);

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

  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="relative flex-row items-center gap-3.5 overflow-hidden px-4 py-4"
      style={{
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: hexToRgba(theme.slate, 0.3),
      }}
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
      <View
        className="h-9 w-9 items-center justify-center rounded-xl"
        style={{ backgroundColor: hexToRgba(theme.mid, 0.65) }}
      >
        <Icon size={17} color="#121212" strokeWidth={2.1} />
      </View>
      <Text className="flex-1 text-[14.5px] font-bold" style={{ color: "#121212" }}>
        {label}
      </Text>
      <ChevronRight size={18} color={theme.muted} strokeWidth={2.2} />
    </Pressable>
  );
}