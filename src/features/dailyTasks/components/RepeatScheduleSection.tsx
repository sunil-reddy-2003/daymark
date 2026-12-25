import { hexToRgba } from "../../../theme/themes";
import React, { useMemo, useState } from "react";
import { useTheme } from "../../../theme/useTheme";
import { Modal, Pressable, Text, View } from "react-native";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { RepeatFrequency, TaskRepeatRule } from "../types/task";

interface RepeatScheduleSectionProps {
  value: TaskRepeatRule;
  onChange: (next: TaskRepeatRule) => void;
  validationError: string | null;
}

const WEEKDAY_OPTIONS: { day: number; label: string }[] = [
  { day: 1, label: "Mon" },
  { day: 2, label: "Tue" },
  { day: 3, label: "Wed" },
  { day: 4, label: "Thu" },
  { day: 5, label: "Fri" },
  { day: 6, label: "Sat" },
  { day: 0, label: "Sun" },
];

const WEEKDAY_SHORT: Record<number, string> = {
  0: "Sun",
  1: "Mon",
  2: "Tue",
  3: "Wed",
  4: "Thu",
  5: "Fri",
  6: "Sat",
};

const REPEAT_OPTIONS: { id: RepeatFrequency; label: string }[] = [
  { id: "none", label: "Does not repeat" },
  { id: "daily", label: "Repeat daily" },
  { id: "custom", label: "Custom" },
];

