import React, { useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Polyline,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  Flame,
  Target,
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
import { FROSTED_CARD_STYLE } from "./AuthFormFields";

type FilterMode = "day" | "week" | "month" | "year" | "custom";

const FILTER_OPTIONS: { id: FilterMode; label: string; chartLabel: string }[] = [
  { id: "day", label: "Today", chartLabel: "Completion breakdown" },
  { id: "week", label: "This week", chartLabel: "Weekly bar chart" },
  { id: "month", label: "This month", chartLabel: "Monthly histogram" },
  { id: "year", label: "This year", chartLabel: "Yearly trend" },
  { id: "custom", label: "Custom range", chartLabel: "Custom range trend" },
];

const COLOR_COMPLETED = "#2d2e2b";
const COLOR_PENDING = "#81938a";
const COLOR_PENDING_SOFT = "rgba(129, 147, 138, 0.45)";
const COLOR_TRACK = "rgba(129, 147, 138, 0.25)";
const COLOR_AXIS = "rgba(80, 96, 90, 0.32)";
const COLOR_LABEL = "#50605a";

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
}

export default function ActivityDetailView({
  category,
  ownerId,
  details,
  onBack,
}: ActivityDetailViewProps) {
  const isDailyTasks = category === "daily_tasks";
  const todayKey = useMemo(() => toDateKey(new Date()), []);
  const [filterMode, setFilterMode] = useState<FilterMode>("day");
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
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

  const currentFilterMeta =
    FILTER_OPTIONS.find((opt) => opt.id === filterMode) ?? FILTER_OPTIONS[0];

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
      heroValue = String(g.completed);
      heroSubtitle = "achieved";
      tiles = [
        { label: "Active", value: String(g.active) },
        { label: "Paused", value: String(g.paused) },
        { label: "Achieved", value: String(g.completed) },
        { label: "Total goals", value: String(g.total) },
      ];
      recent = g.recent;
      emptyRecent = "No goals yet.";
      Icon = Target;
      break;
    }
    case "streaks": {
      const st = details.streaks;
      title = "Streaks";
      heroValue = `${st.bestStreak}d`;
      heroSubtitle = "best streak";
      tiles = [
        { label: "Checked in today", value: String(st.checkedInToday) },
        { label: "Remaining today", value: String(st.remainingToday) },
        { label: "Total habits", value: String(st.total) },
        { label: "Best streak", value: `${st.bestStreak}d` },
      ];
      recent = st.recent;
      emptyRecent = "No streaks yet.";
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
      className="flex-1"
      contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120, paddingTop: 12 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Top Bar */}
      <View className="mb-4 flex-row items-center gap-3">
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Back to profile"
          className="h-10 w-10 items-center justify-center rounded-full active:opacity-75"
          style={FROSTED_CARD_STYLE}
        >
          <ArrowLeft size={19} color="#121212" strokeWidth={2.2} />
        </Pressable>
        <Text className="text-[21px] font-extrabold tracking-tight" style={{ color: "#121212" }}>
          {title}
        </Text>
      </View>

      {/* Hero Card — Filter Dropdown sits inside at the top-right slot for Daily tasks */}
      <View className="rounded-[24px] p-5" style={FROSTED_CARD_STYLE}>
        <View className="flex-row items-center justify-between">
          <View className="min-w-0 flex-1 pr-3">
            <Text className="text-[36px] font-extrabold leading-[40px] tracking-tight" style={{ color: "#121212" }}>
              {heroValue}
            </Text>
            <Text numberOfLines={1} className="mt-0.5 text-[12px] font-semibold" style={{ color: COLOR_LABEL }}>
              {heroSubtitle}
            </Text>
          </View>
          {isDailyTasks ? (
            <Pressable
              onPress={() => setFilterMenuOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={`Filter: ${currentFilterMeta.label}`}
              className="flex-row items-center gap-1.5 rounded-full px-3.5 py-2 active:opacity-80"
              style={{
                backgroundColor: "#2d2e2b",
                borderWidth: 1,
                borderColor: "rgba(235, 241, 237, 0.25)",
              }}
            >
              <Text className="text-[12px] font-bold" style={{ color: "#ebf1ed" }}>
                {currentFilterMeta.label}
              </Text>
              <ChevronDown size={14} color="#b9cabe" strokeWidth={2.4} />
            </Pressable>
          ) : (
            <View
              className="h-12 w-12 items-center justify-center rounded-[18px]"
              style={{ backgroundColor: "#b9cabe" }}
            >
              <Icon size={23} color="#121212" strokeWidth={2.1} />
            </View>
          )}
        </View>

        {isDailyTasks && dailyRangeStats ? (
          <View className="mt-4">
            <Text className="mb-2 text-[11px] font-bold uppercase tracking-wide" style={{ color: COLOR_LABEL }}>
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
            <Text className="mb-2 text-[11px] font-bold uppercase tracking-wide" style={{ color: COLOR_LABEL }}>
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
                style={FROSTED_CARD_STYLE}
              >
                <Text className="text-[23px] font-extrabold tracking-tight" style={{ color: "#121212" }}>
                  {tile.value}
                </Text>
                <Text numberOfLines={1} className="mt-0.5 text-[11px] font-semibold" style={{ color: COLOR_LABEL }}>
                  {tile.label}
                </Text>
              </View>
            ))}
          </View>
        ))}
      </View>

      {/* Collapsible Recent Activity */}
      <View className="mt-4 overflow-hidden rounded-[22px]" style={FROSTED_CARD_STYLE}>
        <Pressable
          onPress={() => setRecentExpanded((open) => !open)}
          accessibilityRole="button"
          accessibilityState={{ expanded: recentExpanded }}
          accessibilityLabel={`Recent activity (${recent.length})`}
          className="flex-row items-center justify-between px-4 py-3.5 active:opacity-75"
        >
          <Text className="text-[14px] font-extrabold" style={{ color: "#121212" }}>
            Recent activity ({recent.length})
          </Text>
          {recentExpanded ? (
            <ChevronUp size={19} color="#2d2e2b" strokeWidth={2.2} />
          ) : (
            <ChevronDown size={19} color="#50605a" strokeWidth={2.2} />
          )}
        </Pressable>

        {recentExpanded ? (
          <View className="px-4 pb-2">
            {recent.length === 0 ? (
              <Text className="py-3 text-center text-[12px]" style={{ color: COLOR_LABEL }}>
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
                    borderColor: "rgba(129, 147, 138, 0.28)",
                  }}
                >
                  <Text numberOfLines={1} className="text-[13.5px] font-bold" style={{ color: "#121212" }}>
                    {item.title}
                  </Text>
                  <Text className="mt-0.5 text-[11px] font-medium" style={{ color: COLOR_LABEL }}>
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
            style={{ backgroundColor: "#ebf1ed", borderWidth: 1, borderColor: "#81938a" }}
          >
            <Text className="mb-2 text-[16px] font-extrabold" style={{ color: "#121212" }}>
              Time period
            </Text>
            {FILTER_OPTIONS.map((option, idx) => {
              const selected = filterMode === option.id;
              return (
                <Pressable
                  key={option.id}
                  onPress={() => handleSelectFilter(option.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  className="flex-row items-center gap-3 py-3 active:opacity-75"
                  style={{
                    borderBottomWidth: idx === FILTER_OPTIONS.length - 1 ? 0 : 1,
                    borderBottomColor: "rgba(129, 147, 138, 0.3)",
                  }}
                >
                  <View
                    className="h-5 w-5 items-center justify-center rounded-full border-2"
                    style={{ borderColor: selected ? "#2d2e2b" : "#81938a" }}
                  >
                    {selected ? (
                      <View
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: "#2d2e2b" }}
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
            style={{ backgroundColor: "#ebf1ed", borderWidth: 1, borderColor: "#81938a" }}
          >
            <Text className="mb-3 text-[16px] font-extrabold" style={{ color: "#121212" }}>
              Custom range
            </Text>
            <View className="flex-row gap-2.5">
              <Pressable
                onPress={() => openDatePicker("start")}
                className="flex-1 rounded-xl px-3 py-2.5"
                style={{ backgroundColor: "#b9cabe", borderWidth: 1, borderColor: "#81938a" }}
              >
                <Text className="text-[9.5px] font-semibold" style={{ color: COLOR_LABEL }}>
                  From
                </Text>
                <Text className="mt-0.5 text-[12px] font-bold" style={{ color: "#121212" }}>
                  {formatShortDate(draftStart)}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => openDatePicker("end")}
                className="flex-1 rounded-xl px-3 py-2.5"
                style={{ backgroundColor: "#b9cabe", borderWidth: 1, borderColor: "#81938a" }}
              >
                <Text className="text-[9.5px] font-semibold" style={{ color: COLOR_LABEL }}>
                  To
                </Text>
                <Text className="mt-0.5 text-[12px] font-bold" style={{ color: "#121212" }}>
                  {formatShortDate(draftEnd)}
                </Text>
              </Pressable>
            </View>
            {customError ? (
              <Text className="mt-2 text-[11px] font-semibold" style={{ color: "#2d2e2b" }}>
                {customError}
              </Text>
            ) : null}
            <View className="mt-4 flex-row justify-end">
              <Pressable
                onPress={applyCustomRange}
                className="rounded-xl px-5 py-2.5 active:opacity-85"
                style={{ backgroundColor: "#2d2e2b" }}
              >
                <Text className="text-[13px] font-extrabold" style={{ color: "#ebf1ed" }}>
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
            style={{ backgroundColor: "#ebf1ed", borderWidth: 1, borderColor: "#81938a" }}
          >
            <View className="mb-3 flex-row items-center justify-between">
              <Pressable
                onPress={() => setPickerMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))}
                className="h-9 w-9 items-center justify-center"
              >
                <ChevronLeft size={21} color="#2d2e2b" strokeWidth={2.5} />
              </Pressable>
              <Text className="text-[15px] font-extrabold" style={{ color: "#121212" }}>
                {pickerMonth.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
              </Text>
              <Pressable
                onPress={() => setPickerMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))}
                className="h-9 w-9 items-center justify-center"
              >
                <ChevronRight size={21} color="#2d2e2b" strokeWidth={2.5} />
              </Pressable>
            </View>
            <View className="mb-1 flex-row">
              {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
                <Text
                  key={`${d}-${i}`}
                  className="py-1 text-center text-[10px] font-bold"
                  style={{ flex: 1, color: i === 0 ? "#B24C43" : COLOR_LABEL }}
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
                        style={{ backgroundColor: selected ? "#2d2e2b" : "transparent" }}
                      >
                        <Text
                          className="text-[12px] font-semibold"
                          style={{ color: selected ? "#ebf1ed" : dIdx === 0 ? "#B24C43" : "#121212" }}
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
            backgroundColor: COLOR_COMPLETED,
            marginRight: 7,
          }}
        />
        <Text
          numberOfLines={1}
          style={{
            fontSize: 12,
            fontWeight: "500",
            color: COLOR_LABEL,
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
            backgroundColor: COLOR_PENDING,
            opacity: 0.65,
            marginRight: 7,
          }}
        />
        <Text
          numberOfLines={1}
          style={{
            fontSize: 12,
            fontWeight: "500",
            color: COLOR_LABEL,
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
            stroke={total > 0 ? COLOR_PENDING_SOFT : COLOR_TRACK}
            strokeWidth={strokeWidth}
            fill="none"
          />
          {completed > 0 ? (
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={COLOR_COMPLETED}
              strokeWidth={strokeWidth}
              fill="none"
              strokeDasharray={`${completedLen} ${circumference}`}
              strokeLinecap="round"
              rotation={-90}
              origin={`${size / 2}, ${size / 2}`}
            />
          ) : null}
        </Svg>
        <View style={{ position: "absolute", alignItems: "center" }}>
          <Text className="text-[24px] font-extrabold tracking-tight" style={{ color: "#121212" }}>
            {rate}%
          </Text>
          <Text className="text-[10px] font-semibold" style={{ color: COLOR_LABEL }}>
            {total === 0 ? "No tasks" : "Done"}
          </Text>
        </View>
      </View>

      <View className="flex-1 gap-3 pl-5">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-2">
            <View className="h-3 w-3 rounded-full" style={{ backgroundColor: COLOR_COMPLETED }} />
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
            <View className="h-3 w-3 rounded-full" style={{ backgroundColor: COLOR_PENDING_SOFT }} />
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
          style={{ borderTopWidth: 1, borderTopColor: "rgba(129, 147, 138, 0.35)" }}
        >
          <Text className="text-[12px] font-semibold" style={{ color: COLOR_LABEL }}>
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
        <Line x1={0} y1={baselineY - maxBarH} x2={width} y2={baselineY - maxBarH} stroke={COLOR_TRACK} strokeDasharray="3 3" strokeWidth={1} />
        <Line x1={0} y1={baselineY} x2={width} y2={baselineY} stroke={COLOR_AXIS} strokeWidth={1.2} />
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
                <Rect x={x} y={baselineY - 3} width={barW} height={3} rx={1.5} fill={COLOR_TRACK} />
              ) : (
                <>
                  {pendH > 0 ? (
                    <>
                      <Rect x={x} y={pendY} width={barW} height={pendH} rx={3} fill={COLOR_PENDING_SOFT} />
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
                      <Rect x={x} y={compY} width={barW} height={compH} rx={3} fill={COLOR_COMPLETED} />
                      <SvgText
                        x={cx}
                        y={compY + compH / 2 + 3.5}
                        fontSize={10}
                        fontWeight="800"
                        fill="#ebf1ed"
                        textAnchor="middle"
                      >
                        {p.completed}
                      </SvgText>
                    </>
                  ) : null}
                </>
              )}
              <SvgText x={cx} y={baselineY + 18} fontSize={10.5} fontWeight="700" fill={COLOR_LABEL} textAnchor="middle">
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
        <Line x1={axisLeft} y1={axisTop} x2={axisLeft} y2={baselineY} stroke={COLOR_AXIS} strokeWidth={1.2} />
        <Line x1={axisLeft} y1={baselineY} x2={axisRight} y2={baselineY} stroke={COLOR_AXIS} strokeWidth={1.2} />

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
                    fill={COLOR_COMPLETED}
                  />
                  <SvgText
                    x={leftX + barW / 2}
                    y={compY + compH / 2 + 3.5}
                    fontSize={10}
                    fontWeight="800"
                    fill="#ebf1ed"
                    textAnchor="middle"
                  >
                    {p.completed}
                  </SvgText>
                </>
              ) : (
                <Rect x={leftX} y={baselineY - 3} width={barW} height={3} fill={COLOR_TRACK} />
              )}

              {/* Right bar: Uncompleted / Pending */}
              {pendH > 0 ? (
                <>
                  <Rect
                    x={rightX}
                    y={pendY}
                    width={barW}
                    height={pendH}
                    fill="#b9cabe"
                    stroke="#81938a"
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
                <Rect x={rightX} y={baselineY - 3} width={barW} height={3} fill={COLOR_TRACK} />
              )}

              {/* Week label beneath the pair */}
              <SvgText
                x={cx}
                y={baselineY + 19}
                fontSize={10.5}
                fontWeight="700"
                fill={COLOR_LABEL}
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
            <Stop offset="0%" stopColor={COLOR_COMPLETED} stopOpacity={0.28} />
            <Stop offset="100%" stopColor={COLOR_COMPLETED} stopOpacity={0.02} />
          </LinearGradient>
        </Defs>
        <Line x1={padX} y1={topY} x2={width - padX} y2={topY} stroke={COLOR_TRACK} strokeDasharray="3 3" strokeWidth={1} />
        <Line x1={padX} y1={(topY + baselineY) / 2} x2={width - padX} y2={(topY + baselineY) / 2} stroke={COLOR_TRACK} strokeDasharray="3 3" strokeWidth={1} />
        <Line x1={padX} y1={baselineY} x2={width - padX} y2={baselineY} stroke={COLOR_AXIS} strokeWidth={1.2} />

        {areaPath ? <Path d={areaPath} fill="url(#daymark-trend-fill)" /> : null}

        {points.length > 1 ? (
          <>
            <Polyline
              points={pendLine}
              fill="none"
              stroke={COLOR_PENDING}
              strokeWidth={1.8}
              strokeDasharray="4 3"
              strokeLinejoin="round"
            />
            <Polyline
              points={compLine}
              fill="none"
              stroke={COLOR_COMPLETED}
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
            <Circle cx={c.x} cy={c.y} r={3.2} fill={COLOR_COMPLETED} stroke="#ebf1ed" strokeWidth={1.1} />
            {isAngled ? (
              <SvgText
                x={c.x}
                y={baselineY + 14}
                fontSize={8.5}
                fontWeight="700"
                fill={COLOR_LABEL}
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
                fill={COLOR_LABEL}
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
