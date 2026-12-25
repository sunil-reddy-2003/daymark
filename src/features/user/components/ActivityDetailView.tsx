import { hexToRgba } from "../../../theme/themes";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTheme } from "../../../theme/useTheme";
import { Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import Animated, { SharedValue, interpolate, useAnimatedStyle } from "react-native-reanimated";
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Polygon,
  Polyline,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Flame,
  Target,
  Undo2,
} from "lucide-react-native";
import {
  DailyRangePoint,
  getDailyTasksRangeStats,
} from "../../dailyTasks/data/dailyTasks";
import {
  ActivityCategory,
  ActivityRecentItem,
  DetailedActivityStats,
} from "../types/user";
import CompletedHeaderBar from "../../../components/CompletedHeaderBar";
import { CARD_NUMBER, DETAIL_TITLE } from "./sharedText";

type FilterMode = "day" | "week" | "month" | "year" | "custom";

const FILTER_OPTIONS: { id: FilterMode; label: string; chartLabel: string }[] = [
  { id: "day", label: "Today", chartLabel: "Completion breakdown" },
  { id: "week", label: "This week", chartLabel: "Weekly bar chart" },
  { id: "month", label: "This month", chartLabel: "Monthly histogram" },
  { id: "year", label: "This year", chartLabel: "Yearly trend" },
  { id: "custom", label: "Custom range", chartLabel: "Custom range trend" },
];

const GOALS_FILTER_OPTIONS: { id: Exclude<FilterMode, "day" | "week">; label: string }[] = [
  { id: "month", label: "This month" },
  { id: "year", label: "This year" },
  { id: "custom", label: "Custom range" },
];

type StreakFilterMode = "all" | "0_50" | "50_100" | "100_150" | "custom";

const STREAK_FILTER_OPTIONS: { id: StreakFilterMode; label: string }[] = [
  { id: "all", label: "All" },
  { id: "0_50", label: "0–50" },
  { id: "50_100", label: "50–100" },
  { id: "100_150", label: "100–150" },
  { id: "custom", label: "Custom" },
];


function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function parseLocalDate(key: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return new Date();
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function formatShortDate(key: string): string {
  return parseLocalDate(key).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getPresetRange(mode: Exclude<FilterMode, "custom">): {
  startDate: string;
  endDate: string;
  label: string;
} {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (mode === "day") {
    const key = toDateKey(today);
    return {
      startDate: key,
      endDate: key,
      label: today.toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "short",
      }),
    };
  }
  if (mode === "week") {
    const dayOfWeek = today.getDay();
    const diffToMon = (dayOfWeek + 6) % 7;
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - diffToMon);
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    return {
      startDate: toDateKey(start),
      endDate: toDateKey(end),
      label: `${start.toLocaleDateString("en-IN", { day: "numeric", month: "short" })} – ${end.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`,
    };
  }
  if (mode === "month") {
    const start = new Date(today.getFullYear(), today.getMonth(), 1);
    const end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    return {
      startDate: toDateKey(start),
      endDate: toDateKey(end),
      label: today.toLocaleDateString("en-IN", { month: "long", year: "numeric" }),
    };
  }
  const start = new Date(today.getFullYear(), 0, 1);
  const end = new Date(today.getFullYear(), 11, 31);
  return {
    startDate: toDateKey(start),
    endDate: toDateKey(end),
    label: String(today.getFullYear()),
  };
}

interface ActivityDetailViewProps {
  category: ActivityCategory;
  ownerId: string;
  details: DetailedActivityStats;
  onBack: () => void;
  sharedProgress?: SharedValue<number>;
  closing?: boolean;
}