function parseLocalDate(key: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return new Date();
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatShortDate(key: string): string {
  const d = parseLocalDate(key);
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function formatTriggerLabel(rule: TaskRepeatRule): string {
  if (rule.frequency === "daily") return "Repeat daily";
  if (rule.frequency === "custom") return "Custom";
  return "Does not repeat";
}

function formatRepeatSummary(rule: TaskRepeatRule): string | null {
  if (rule.frequency === "daily") {
    return rule.endDate === "9999-12-31"
      ? "Repeats daily"
      : `Repeats daily; until ${formatShortDate(rule.endDate)}`;
  }
  if (rule.frequency === "custom" && rule.weekdays.length > 0) {
    const uniqueDays = new Set(rule.weekdays);
    if (uniqueDays.size === 7) {
      return `Repeats daily; until ${formatShortDate(rule.endDate)}`;
    }
    const sorted = [...uniqueDays].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
    const dayNames = sorted.map((d) => WEEKDAY_SHORT[d]).filter(Boolean).join(", ");
    return `Repeats weekly on ${dayNames}; until ${formatShortDate(rule.endDate)}`;
  }
  return null;
}

export default function RepeatScheduleSection({
  value,
  onChange,
  validationError,
}: RepeatScheduleSectionProps) {
  const theme = useTheme();
  const [optionsModalOpen, setOptionsModalOpen] = useState(false);
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [draft, setDraft] = useState<TaskRepeatRule>(value);
  const [customError, setCustomError] = useState<string | null>(null);
  const [pickerTarget, setPickerTarget] = useState<"start" | "end" | null>(null);
  const [pickerMonth, setPickerMonth] = useState(() => {
    const base = parseLocalDate(value.startDate);
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  const handleSelectOption = (frequency: RepeatFrequency) => {
    if (frequency === "none") {
      onChange({ ...value, frequency: "none", weekdays: [] });
      setOptionsModalOpen(false);
      return;
    }
    if (frequency === "daily") {
      onChange({
        frequency: "daily",
        startDate: value.startDate,
        endDate: "9999-12-31",
        weekdays: [],
      });
      setOptionsModalOpen(false);
      return;
    }
    // Custom: close options popup and open custom schedule popup
    const startDate = value.startDate;
    const endDate =
      value.endDate < startDate || value.endDate === "9999-12-31" ? startDate : value.endDate;
    const initialDays =
      value.weekdays.length > 0 ? [...value.weekdays] : [parseLocalDate(startDate).getDay()];
    setDraft({ frequency: "custom", startDate, endDate, weekdays: initialDays });
    setCustomError(null);
    setOptionsModalOpen(false);
    setCustomModalOpen(true);
  };

  const toggleDraftWeekday = (day: number) => {
    setCustomError(null);
    setDraft((prev) => {
      const exists = prev.weekdays.includes(day);
      const nextDays = exists ? prev.weekdays.filter((d) => d !== day) : [...prev.weekdays, day];
      return { ...prev, weekdays: nextDays };
    });
  };

  const toggleAllDraftWeekdays = () => {
    setCustomError(null);
    setDraft((prev) => ({
      ...prev,
      weekdays: prev.weekdays.length === 7 ? [] : [0, 1, 2, 3, 4, 5, 6],
    }));
  };

  const allDaysSelected = draft.weekdays.length === 7;

  const openPicker = (target: "start" | "end") => {
    const base = parseLocalDate(target === "start" ? draft.startDate : draft.endDate);
    setPickerMonth(new Date(base.getFullYear(), base.getMonth(), 1));
    setPickerTarget(target);
  };

  const selectPickedDate = (day: number) => {
    if (!pickerTarget) return;
    const pickedKey = toDateKey(new Date(pickerMonth.getFullYear(), pickerMonth.getMonth(), day));
    setCustomError(null);
    setDraft((prev) =>
      pickerTarget === "start" ? { ...prev, startDate: pickedKey } : { ...prev, endDate: pickedKey },
    );
    setPickerTarget(null);
  };

  const handleCustomDone = () => {
    if (draft.weekdays.length === 0) {
      setCustomError("Select at least one day.");
      return;
    }
    if (draft.endDate < draft.startDate) {
      setCustomError("To date cannot be earlier than From date.");
      return;
    }
    onChange({
      frequency: "custom",
      startDate: draft.startDate,
      endDate: draft.endDate,
      weekdays: [...draft.weekdays],
    });
    setCustomError(null);
    setCustomModalOpen(false);
  };

  const summaryText = formatRepeatSummary(value);
  const activePickedKey = pickerTarget === "end" ? draft.endDate : draft.startDate;

  const calendarWeeks = useMemo(() => {
    const year = pickerMonth.getFullYear();
    const month = pickerMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: (number | null)[] = [
      ...Array(firstDay).fill(null),
      ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
    ];
    while (cells.length < 42) cells.push(null);
    const weeks: (number | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
    return weeks;
  }, [pickerMonth]);

  return (
    <View className="mt-2.5">
      {/* Text-only repeat trigger button (no icons) */}
      <Pressable
        onPress={() => setOptionsModalOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`Repeat: ${formatTriggerLabel(value)}`}
        className="self-start rounded-xl px-3.5 py-2 active:opacity-80"
        style={{
          backgroundColor: value.frequency === "none" ? theme.mid : theme.charcoal,
          borderWidth: 1,
          borderColor: value.frequency === "none" ? theme.slate : theme.charcoal,
        }}
      >
        <Text
          className="text-[12px] font-bold"
          style={{ color: value.frequency === "none" ? theme.ink : theme.surface }}
        >
          {formatTriggerLabel(value)}
        </Text>
      </Pressable>

      {/* Summary line shown beneath the trigger when repeating */}
      {summaryText ? (
        <Text className="mt-1.5 px-0.5 text-[11.5px] font-medium" style={{ color: theme.muted }}>
          {summaryText}
        </Text>
      ) : null}

      {validationError ? (
        <Text className="mt-1.5 text-[11px] font-semibold" style={{ color: theme.charcoal }}>
          {validationError}
        </Text>
      ) : null}

      {/* Repeat options popup (3 radio-circle rows, no icons) */}
      <Modal
        visible={optionsModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setOptionsModalOpen(false)}
      >
        <View
          className="flex-1 items-center justify-center px-6"
          style={{ backgroundColor: "rgba(18, 18, 18, 0.45)" }}
        >
          <Pressable
            className="absolute inset-0"
            onPress={() => setOptionsModalOpen(false)}
            accessibilityRole="button"
            accessibilityLabel="Close repeat options"
          />
          <View
            className="w-full max-w-[320px] rounded-[24px] px-5 py-4"
            style={{
              backgroundColor: theme.surface,
              borderWidth: 1,
              borderColor: theme.slate,
            }}
          >
            <Text className="mb-2 text-[16px] font-extrabold" style={{ color: theme.ink }}>
              Repeat
            </Text>
            {REPEAT_OPTIONS.map((option, index) => {
              const selected = value.frequency === option.id;
              const isLast = index === REPEAT_OPTIONS.length - 1;
              return (
                <Pressable
                  key={option.id}
                  onPress={() => handleSelectOption(option.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={option.label}
                  className="flex-row items-center gap-3.5 py-3.5 active:opacity-75"
                  style={{
                    borderBottomWidth: isLast ? 0 : 1,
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
                    style={{ color: theme.ink }}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>

      {/* Custom repeat popup (centered, matching options popup) */}
      <Modal
        visible={customModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCustomModalOpen(false)}
      >
        <View
          className="flex-1 items-center justify-center px-3"
          style={{ backgroundColor: "rgba(18, 18, 18, 0.45)" }}
        >
          <Pressable
            className="absolute inset-0"
            onPress={() => setCustomModalOpen(false)}
            accessibilityRole="button"
            accessibilityLabel="Close custom repeat"
          />
          <View
            className="w-full max-w-[400px] rounded-[24px] px-3.5 py-5"
            style={{
              backgroundColor: theme.surface,
              borderWidth: 1,
              borderColor: theme.slate,
            }}
          >
            <Text className="text-[16px] font-extrabold" style={{ color: theme.ink }}>
              Custom
            </Text>

            <Text className="mb-1.5 mt-3 text-[11px] font-bold" style={{ color: theme.muted }}>
              Days
            </Text>
            <View className="flex-row" style={{ gap: 3 }}>
              <Pressable
                onPress={toggleAllDraftWeekdays}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: allDaysSelected }}
                accessibilityLabel="All days"
                style={{
                  flex: 1,
                  minWidth: 34,
                  height: 36,
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 9,
                  backgroundColor: allDaysSelected ? theme.charcoal : theme.mid,
                  borderWidth: 1,
                  borderColor: allDaysSelected ? theme.charcoal : theme.slate,
                }}
                className="active:opacity-80"
              >
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                  style={{
                    fontSize: 10.5,
                    fontWeight: "700",
                    color: allDaysSelected ? theme.surface : theme.ink,
                  }}
                >
                  All
                </Text>
              </Pressable>
              {WEEKDAY_OPTIONS.map((item) => {
                const selected = draft.weekdays.includes(item.day);
                return (
                  <Pressable
                    key={item.day}
                    onPress={() => toggleDraftWeekday(item.day)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                    accessibilityLabel={item.label}
                    style={{
                      flex: 1,
                      minWidth: 34,
                      height: 36,
                      alignItems: "center",
                      justifyContent: "center",
                      borderRadius: 9,
                      backgroundColor: selected ? theme.charcoal : theme.mid,
                      borderWidth: 1,
                      borderColor: selected ? theme.charcoal : theme.slate,
                    }}
                    className="active:opacity-80"
                  >
                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.8}
                      style={{
                        fontSize: 10.5,
                        fontWeight: "700",
                        color: selected ? theme.surface : theme.ink,
                      }}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View className="mt-3 flex-row gap-2.5">
              <Pressable
                onPress={() => openPicker("start")}
                accessibilityRole="button"
                accessibilityLabel="Pick from date"
                className="flex-1 rounded-xl px-3.5 py-2.5 active:opacity-80"
                style={{
                  backgroundColor: theme.mid,
                  borderWidth: 1,
                  borderColor: theme.slate,
                }}
              >
                <Text className="text-[9.5px] font-semibold" style={{ color: theme.muted }}>
                  From
                </Text>
                <Text numberOfLines={1} className="mt-0.5 text-[12px] font-bold" style={{ color: theme.ink }}>
                  {formatShortDate(draft.startDate)}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => openPicker("end")}
                accessibilityRole="button"
                accessibilityLabel="Pick to date"
                className="flex-1 rounded-xl px-3.5 py-2.5 active:opacity-80"
                style={{
                  backgroundColor: theme.mid,
                  borderWidth: 1,
                  borderColor: draft.endDate < draft.startDate ? theme.charcoal : theme.slate,
                }}
              >
                <Text className="text-[9.5px] font-semibold" style={{ color: theme.muted }}>
                  To
                </Text>
                <Text numberOfLines={1} className="mt-0.5 text-[12px] font-bold" style={{ color: theme.ink }}>
                  {formatShortDate(draft.endDate)}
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
                onPress={handleCustomDone}
                accessibilityRole="button"
                accessibilityLabel="Done"
                className="min-w-[88px] items-center justify-center rounded-xl px-5 py-2.5 active:opacity-85"
                style={{ backgroundColor: theme.charcoal }}
              >
                <Text className="text-[13px] font-extrabold" style={{ color: theme.surface }}>
                  Done
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Date picker modal for From / To */}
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
          <Pressable
            className="absolute inset-0"
            onPress={() => setPickerTarget(null)}
            accessibilityRole="button"
            accessibilityLabel="Close date picker"
          />
          <View
            className="rounded-[24px] p-4"
            style={{
              backgroundColor: theme.surface,
              borderWidth: 1,
              borderColor: theme.slate,
            }}
          >
            <View className="mb-3 flex-row items-center justify-between">
              <Pressable
                onPress={() => setPickerMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))}
                className="h-9 w-9 items-center justify-center active:opacity-60"
                accessibilityRole="button"
                accessibilityLabel="Previous month"
              >
                <ChevronLeft size={21} color={theme.charcoal} strokeWidth={2.5} />
              </Pressable>
              <View className="items-center">
                <Text className="text-[10px] font-bold uppercase tracking-wide" style={{ color: theme.muted }}>
                  {pickerTarget === "start" ? "From date" : "To date"}
                </Text>
                <Text className="text-[16px] font-extrabold" style={{ color: theme.ink }}>
                  {pickerMonth.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
                </Text>
              </View>
              <Pressable
                onPress={() => setPickerMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))}
                className="h-9 w-9 items-center justify-center active:opacity-60"
                accessibilityRole="button"
                accessibilityLabel="Next month"
              >
                <ChevronRight size={21} color={theme.charcoal} strokeWidth={2.5} />
              </Pressable>
            </View>

            <View className="mb-1 flex-row">
              {["S", "M", "T", "W", "T", "F", "S"].map((day, idx) => (
                <Text
                  key={`${day}-${idx}`}
                  className="py-1.5 text-center text-[10px] font-bold"
                  style={{ flex: 1, color: idx === 0 ? "#B24C43" : theme.muted }}
                >
                  {day}
                </Text>
              ))}
            </View>

            {calendarWeeks.map((week, wIdx) => (
              <View key={`wk-${wIdx}`} className="flex-row">
                {week.map((day, dIdx) => {
                  if (day === null) {
                    return <View key={`bl-${wIdx}-${dIdx}`} style={{ flex: 1, height: 38 }} />;
                  }
                  const key = toDateKey(new Date(pickerMonth.getFullYear(), pickerMonth.getMonth(), day));
                  const selected = key === activePickedKey;
                  const isSunday = dIdx === 0;
                  return (
                    <Pressable
                      key={key}
                      onPress={() => selectPickedDate(day)}
                      style={{ flex: 1, height: 38, alignItems: "center", justifyContent: "center" }}
                      accessibilityRole="button"
                      accessibilityLabel={key}
                    >
                      <View
                        className="h-8 w-8 items-center justify-center rounded-full"
                        style={{ backgroundColor: selected ? theme.charcoal : "transparent" }}
                      >
                        <Text
                          className="text-[12.5px] font-semibold"
                          style={{ color: selected ? theme.surface : isSunday ? "#B24C43" : theme.ink }}
                        >
                          {day}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ))}

            <View className="mt-3 flex-row justify-end">
              <Pressable
                onPress={() => setPickerTarget(null)}
                className="rounded-xl px-4 py-2 active:opacity-80"
                style={{ backgroundColor: theme.mid }}
              >
                <Text className="text-[12px] font-bold" style={{ color: theme.ink }}>
                  Close
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