export default function ActivityDetailView({
  category,
  ownerId,
  details,
  onBack,
  sharedProgress,
  closing,
}: ActivityDetailViewProps) {
  const theme = useTheme();
  // Appears in one step on the last frame, so it never overlaps the moving copy
  const realSharedTextStyle = useAnimatedStyle(() => ({
    opacity: !sharedProgress || sharedProgress.value >= 0.999 ? 1 : 0,
  }));

  const realHeroSubtitleStyle = useAnimatedStyle(() => ({
    opacity: sharedProgress
      ? interpolate(sharedProgress.value, [0, 0.68, 0.9], [0, 0, 1], "clamp")
      : 1,
  }));

const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);  useEffect(() => {
    // go back to the top so the text lines up while closing
    if (closing) scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [closing]);

  const isDailyTasks = category === "daily_tasks";
  const isGoals = category === "goals";
  const isStreaks = category === "streaks";
  const hasFilter = isDailyTasks || isGoals || isStreaks;
  const todayKey = useMemo(() => toDateKey(new Date()), []);
  const [filterMode, setFilterMode] = useState<FilterMode>(() => (isGoals ? "month" : "day"));
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const [streakFilter, setStreakFilter] = useState<StreakFilterMode>("all");
  const [streakMin, setStreakMin] = useState(0);
  const [streakMax, setStreakMax] = useState(50);
  const [streakCustomModalOpen, setStreakCustomModalOpen] = useState(false);
  const [draftStreakMin, setDraftStreakMin] = useState("0");
  const [draftStreakMax, setDraftStreakMax] = useState("50");
  const [streakCustomError, setStreakCustomError] = useState<string | null>(null);
  const [customStart, setCustomStart] = useState(todayKey);
  const [customEnd, setCustomEnd] = useState(todayKey);
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [draftStart, setDraftStart] = useState(todayKey);
  const [draftEnd, setDraftEnd] = useState(todayKey);
  const [customError, setCustomError] = useState<string | null>(null);
  const [pickerTarget, setPickerTarget] = useState<"start" | "end" | null>(null);
  const [pickerMonth, setPickerMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  const [recentExpanded, setRecentExpanded] = useState(false);

  const activeRange = useMemo(() => {
    if (filterMode === "custom") {
      return {
        startDate: customStart,
        endDate: customEnd,
        label: `${formatShortDate(customStart)} – ${formatShortDate(customEnd)}`,
      };
    }
    return getPresetRange(filterMode);
  }, [customEnd, customStart, filterMode]);

  const dailyRangeStats = useMemo(() => {
    if (!isDailyTasks) return null;
    return getDailyTasksRangeStats(
      activeRange.startDate,
      activeRange.endDate,
      filterMode,
      ownerId,
    );
  }, [activeRange.endDate, activeRange.startDate, filterMode, isDailyTasks, ownerId]);

  const activeFilterOptions = isGoals ? GOALS_FILTER_OPTIONS : FILTER_OPTIONS;
  const currentFilterMeta =
    FILTER_OPTIONS.find((opt) => opt.id === filterMode) ?? FILTER_OPTIONS[0];

  const filteredAchievedGoals = useMemo(() => {
    if (!isGoals) return [];
    return details.goals.achievedGoals.filter(
      (g) => g.completedDate >= activeRange.startDate && g.completedDate <= activeRange.endDate,
    );
  }, [activeRange.endDate, activeRange.startDate, details.goals.achievedGoals, isGoals]);

  const filteredStreakPlants = useMemo(() => {
    if (!isStreaks) return [];
    return details.streaks.plants.filter((p) => {
      if (streakFilter === "all") return true;
      if (streakFilter === "0_50") return p.streak >= 0 && p.streak <= 50;
      if (streakFilter === "50_100") return p.streak >= 50 && p.streak <= 100;
      if (streakFilter === "100_150") return p.streak >= 100 && p.streak <= 150;
      return p.streak >= streakMin && p.streak <= streakMax;
    });
  }, [details.streaks.plants, isStreaks, streakFilter, streakMax, streakMin]);

  const streakFilterLabel = useMemo(() => {
    if (streakFilter === "custom") return `${streakMin}–${streakMax}`;
    return STREAK_FILTER_OPTIONS.find((opt) => opt.id === streakFilter)?.label ?? "All";
  }, [streakFilter, streakMax, streakMin]);

  const handleSelectStreakFilter = (mode: StreakFilterMode) => {
    setFilterMenuOpen(false);
    if (mode === "custom") {
      setDraftStreakMin(String(streakMin));
      setDraftStreakMax(String(streakMax));
      setStreakCustomError(null);
      setStreakCustomModalOpen(true);
      return;
    }
    setStreakFilter(mode);
  };

  const applyCustomStreakRange = () => {
    const minVal = Number(draftStreakMin);
    const maxVal = Number(draftStreakMax);
    if (
      draftStreakMin.trim() === "" ||
      draftStreakMax.trim() === "" ||
      Number.isNaN(minVal) ||
      Number.isNaN(maxVal) ||
      minVal < 0
    ) {
      setStreakCustomError("Enter valid non-negative numbers.");
      return;
    }
    if (maxVal < minVal) {
      setStreakCustomError("Max days cannot be less than min days.");
      return;
    }
    setStreakMin(Math.floor(minVal));
    setStreakMax(Math.floor(maxVal));
    setStreakFilter("custom");
    setStreakCustomModalOpen(false);
  };

  const handleSelectFilter = (mode: FilterMode) => {
    setFilterMenuOpen(false);
    if (mode === "custom") {
      setDraftStart(customStart);
      setDraftEnd(customEnd);
      setCustomError(null);
      setCustomModalOpen(true);
      return;
    }
    setFilterMode(mode);
  };

  const applyCustomRange = () => {
    if (draftEnd < draftStart) {
      setCustomError("End date cannot be earlier than start date.");
      return;
    }
    setCustomStart(draftStart);
    setCustomEnd(draftEnd);
    setFilterMode("custom");
    setCustomModalOpen(false);
  };

  const openDatePicker = (target: "start" | "end") => {
    const base = parseLocalDate(target === "start" ? draftStart : draftEnd);
    setPickerMonth(new Date(base.getFullYear(), base.getMonth(), 1));
    setPickerTarget(target);
  };

  const calendarWeeks = useMemo(() => {
    const y = pickerMonth.getFullYear();
    const m = pickerMonth.getMonth();
    const first = new Date(y, m, 1).getDay();
    const days = new Date(y, m + 1, 0).getDate();
    const cells: (number | null)[] = [
      ...Array(first).fill(null),
      ...Array.from({ length: days }, (_, i) => i + 1),
    ];
    while (cells.length < 42) cells.push(null);
    const weeks: (number | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
    return weeks;
  }, [pickerMonth]);

  let title = "Activity";
  let heroValue = "0";
  let heroSubtitle = "";
  let tiles: { label: string; value: string }[] = [];
  let recent: ActivityRecentItem[] = [];
  let emptyRecent = "No activity yet.";
  let Icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }> =
    CheckCircle2;

  switch (category) {
    case "daily_tasks": {
      const s = dailyRangeStats!;
      title = "Daily tasks";
      heroValue = String(s.completed);
      heroSubtitle = activeRange.label;
      tiles = [
        { label: "Completed", value: String(s.completed) },
        { label: "Pending", value: String(s.pending) },
        { label: "Total tasks", value: String(s.total) },
        { label: "Completion rate", value: `${s.rate}%` },
      ];
      recent = s.recent;
      emptyRecent = "No tasks scheduled in this period.";
      Icon = CheckCircle2;
      break;
    }
    case "common_tasks": {
      const c = details.commonTasks;
      title = "Common tasks";
      heroValue = String(c.completed);
      heroSubtitle = "completed";
      tiles = [
        { label: "Completed", value: String(c.completed) },
        { label: "Pending", value: String(c.pending) },
        { label: "Total tasks", value: String(c.total) },
        { label: "Completion rate", value: `${c.total > 0 ? Math.round((c.completed / c.total) * 100) : 0}%` },
      ];
      recent = c.recent;
      emptyRecent = "No common tasks yet.";
      Icon = ClipboardList;
      break;
    }
    case "goals": {
      const g = details.goals;
      title = "Goals";
      heroValue = String(filteredAchievedGoals.length);
      heroSubtitle = activeRange.label;
      tiles = [
        { label: "Active", value: String(g.active) },
        { label: "Paused", value: String(g.paused) },
        { label: "Achieved", value: String(filteredAchievedGoals.length) },
        { label: "Total goals", value: String(g.total) },
      ];
      recent = g.recent;
      emptyRecent = "No goals yet.";
      Icon = Target;
      break;
    }
    case "streaks": {
      const filteredBest = filteredStreakPlants.reduce((max, p) => Math.max(max, p.streak), 0);
      const filteredCheckedIn = filteredStreakPlants.filter((p) => p.checkedInToday).length;
      const filteredRemaining = Math.max(0, filteredStreakPlants.length - filteredCheckedIn);
      title = "Streaks";
      heroValue = `${filteredBest}d`;
      heroSubtitle = streakFilter === "all" ? "best streak" : `best in ${streakFilterLabel}d`;
      tiles = [
        { label: "Checked in today", value: String(filteredCheckedIn) },
        { label: "Remaining today", value: String(filteredRemaining) },
        { label: "Total habits", value: String(filteredStreakPlants.length) },
        { label: "Best streak", value: `${filteredBest}d` },
      ];
      recent = details.streaks.recent;
      emptyRecent = "No streaks in this range.";
      Icon = Flame;
      break;
    }
    case "diary": {
      title = "Diary";
      heroValue = String(details.diary.totalEntries);
      heroSubtitle = "entries";
      tiles = [
        { label: "Saved entries", value: String(details.diary.totalEntries) },
        { label: "Status", value: "Locked" },
      ];
      recent = [];
      emptyRecent = "Pending encryption design.";
      Icon = BookOpen;
      break;
    }
  }

  return (
    <ScrollView
      ref={scrollRef}
      className="flex-1"
      contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120, paddingTop: 12 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Top Bar: title is pinned to the exact spot where the moving title stops */}
      <View style={{ height: 40, marginBottom: 16 }}>
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Back to profile"
          className="items-center justify-center active:opacity-60"
          style={{ width: 40, height: 40 }}
        >
          <Undo2 size={21} color="#121212" strokeWidth={2.2} />
        </Pressable>
        <Animated.Text
          numberOfLines={1}
          style={[DETAIL_TITLE, { position: "absolute", left: 52, top: 7 }, realSharedTextStyle]}
        >
          {title}
        </Animated.Text>
      </View>

      {/* Hero Card — Filter Dropdown sits inside at the top-right slot for Daily tasks */}
      <View className="rounded-[24px]" style={[theme.frostedCard, { padding: 20 }]}>
        <View className="flex-row items-center justify-between">
          <Animated.View className="min-w-0 flex-1 pr-3">
            {/* Drawn exactly like the moving number: card text scaled by 36/26 */}
            <View style={{ height: 40 }}>
              <Animated.Text
                style={[
                  CARD_NUMBER,
                  {
                    position: "absolute",
                    left: 0,
                    top: (40 - 32 * (36 / 26)) / 2,
                    width: 240,
                    transformOrigin: "left top",
                    transform: [{ scale: 36 / 26 }],
                  },
                  realSharedTextStyle,
                ]}
              >
                {heroValue}
              </Animated.Text>
            </View>
            <Animated.Text
              numberOfLines={1}
              style={[
                { marginTop: 2, fontSize: 12, lineHeight: 16, fontWeight: "600", color: theme.muted },
                realHeroSubtitleStyle,
              ]}
            >
              {heroSubtitle}
            </Animated.Text>
          </Animated.View>
          {hasFilter ? (
            <Pressable
              onPress={() => setFilterMenuOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={`Filter: ${currentFilterMeta.label}`}
              className="flex-row items-center gap-1.5 rounded-full px-3.5 py-2 active:opacity-80"
              style={{
                backgroundColor: theme.charcoal,
                borderWidth: 1,
                borderColor: hexToRgba(theme.surface, 0.25),
              }}
            >
              <Text className="text-[12px] font-bold" style={{ color: theme.surface }}>
                {isStreaks ? streakFilterLabel : currentFilterMeta.label}
              </Text>
              <ChevronDown size={14} color={theme.mid} strokeWidth={2.4} />
            </Pressable>
          ) : (
            <View
              className="h-12 w-12 items-center justify-center rounded-[18px]"
              style={{ backgroundColor: theme.mid }}
            >
              <Icon size={23} color="#121212" strokeWidth={2.1} />
            </View>
          )}
        </View>

        {isDailyTasks && dailyRangeStats ? (
          <View className="mt-4">
            <Text className="mb-2 text-[11px] font-bold uppercase tracking-wide" style={{ color: theme.muted }}>
              {currentFilterMeta.chartLabel}
            </Text>
            {filterMode === "day" ? (
              <DailyPieChart
                completed={dailyRangeStats.completed}
                pending={dailyRangeStats.pending}
                rate={dailyRangeStats.rate}
              />
            ) : filterMode === "week" ? (
              <WeeklyBarChart points={dailyRangeStats.points} />
            ) : filterMode === "month" ? (
              <MonthlyHistogram points={dailyRangeStats.points} />
            ) : (
              <TrendLineGraph points={dailyRangeStats.points} />
            )}
          </View>
        ) : category === "common_tasks" ? (
          <View className="mt-4">
            <Text className="mb-2 text-[11px] font-bold uppercase tracking-wide" style={{ color: theme.muted }}>
              Completion breakdown
            </Text>
            <DailyPieChart
              completed={details.commonTasks.completed}
              pending={details.commonTasks.pending}
              rate={
                details.commonTasks.total > 0
                  ? Math.round((details.commonTasks.completed / details.commonTasks.total) * 100)
                  : 0
              }
              totalLabel="Total tasks"
            />
          </View>
        ) : category === "goals" ? (
          <View className="mt-4">
            <Text className="mb-2 text-[11px] font-bold uppercase tracking-wide" style={{ color: theme.muted }}>
              Mountain summits reached
            </Text>
            <GoalMountainSummitChart achievedGoals={filteredAchievedGoals} />
          </View>
        ) : category === "streaks" ? (
          <View className="mt-4">
            <Text className="mb-2 text-[11px] font-bold uppercase tracking-wide" style={{ color: theme.muted }}>
              Streak garden
            </Text>
            <StreakPlantGardenChart plants={filteredStreakPlants} />
          </View>
        ) : null}
      </View>

      {/* Responsive Power BI-style KPI Tile Grid */}
      <View className="mt-3.5 gap-2.5">
        {Array.from({ length: Math.ceil(tiles.length / 2) }).map((_, rowIdx) => (
          <View key={`kpi-row-${rowIdx}`} className="flex-row gap-2.5">
            {tiles.slice(rowIdx * 2, rowIdx * 2 + 2).map((tile) => (
              <View
                key={tile.label}
                className="flex-1 rounded-[20px] px-4 py-3.5"
                style={theme.frostedCard}
              >
                <Text className="text-[23px] font-extrabold tracking-tight" style={{ color: "#121212" }}>
                  {tile.value}
                </Text>
                <Text numberOfLines={1} className="mt-0.5 text-[11px] font-semibold" style={{ color: theme.muted }}>
                  {tile.label}
                </Text>
              </View>
            ))}
          </View>
        ))}
      </View>

      {/* Collapsible Recent Activity — reuses Home/Tasks CompletedHeaderBar ripple interaction */}
      <View className="mt-4 overflow-hidden rounded-[22px]" style={theme.frostedCard}>
        <CompletedHeaderBar
          label="Recent activity"
          count={recent.length}
          expanded={recentExpanded}
          onPress={() => setRecentExpanded((open) => !open)}
        />

        {recentExpanded ? (
          <View className="px-4 pb-2">
            {recent.length === 0 ? (
              <Text className="py-3 text-center text-[12px]" style={{ color: theme.muted }}>
                {emptyRecent}
              </Text>
            ) : (
              recent.map((item, idx) => (
                <View
                  key={item.id}
                  className="py-2.5"
                  style={{
                    borderTopWidth: idx === 0 ? 1 : 0,
                    borderBottomWidth: idx === recent.length - 1 ? 0 : 1,
                    borderColor: hexToRgba(theme.slate, 0.28),
                  }}
                >
                  <Text numberOfLines={1} className="text-[13.5px] font-bold" style={{ color: "#121212" }}>
                    {item.title}
                  </Text>
                  <Text className="mt-0.5 text-[11px] font-medium" style={{ color: theme.muted }}>
                    {item.meta}
                  </Text>
                </View>
              ))
            )}
          </View>
        ) : null}
      </View>

      {/* Filter Dropdown Modal */}
      <Modal
        visible={filterMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setFilterMenuOpen(false)}
      >
        <View
          className="flex-1 items-center justify-center px-6"
          style={{ backgroundColor: "rgba(18, 18, 18, 0.45)" }}
        >
          <Pressable
            className="absolute inset-0"
            onPress={() => setFilterMenuOpen(false)}
            accessibilityRole="button"
            accessibilityLabel="Close filter menu"
          />
          <View
            className="w-full max-w-[300px] rounded-[24px] px-5 py-4"
            style={{ backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.slate }}
          >
            <Text className="mb-2 text-[16px] font-extrabold" style={{ color: "#121212" }}>
              {isStreaks ? "Streak range (days)" : "Time period"}
            </Text>
            {isStreaks
              ? STREAK_FILTER_OPTIONS.map((option, idx) => {
                  const selected = streakFilter === option.id;
                  return (
                    <Pressable
                      key={option.id}
                      onPress={() => handleSelectStreakFilter(option.id)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      className="flex-row items-center gap-3 py-3 active:opacity-75"
                      style={{
                        borderBottomWidth: idx === STREAK_FILTER_OPTIONS.length - 1 ? 0 : 1,
                        borderBottomColor: hexToRgba(theme.slate, 0.3),
                      }}
                    >
                      <View
                        className="h-5 w-5 items-center justify-center rounded-full border-2"
                        style={{ borderColor: selected ? theme.charcoal : theme.slate }}
                      >
                        {selected ? (
                          <View
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: theme.charcoal }}
                          />
                        ) : null}
                      </View>
                      <Text
                        className={`text-[14px] ${selected ? "font-extrabold" : "font-semibold"}`}
                        style={{ color: "#121212" }}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })
              : activeFilterOptions.map((option, idx) => {
                  const selected = filterMode === option.id;
                  return (
                    <Pressable
                      key={option.id}
                      onPress={() => handleSelectFilter(option.id)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      className="flex-row items-center gap-3 py-3 active:opacity-75"
                      style={{
                        borderBottomWidth: idx === activeFilterOptions.length - 1 ? 0 : 1,
                        borderBottomColor: hexToRgba(theme.slate, 0.3),
                      }}
                    >
                      <View
                        className="h-5 w-5 items-center justify-center rounded-full border-2"
                        style={{ borderColor: selected ? theme.charcoal : theme.slate }}
                      >
                        {selected ? (
                          <View
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: theme.charcoal }}
                          />
                        ) : null}
                      </View>
                      <Text
                        className={`text-[14px] ${selected ? "font-extrabold" : "font-semibold"}`}
                        style={{ color: "#121212" }}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
          </View>
        </View>
      </Modal>

      {/* Custom Streak Day Range Modal */}
      <Modal
        visible={streakCustomModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setStreakCustomModalOpen(false)}
      >
        <View
          className="flex-1 items-center justify-center px-6"
          style={{ backgroundColor: "rgba(18, 18, 18, 0.45)" }}
        >
          <Pressable
            className="absolute inset-0"
            onPress={() => setStreakCustomModalOpen(false)}
          />
          <View
            className="w-full max-w-[320px] rounded-[24px] p-5"
            style={{ backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.slate }}
          >
            <Text className="mb-3 text-[16px] font-extrabold" style={{ color: "#121212" }}>
              Custom streak range
            </Text>
            <View className="flex-row gap-2.5">
              <View className="flex-1">
                <Text className="mb-1 text-[10.5px] font-bold" style={{ color: theme.muted }}>
                  Min days
                </Text>
                <TextInput
                  value={draftStreakMin}
                  onChangeText={(v) => {
                    setDraftStreakMin(v.replace(/[^0-9]/g, ""));
                    setStreakCustomError(null);
                  }}
                  keyboardType="number-pad"
                  maxLength={5}
                  placeholder="0"
                  placeholderTextColor={theme.muted}
                  className="min-h-[44px] rounded-xl px-3 text-[14px] font-bold"
                  style={{
                    backgroundColor: theme.mid,
                    borderWidth: 1,
                    borderColor: theme.slate,
                    color: "#121212",
                  }}
                />
              </View>
              <View className="flex-1">
                <Text className="mb-1 text-[10.5px] font-bold" style={{ color: theme.muted }}>
                  Max days
                </Text>
                <TextInput
                  value={draftStreakMax}
                  onChangeText={(v) => {
                    setDraftStreakMax(v.replace(/[^0-9]/g, ""));
                    setStreakCustomError(null);
                  }}
                  keyboardType="number-pad"
                  maxLength={5}
                  placeholder="50"
                  placeholderTextColor={theme.muted}
                  className="min-h-[44px] rounded-xl px-3 text-[14px] font-bold"
                  style={{
                    backgroundColor: theme.mid,
                    borderWidth: 1,
                    borderColor: theme.slate,
                    color: "#121212",
                  }}
                />
              </View>
            </View>
            {streakCustomError ? (
              <Text className="mt-2 text-[11px] font-semibold" style={{ color: theme.charcoal }}>
                {streakCustomError}
              </Text>
            ) : null}
            <View className="mt-4 flex-row justify-end">
              <Pressable
                onPress={applyCustomStreakRange}
                className="rounded-xl px-5 py-2.5 active:opacity-85"
                style={{ backgroundColor: theme.charcoal }}
              >
                <Text className="text-[13px] font-extrabold" style={{ color: theme.surface }}>
                  Apply
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Custom Date Range Modal */}
      <Modal
        visible={customModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCustomModalOpen(false)}
      >
        <View
          className="flex-1 items-center justify-center px-6"
          style={{ backgroundColor: "rgba(18, 18, 18, 0.45)" }}
        >
          <Pressable
            className="absolute inset-0"
            onPress={() => setCustomModalOpen(false)}
          />
          <View
            className="w-full max-w-[340px] rounded-[24px] p-5"
            style={{ backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.slate }}
          >
            <Text className="mb-3 text-[16px] font-extrabold" style={{ color: "#121212" }}>
              Custom range
            </Text>
            <View className="flex-row gap-2.5">
              <Pressable
                onPress={() => openDatePicker("start")}
                className="flex-1 rounded-xl px-3 py-2.5"
                style={{ backgroundColor: theme.mid, borderWidth: 1, borderColor: theme.slate }}
              >
                <Text className="text-[9.5px] font-semibold" style={{ color: theme.muted }}>
                  From
                </Text>
                <Text className="mt-0.5 text-[12px] font-bold" style={{ color: "#121212" }}>
                  {formatShortDate(draftStart)}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => openDatePicker("end")}
                className="flex-1 rounded-xl px-3 py-2.5"
                style={{ backgroundColor: theme.mid, borderWidth: 1, borderColor: theme.slate }}
              >
                <Text className="text-[9.5px] font-semibold" style={{ color: theme.muted }}>
                  To
                </Text>
                <Text className="mt-0.5 text-[12px] font-bold" style={{ color: "#121212" }}>
                  {formatShortDate(draftEnd)}
                </Text>
              </Pressable>
            </View>
            {customError ? (
              <Text className="mt-2 text-[11px] font-semibold" style={{ color: theme.charcoal }}>
                {customError}
              </Text>
            ) : null}
            <View className="mt-4 flex-row justify-end">
              <Pressable
                onPress={applyCustomRange}
                className="rounded-xl px-5 py-2.5 active:opacity-85"
                style={{ backgroundColor: theme.charcoal }}
              >
                <Text className="text-[13px] font-extrabold" style={{ color: theme.surface }}>
                  Apply
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Date Picker Modal */}
      <Modal
        visible={pickerTarget !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerTarget(null)}
      >
        <View
          className="flex-1 justify-center px-5"
          style={{ backgroundColor: "rgba(18, 18, 18, 0.48)" }}
        >
          <Pressable className="absolute inset-0" onPress={() => setPickerTarget(null)} />
          <View
            className="rounded-[24px] p-4"
            style={{ backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.slate }}
          >
            <View className="mb-3 flex-row items-center justify-between">
              <Pressable
                onPress={() => setPickerMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))}
                className="h-9 w-9 items-center justify-center"
              >
                <ChevronLeft size={21} color={theme.charcoal} strokeWidth={2.5} />
              </Pressable>
              <Text className="text-[15px] font-extrabold" style={{ color: "#121212" }}>
                {pickerMonth.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
              </Text>
              <Pressable
                onPress={() => setPickerMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))}
                className="h-9 w-9 items-center justify-center"
              >
                <ChevronRight size={21} color={theme.charcoal} strokeWidth={2.5} />
              </Pressable>
            </View>
            <View className="mb-1 flex-row">
              {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
                <Text
                  key={`${d}-${i}`}
                  className="py-1 text-center text-[10px] font-bold"
                  style={{ flex: 1, color: i === 0 ? "#B24C43" : theme.muted }}
                >
                  {d}
                </Text>
              ))}
            </View>
            {calendarWeeks.map((week, wIdx) => (
              <View key={`wk-${wIdx}`} className="flex-row">
                {week.map((day, dIdx) => {
                  if (day === null) {
                    return <View key={`bl-${wIdx}-${dIdx}`} style={{ flex: 1, height: 36 }} />;
                  }
                  const key = toDateKey(new Date(pickerMonth.getFullYear(), pickerMonth.getMonth(), day));
                  const selected = key === (pickerTarget === "end" ? draftEnd : draftStart);
                  return (
                    <Pressable
                      key={key}
                      onPress={() => {
                        setCustomError(null);
                        if (pickerTarget === "start") setDraftStart(key);
                        else setDraftEnd(key);
                        setPickerTarget(null);
                      }}
                      style={{ flex: 1, height: 36, alignItems: "center", justifyContent: "center" }}
                    >
                      <View
                        className="h-8 w-8 items-center justify-center rounded-full"
                        style={{ backgroundColor: selected ? theme.charcoal : "transparent" }}
                      >
                        <Text
                          className="text-[12px] font-semibold"
                          style={{ color: selected ? theme.surface : dIdx === 0 ? "#B24C43" : "#121212" }}
                        >
                          {day}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

function ChartLegend() {
  const theme = useTheme();
  return (
    <View
      style={{
        marginTop: 12,
        width: "100%",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 24,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          minWidth: 96,
        }}
      >
        <View
          style={{
            width: 10,
            height: 10,
            borderRadius: 2,
            backgroundColor: theme.charcoal,
            marginRight: 7,
          }}
        />
        <Text
          numberOfLines={1}
          style={{
            fontSize: 12,
            fontWeight: "500",
            color: theme.muted,
            minWidth: 76,
          }}
        >
          Completed
        </Text>
      </View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          minWidth: 78,
        }}
      >
        <View
          style={{
            width: 10,
            height: 10,
            borderRadius: 2,
            backgroundColor: theme.slate,
            opacity: 0.65,
            marginRight: 7,
          }}
        />
        <Text
          numberOfLines={1}
          style={{
            fontSize: 12,
            fontWeight: "500",
            color: theme.muted,
            minWidth: 58,
          }}
        >
          Pending
        </Text>
      </View>
    </View>
  );
}

/** Single-day Pie / Donut Chart */
function DailyPieChart({
  completed,
  pending,
  rate,
  totalLabel = "Total today",
}: {
  completed: number;
  pending: number;
  rate: number;
  totalLabel?: string;
}) {
  const theme = useTheme();
  const size = 148;
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const total = completed + pending;
  const completedFrac = total > 0 ? completed / total : 0;
  const completedLen = completedFrac * circumference;

  return (
    <View className="flex-row items-center justify-between pt-1">
      <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
        <Svg width={size} height={size}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={total > 0 ? hexToRgba(theme.slate, 0.45) : hexToRgba(theme.slate, 0.25)}
            strokeWidth={strokeWidth}
            fill="none"
          />
          {completed > 0 ? (
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={theme.charcoal}
              strokeWidth={strokeWidth}
              fill="none"
              strokeDasharray={`${completedLen} ${circumference}`}
              strokeLinecap="round"
              rotation={-90}
              origin={`${size / 2}, ${size / 2}`}
            />
          ) : null}
        </Svg>
        <View style={{ position: "absolute", alignItems: "center", minWidth: 80 }}>
          <Text
            numberOfLines={1}
            style={{
              fontSize: 24,
              fontWeight: "800",
              color: "#121212",
              letterSpacing: -0.5,
              textAlign: "center",
              minWidth: 64,
            }}
          >
            {rate}%
          </Text>
          <Text
            numberOfLines={1}
            style={{
              fontSize: 10.5,
              fontWeight: "600",
              color: theme.muted,
              textAlign: "center",
              minWidth: 72,
            }}
          >
            {total === 0 ? "No tasks" : "Done"}
          </Text>
        </View>
      </View>

      <View className="flex-1 gap-3 pl-5">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-2">
            <View className="h-3 w-3 rounded-full" style={{ backgroundColor: theme.charcoal }} />
            <Text className="text-[12.5px] font-semibold" style={{ color: "#121212" }}>
              Completed
            </Text>
          </View>
          <Text className="text-[13.5px] font-extrabold" style={{ color: "#121212" }}>
            {completed}
          </Text>
        </View>
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-2">
            <View className="h-3 w-3 rounded-full" style={{ backgroundColor: hexToRgba(theme.slate, 0.45) }} />
            <Text className="text-[12.5px] font-semibold" style={{ color: "#121212" }}>
              Pending
            </Text>
          </View>
          <Text className="text-[13.5px] font-extrabold" style={{ color: "#121212" }}>
            {pending}
          </Text>
        </View>
        <View
          className="flex-row items-center justify-between pt-2"
          style={{ borderTopWidth: 1, borderTopColor: hexToRgba(theme.slate, 0.35) }}
        >
          <Text className="text-[12px] font-semibold" style={{ color: theme.muted }}>
            {totalLabel}
          </Text>
          <Text className="text-[13.5px] font-extrabold" style={{ color: "#121212" }}>
            {total}
          </Text>
        </View>
      </View>
    </View>
  );
}

/** Weekly discrete stacked Bar Chart with values inside completed & pending portions */
function WeeklyBarChart({ points }: { points: DailyRangePoint[] }) {
  const theme = useTheme();
  const width = 300;
  const height = 166;
  const baselineY = 138;
  const maxBarH = 104;
  const maxVal = Math.max(1, ...points.map((p) => p.completed + p.pending));
  const count = Math.max(1, points.length);
  const slotW = width / count;
  const barW = Math.min(28, slotW * 0.62);

  return (
    <View>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        <Line x1={0} y1={baselineY - maxBarH} x2={width} y2={baselineY - maxBarH} stroke={hexToRgba(theme.slate, 0.25)} strokeDasharray="3 3" strokeWidth={1} />
        <Line x1={0} y1={baselineY} x2={width} y2={baselineY} stroke={hexToRgba(theme.muted, 0.32)} strokeWidth={1.2} />
        {points.map((p, idx) => {
          const cx = slotW * idx + slotW / 2;
          const x = cx - barW / 2;
          const total = p.completed + p.pending;
          // Ensure non-zero segments have enough height to show their value cleanly inside.
          const rawCompH = p.completed > 0 ? Math.max(18, (p.completed / maxVal) * maxBarH) : 0;
          const rawPendH = p.pending > 0 ? Math.max(18, (p.pending / maxVal) * maxBarH) : 0;
          const rawSum = rawCompH + rawPendH;
          const scale = rawSum > maxBarH ? maxBarH / rawSum : 1;
          const compH = rawCompH * scale;
          const pendH = rawPendH * scale;
          const compY = baselineY - compH;
          const pendY = compY - pendH;

          return (
            <React.Fragment key={`${p.label}-${idx}`}>
              {total === 0 ? (
                <Rect x={x} y={baselineY - 3} width={barW} height={3} rx={1.5} fill={hexToRgba(theme.slate, 0.25)} />
              ) : (
                <>
                  {pendH > 0 ? (
                    <>
                      <Rect x={x} y={pendY} width={barW} height={pendH} rx={3} fill={hexToRgba(theme.slate, 0.45)} />
                      <SvgText
                        x={cx}
                        y={pendY + pendH / 2 + 3.5}
                        fontSize={10}
                        fontWeight="800"
                        fill="#121212"
                        textAnchor="middle"
                      >
                        {p.pending}
                      </SvgText>
                    </>
                  ) : null}
                  {compH > 0 ? (
                    <>
                      <Rect x={x} y={compY} width={barW} height={compH} rx={3} fill={theme.charcoal} />
                      <SvgText
                        x={cx}
                        y={compY + compH / 2 + 3.5}
                        fontSize={10}
                        fontWeight="800"
                        fill={theme.surface}
                        textAnchor="middle"
                      >
                        {p.completed}
                      </SvgText>
                    </>
                  ) : null}
                </>
              )}
              <SvgText x={cx} y={baselineY + 18} fontSize={10.5} fontWeight="700" fill={theme.muted} textAnchor="middle">
                {p.label}
              </SvgText>
            </React.Fragment>
          );
        })}
      </Svg>
      <ChartLegend />
    </View>
  );
}

/** Monthly grouped 2-bar chart: flush Completed + Uncompleted bars per week with values inside */
function MonthlyHistogram({ points }: { points: DailyRangePoint[] }) {
  const theme = useTheme();
  const width = 320;
  const height = 168;
  const axisLeft = 12;
  const axisTop = 14;
  const baselineY = 136;
  const axisRight = width - 8;
  const plotW = axisRight - axisLeft;
  const maxBarH = 104;

  const weekCount = Math.max(1, points.length);
  const slotW = plotW / weekCount;
  const pairW = Math.min(44, slotW * 0.72);
  const barW = pairW / 2;

  const maxVal = Math.max(
    1,
    ...points.flatMap((p) => [p.completed, p.pending]),
  );

  return (
    <View>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        {/* L-shaped Axes (vertical left + horizontal bottom) */}
        <Line x1={axisLeft} y1={axisTop} x2={axisLeft} y2={baselineY} stroke={hexToRgba(theme.muted, 0.32)} strokeWidth={1.2} />
        <Line x1={axisLeft} y1={baselineY} x2={axisRight} y2={baselineY} stroke={hexToRgba(theme.muted, 0.32)} strokeWidth={1.2} />

        {points.map((p, idx) => {
          const cx = axisLeft + slotW * idx + slotW / 2;
          const leftX = cx - barW;
          const rightX = cx;

          const compH = p.completed > 0 ? Math.max(20, (p.completed / maxVal) * maxBarH) : 0;
          const pendH = p.pending > 0 ? Math.max(20, (p.pending / maxVal) * maxBarH) : 0;
          const compY = baselineY - compH;
          const pendY = baselineY - pendH;

          return (
            <React.Fragment key={`${p.label}-${idx}`}>
              {/* Left bar: Completed */}
              {compH > 0 ? (
                <>
                  <Rect
                    x={leftX}
                    y={compY}
                    width={barW}
                    height={compH}
                    fill={theme.charcoal}
                  />
                  <SvgText
                    x={leftX + barW / 2}
                    y={compY + compH / 2 + 3.5}
                    fontSize={10}
                    fontWeight="800"
                    fill={theme.surface}
                    textAnchor="middle"
                  >
                    {p.completed}
                  </SvgText>
                </>
              ) : (
                <Rect x={leftX} y={baselineY - 3} width={barW} height={3} fill={hexToRgba(theme.slate, 0.25)} />
              )}

              {/* Right bar: Uncompleted / Pending */}
              {pendH > 0 ? (
                <>
                  <Rect
                    x={rightX}
                    y={pendY}
                    width={barW}
                    height={pendH}
                    fill={theme.mid}
                    stroke={theme.slate}
                    strokeWidth={0.6}
                  />
                  <SvgText
                    x={rightX + barW / 2}
                    y={pendY + pendH / 2 + 3.5}
                    fontSize={10}
                    fontWeight="800"
                    fill="#121212"
                    textAnchor="middle"
                  >
                    {p.pending}
                  </SvgText>
                </>
              ) : (
                <Rect x={rightX} y={baselineY - 3} width={barW} height={3} fill={hexToRgba(theme.slate, 0.25)} />
              )}

              {/* Week label beneath the pair */}
              <SvgText
                x={cx}
                y={baselineY + 19}
                fontSize={10.5}
                fontWeight="700"
                fill={theme.muted}
                textAnchor="middle"
              >
                {`Week ${idx + 1}`}
              </SvgText>
            </React.Fragment>
          );
        })}
      </Svg>

      <ChartLegend />
    </View>
  );
}

/** Yearly / Custom smooth Line + Area Trend Graph — fits all points cleanly without scrolling */
function TrendLineGraph({ points }: { points: DailyRangePoint[] }) {
  const theme = useTheme();
  const isAngled = points.length > 8;
  const width = 320;
  const height = isAngled ? 174 : 166;
  const padX = 16;
  const baselineY = 132;
  const topY = 28;
  const chartH = baselineY - topY;
  const usableW = width - padX * 2;
  const maxVal = Math.max(1, ...points.map((p) => p.completed + p.pending));
  const stepX = points.length > 1 ? usableW / (points.length - 1) : 0;

  const compCoords = points.map((p, idx) => ({
    x: points.length === 1 ? width / 2 : padX + stepX * idx,
    y: baselineY - (p.completed / maxVal) * chartH,
    value: p.completed,
    label: p.label,
  }));

  const pendCoords = points.map((p, idx) => ({
    x: points.length === 1 ? width / 2 : padX + stepX * idx,
    y: baselineY - (p.pending / maxVal) * chartH,
  }));

  const compLine = compCoords.map((c) => `${c.x},${c.y}`).join(" ");
  const pendLine = pendCoords.map((c) => `${c.x},${c.y}`).join(" ");
  const areaPath =
    compCoords.length > 0
      ? `M ${compCoords[0].x},${baselineY} ` +
        compCoords.map((c) => `L ${c.x},${c.y}`).join(" ") +
        ` L ${compCoords[compCoords.length - 1].x},${baselineY} Z`
      : "";

  return (
    <View>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        <Defs>
          <LinearGradient id="daymark-trend-fill" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor={theme.charcoal} stopOpacity={0.28} />
            <Stop offset="100%" stopColor={theme.charcoal} stopOpacity={0.02} />
          </LinearGradient>
        </Defs>
        <Line x1={padX} y1={topY} x2={width - padX} y2={topY} stroke={hexToRgba(theme.slate, 0.25)} strokeDasharray="3 3" strokeWidth={1} />
        <Line x1={padX} y1={(topY + baselineY) / 2} x2={width - padX} y2={(topY + baselineY) / 2} stroke={hexToRgba(theme.slate, 0.25)} strokeDasharray="3 3" strokeWidth={1} />
        <Line x1={padX} y1={baselineY} x2={width - padX} y2={baselineY} stroke={hexToRgba(theme.muted, 0.32)} strokeWidth={1.2} />

        {areaPath ? <Path d={areaPath} fill="url(#daymark-trend-fill)" /> : null}

        {points.length > 1 ? (
          <>
            <Polyline
              points={pendLine}
              fill="none"
              stroke={theme.slate}
              strokeWidth={1.8}
              strokeDasharray="4 3"
              strokeLinejoin="round"
            />
            <Polyline
              points={compLine}
              fill="none"
              stroke={theme.charcoal}
              strokeWidth={2.4}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </>
        ) : null}

        {compCoords.map((c, idx) => (
          <React.Fragment key={`${c.label}-${idx}`}>
            <SvgText
              x={c.x}
              y={c.y - 8}
              fontSize={isAngled ? 8.5 : 9.5}
              fontWeight="800"
              fill="#121212"
              textAnchor="middle"
            >
              {c.value}
            </SvgText>
            <Circle cx={c.x} cy={c.y} r={3.2} fill={theme.charcoal} stroke={theme.surface} strokeWidth={1.1} />
            {isAngled ? (
              <SvgText
                x={c.x}
                y={baselineY + 14}
                fontSize={8.5}
                fontWeight="700"
                fill={theme.muted}
                textAnchor="end"
                transform={`rotate(-42 ${c.x} ${baselineY + 14})`}
              >
                {c.label}
              </SvgText>
            ) : (
              <SvgText
                x={c.x}
                y={baselineY + 18}
                fontSize={10}
                fontWeight="700"
                fill={theme.muted}
                textAnchor="middle"
              >
                {c.label}
              </SvgText>
            )}
          </React.Fragment>
        ))}
      </Svg>
      <ChartLegend />
    </View>
  );
}

/** Goals Mountain Summit visualization — peak height scales directly with duration in days */
function GoalMountainSummitChart({
  achievedGoals,
}: {
  achievedGoals: { id: string; name: string; durationDays: number; completedDate: string }[];
}) {
  const theme = useTheme();
  const isScrollable = achievedGoals.length > 4;
  const width = isScrollable ? Math.max(360, achievedGoals.length * 88) : 320;
  const height = 192;
  const baseY = 172;
  const minPeakH = 48;
  const maxPeakH = 128;

  const peaks = useMemo(() => {
    const count = achievedGoals.length;
    if (count === 0) return [];
    const maxDays = Math.max(1, ...achievedGoals.map((g) => g.durationDays));
    const minX = 56;
    const maxX = width - 56;
    return achievedGoals.map((goal, idx) => {
      const x = count === 1 ? width / 2 : minX + ((maxX - minX) / (count - 1)) * idx;
      const ratio = goal.durationDays / maxDays;
      const peakH = minPeakH + ratio * (maxPeakH - minPeakH);
      const y = baseY - peakH;
      const labelOnLeft = !isScrollable && x > width * 0.62;
      return {
        id: goal.id,
        name: goal.name,
        durationDays: goal.durationDays,
        x,
        y,
        labelOnLeft,
        span: Math.max(38, Math.min(72, 42 + ratio * 28)),
      };
    });
  }, [achievedGoals, isScrollable, width]);

  const svgNode = (
    <Svg width={isScrollable ? width : "100%"} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Defs>
        <LinearGradient id="daymark-sky-mist" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor={theme.surface} stopOpacity={0.95} />
          <Stop offset="100%" stopColor={theme.mid} stopOpacity={0.45} />
        </LinearGradient>
        <LinearGradient id="daymark-ridge-front" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor={theme.charcoal} stopOpacity={0.92} />
          <Stop offset="100%" stopColor={theme.muted} stopOpacity={0.78} />
        </LinearGradient>
      </Defs>

      {/* Soft sky gradient backdrop */}
      <Rect x={0} y={0} width={width} height={height} fill="url(#daymark-sky-mist)" />

      {/* Distant background misty ridge */}
      <Path
        d={`M 0,${baseY} L 0,130 L ${width * 0.22},88 L ${width * 0.44},122 L ${width * 0.66},76 L ${width * 0.86},112 L ${width},90 L ${width},${baseY} Z`}
        fill={hexToRgba(theme.slate, 0.28)}
      />

      {/* Mid-distance ridge */}
      <Path
        d={`M 0,${baseY} L 0,144 L ${width * 0.17},108 L ${width * 0.36},136 L ${width * 0.58},98 L ${width * 0.78},132 L ${width},108 L ${width},${baseY} Z`}
        fill={hexToRgba(theme.muted, 0.24)}
      />

      {/* Achieved goal summit peaks & flags scaled by duration */}
      {peaks.map((peak, idx) => (
        <React.Fragment key={peak.id}>
          <Polygon
            points={`${peak.x - peak.span},${baseY} ${peak.x},${peak.y} ${peak.x + peak.span},${baseY}`}
            fill="url(#daymark-ridge-front)"
          />
          <Polygon
            points={`${peak.x},${peak.y} ${peak.x - peak.span * 0.26},${peak.y + (baseY - peak.y) * 0.26} ${peak.x},${peak.y + (baseY - peak.y) * 0.22}`}
            fill={hexToRgba(theme.surface, 0.38)}
          />

          {/* Flagpole */}
          <Line
            x1={peak.x}
            y1={peak.y}
            x2={peak.x}
            y2={peak.y - 24}
            stroke="#121212"
            strokeWidth={1.6}
          />
          {/* Pennant flag */}
          <Polygon
            points={
              peak.labelOnLeft
                ? `${peak.x},${peak.y - 24} ${peak.x - 13},${peak.y - 19} ${peak.x},${peak.y - 14}`
                : `${peak.x},${peak.y - 24} ${peak.x + 13},${peak.y - 19} ${peak.x},${peak.y - 14}`
            }
            fill={idx % 2 === 0 ? theme.charcoal : theme.muted}
            stroke={theme.surface}
            strokeWidth={0.7}
          />

          {/* Goal name beside the flag */}
          <SvgText
            x={peak.labelOnLeft ? peak.x - 16 : peak.x + 16}
            y={peak.y - 17}
            fontSize={9.5}
            fontWeight="800"
            fill="#121212"
            textAnchor={peak.labelOnLeft ? "end" : "start"}
          >
            {peak.name}
          </SvgText>
          {/* Duration in days directly below the name */}
          <SvgText
            x={peak.labelOnLeft ? peak.x - 16 : peak.x + 16}
            y={peak.y - 6}
            fontSize={8.5}
            fontWeight="700"
            fill={theme.muted}
            textAnchor={peak.labelOnLeft ? "end" : "start"}
          >
            {`${peak.durationDays}d`}
          </SvgText>
        </React.Fragment>
      ))}

      {/* Base horizon ground line */}
      <Line x1={0} y1={baseY} x2={width} y2={baseY} stroke={theme.muted} strokeWidth={1.2} />
    </Svg>
  );

  return (
    <View>
      <View
        className="overflow-hidden rounded-2xl"
        style={{
          backgroundColor: hexToRgba(theme.mid, 0.25),
          borderWidth: 1,
          borderColor: hexToRgba(theme.slate, 0.35),
        }}
      >
        {isScrollable ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {svgNode}
          </ScrollView>
        ) : (
          svgNode
        )}
      </View>

      <Text className="mt-2.5 text-center text-[11px] font-semibold" style={{ color: theme.muted }}>
        {achievedGoals.length === 0
          ? "No goals achieved in this period."
          : `${achievedGoals.length} summit${achievedGoals.length === 1 ? "" : "s"} reached · height reflects duration`}
      </Text>
    </View>
  );
}

const TREE_THRESHOLD = 20;

interface BranchSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  strokeWidth: number;
}

/** Streaks Plant Garden visualization — grows organically from seed -> plant -> branching tree with no +N cap label */
function StreakPlantGardenChart({
  plants,
}: {
  plants: { id: string; name: string; streak: number; checkedInToday: boolean }[];
}) {
  const theme = useTheme();
  const isScrollable = plants.length > 3;
  const width = isScrollable ? Math.max(340, plants.length * 112) : 320;
  const height = 228;
  const soilY = 182;
  const minStemH = 22;
  const maxPlantH = 92;

  const plantNodes = useMemo(() => {
    const count = plants.length;
    if (count === 0) return [];
    const minX = count === 1 ? width / 2 : 58;
    const maxX = count === 1 ? width / 2 : width - 58;
    const maxTreeStreak = Math.max(
      TREE_THRESHOLD + 1,
      ...plants.map((p) => p.streak),
    );

    return plants.map((plant, idx) => {
      const x = count === 1 ? width / 2 : minX + ((maxX - minX) / (count - 1)) * idx;
      const isTree = plant.streak >= TREE_THRESHOLD;
      // Smooth growth factor [0..1] for trees so higher streaks visibly grow taller, thicker, and fuller
      const treeGrowth = isTree
        ? Math.min(
            1,
            Math.log1p(plant.streak - TREE_THRESHOLD) /
              Math.log1p(Math.max(40, maxTreeStreak - TREE_THRESHOLD)),
          )
        : 0;

      const trunkWidth = isTree ? 4.2 + treeGrowth * 3.0 : 2.2;
      const stemH =
        plant.streak === 0
          ? 0
          : isTree
            ? 92 + treeGrowth * 46
            : Math.min(maxPlantH, minStemH + (plant.streak - 1) * 4.2);
      const topY = soilY - stemH;

      const branches: BranchSegment[] = [];
      const leaves: { cx: number; cy: number; angle: number; scale: number }[] = [];

      if (isTree) {
        const reach = 24 + treeGrowth * 18;
        const forkLowerY = soilY - stemH * 0.42;
        const forkMidY = soilY - stemH * 0.62;
        const forkUpperY = soilY - stemH * 0.8;

        const limbSpecs: BranchSegment[] = [
          // Lower wide branches
          { x1: x, y1: forkLowerY, x2: x - reach, y2: forkLowerY - (18 + treeGrowth * 10), strokeWidth: 2.5 + treeGrowth * 1.1 },
          { x1: x, y1: forkLowerY, x2: x + reach, y2: forkLowerY - (18 + treeGrowth * 10), strokeWidth: 2.5 + treeGrowth * 1.1 },
          // Upper branches
          { x1: x, y1: forkUpperY, x2: x - reach * 0.72, y2: forkUpperY - (16 + treeGrowth * 10), strokeWidth: 1.9 + treeGrowth * 0.8 },
          { x1: x, y1: forkUpperY, x2: x + reach * 0.72, y2: forkUpperY - (16 + treeGrowth * 10), strokeWidth: 1.9 + treeGrowth * 0.8 },
        ];

        // Extra mid-tier branches appear organically as the tree matures
        if (plant.streak >= 30) {
          limbSpecs.push(
            { x1: x, y1: forkMidY, x2: x - reach * 0.92, y2: forkMidY - (14 + treeGrowth * 8), strokeWidth: 2.1 + treeGrowth * 0.7 },
            { x1: x, y1: forkMidY, x2: x + reach * 0.92, y2: forkMidY - (14 + treeGrowth * 8), strokeWidth: 2.1 + treeGrowth * 0.7 },
          );
        }

        branches.push(...limbSpecs);

        const leafScaleBase = 0.56 + treeGrowth * 0.22;
        const anchors: { cx: number; cy: number; angle: number; scale: number }[] = [
          { cx: x, cy: topY, angle: 0, scale: leafScaleBase + 0.14 },
          { cx: x - 6, cy: topY + 6, angle: -44, scale: leafScaleBase + 0.08 },
          { cx: x + 6, cy: topY + 6, angle: 44, scale: leafScaleBase + 0.08 },
          { cx: x - 4, cy: forkUpperY - 10, angle: -24, scale: leafScaleBase },
          { cx: x + 4, cy: forkUpperY - 10, angle: 24, scale: leafScaleBase },
        ];

        const steps = [1.0, 0.82, 0.64, 0.46, 0.28];
        limbSpecs.forEach((b, bIdx) => {
          const sideSign = bIdx % 2 === 0 ? -1 : 1;
          steps.forEach((t, sIdx) => {
            const lx = b.x1 + (b.x2 - b.x1) * t;
            const ly = b.y1 + (b.y2 - b.y1) * t;
            anchors.push({
              cx: lx,
              cy: ly,
              angle: sideSign * (sIdx % 2 === 0 ? 38 : 66),
              scale: leafScaleBase + (sIdx % 2) * 0.09,
            });
            anchors.push({
              cx: lx,
              cy: ly - 3,
              angle: sideSign * 14,
              scale: leafScaleBase * 0.92,
            });
          });
        });

        // Fill leaves gradually with tree size instead of displaying a +N counter
        const targetLeaves = Math.min(anchors.length, plant.streak);
        for (let i = 0; i < targetLeaves; i += 1) {
          leaves.push(anchors[i]);
        }
      } else if (plant.streak === 1) {
        leaves.push({ cx: x, cy: topY, angle: -24, scale: 1 });
      } else if (plant.streak > 1) {
        leaves.push({ cx: x, cy: topY, angle: 0, scale: 0.92 });
        const sideLeaves = plant.streak - 1;
        const usableSpan = Math.max(12, stemH - 12);
        for (let i = 0; i < sideLeaves; i += 1) {
          const isRight = i % 2 === 0;
          const t = sideLeaves === 1 ? 0.5 : i / (sideLeaves - 1);
          const ly = topY + 10 + t * usableSpan;
          const baseAngle = isRight ? 52 : -52;
          const scale = Math.max(0.68, Math.min(1.0, 0.78 + t * 0.22));
          leaves.push({
            cx: x,
            cy: ly,
            angle: baseAngle,
            scale,
          });
        }
      }

      return { ...plant, x, isTree, treeGrowth, trunkWidth, stemH, topY, branches, leaves };
    });
  }, [plants, width]);

  const svgNode = (
    <Svg width={isScrollable ? width : "100%"} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Defs>
        <LinearGradient id="daymark-garden-bg" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor={theme.surface} stopOpacity={0.95} />
          <Stop offset="100%" stopColor={theme.mid} stopOpacity={0.45} />
        </LinearGradient>
      </Defs>

      <Rect x={0} y={0} width={width} height={height} fill="url(#daymark-garden-bg)" />

      {/* Ground strip */}
      <Rect x={0} y={soilY} width={width} height={height - soilY} fill={hexToRgba(theme.slate, 0.22)} />
      <Line x1={0} y1={soilY} x2={width} y2={soilY} stroke={theme.muted} strokeWidth={1.3} />

      {plantNodes.map((plant) => {
        const stemColor = plant.checkedInToday ? theme.charcoal : theme.muted;
        const leafFill = plant.checkedInToday ? theme.charcoal : theme.slate;
        const leafHighlight = plant.checkedInToday ? theme.mid : theme.surface;
        const moundHalfW = plant.isTree ? 20 + plant.treeGrowth * 10 : 16;

        return (
          <React.Fragment key={plant.id}>
            {/* Small soil mound scaling gently with tree maturity */}
            <Path
              d={`M ${plant.x - moundHalfW},${soilY} Q ${plant.x},${soilY - (plant.isTree ? 9 : 7)} ${plant.x + moundHalfW},${soilY} Z`}
              fill={theme.muted}
              opacity={0.78}
            />

            {plant.streak === 0 ? (
              <Circle cx={plant.x} cy={soilY - 4} r={3.5} fill={theme.charcoal} />
            ) : (
              <>
                {/* Main trunk / stem */}
                <Line
                  x1={plant.x}
                  y1={soilY - 4}
                  x2={plant.x}
                  y2={plant.topY}
                  stroke={stemColor}
                  strokeWidth={plant.trunkWidth}
                  strokeLinecap="round"
                />

                {/* Branches (unlocked at 20+ leaves; mid tier at 30+) */}
                {plant.branches.map((b, bIdx) => (
                  <Line
                    key={`${plant.id}-branch-${bIdx}`}
                    x1={b.x1}
                    y1={b.y1}
                    x2={b.x2}
                    y2={b.y2}
                    stroke={stemColor}
                    strokeWidth={b.strokeWidth}
                    strokeLinecap="round"
                  />
                ))}

                {/* Leaves */}
                {plant.leaves.map((leaf, lIdx) => (
                  <React.Fragment key={`${plant.id}-leaf-${lIdx}`}>
                    <Path
                      d="M 0,0 C -6,-5 -8,-15 0,-21 C 8,-15 6,-5 0,0 Z"
                      fill={lIdx % 2 === 0 ? leafFill : plant.checkedInToday ? theme.muted : "#96a89f"}
                      stroke={theme.surface}
                      strokeWidth={0.6}
                      transform={`translate(${leaf.cx} ${leaf.cy}) rotate(${leaf.angle}) scale(${leaf.scale})`}
                    />
                    <Line
                      x1={0}
                      y1={-2}
                      x2={0}
                      y2={-16}
                      stroke={leafHighlight}
                      strokeWidth={0.7}
                      opacity={0.65}
                      transform={`translate(${leaf.cx} ${leaf.cy}) rotate(${leaf.angle}) scale(${leaf.scale})`}
                    />
                  </React.Fragment>
                ))}
              </>
            )}

            {/* Habit name & leaf count */}
            <SvgText
              x={plant.x}
              y={soilY + 18}
              fontSize={10}
              fontWeight="800"
              fill="#121212"
              textAnchor="middle"
            >
              {plant.name}
            </SvgText>
            <SvgText
              x={plant.x}
              y={soilY + 31}
              fontSize={8.8}
              fontWeight="600"
              fill={theme.muted}
              textAnchor="middle"
            >
              {`${plant.streak} ${plant.streak === 1 ? "leaf" : "leaves"}${plant.isTree ? " · tree" : ""}`}
            </SvgText>
          </React.Fragment>
        );
      })}
    </Svg>
  );

  return (
    <View>
      <View
        className="overflow-hidden rounded-2xl"
        style={{
          backgroundColor: hexToRgba(theme.mid, 0.25),
          borderWidth: 1,
          borderColor: hexToRgba(theme.slate, 0.35),
        }}
      >
        {isScrollable ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {svgNode}
          </ScrollView>
        ) : (
          svgNode
        )}
      </View>

      <Text className="mt-2.5 text-center text-[11px] font-semibold" style={{ color: theme.muted }}>
        {plants.length === 0
          ? "Create a streak to plant your first seed."
          : "1 leaf = 1 day · grows taller with branches from 20+ days"}
      </Text>
    </View>
  );
}