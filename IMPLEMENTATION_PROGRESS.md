# Daymark implementation progress

This file describes the current code in the workspace. Product plans that are not implemented are listed separately from working features.

## Current app foundation

- Expo SDK 58, React Native, TypeScript, NativeWind, Lucide icons, Reanimated, Gesture Handler, `expo-widgets`, `@expo/ui`, and `expo-notifications`.
- The shell has five tabs: Task, Goals, Home, Diary, and User. The shared floating navbar lives in `src/components/FloatingNavbar.tsx` (`NavbarBackground` decorative SVG + `NavigationRow` with five equal `flex: 1` `tabSlot` containers).
- Matches the reference design: full-stadium pill (`68px` height, `34px` radius, `94%` width, soft diffused SVG shadow with no harsh border). Uses a pure `<Rect rx={34} ry={34} />` masked by a smoothly gliding concave U-cradle cutout (`buildNotchCutoutPath` inside `<Mask>`) paired with dynamic tab-center spacing (`computeNavbarLayout`). Both outer rounded corners remain intact and symmetrical on every active state: `Task` active groups 4 icons on the right; `Goals` puts 1 left / 3 right; `Home` puts 2 left / 2 right; `Diary` puts 3 left / 1 right; `User` puts 4 left. The selected tab floats upward inside a `66px` `#b9cabe` circle with a slightly larger icon (`22px`) and its label visible; unfocused tabs display only smaller icons (`20px`) with no labels.
- Each tab sits inside a plain `<View style={styles.tabSlot}>` (`flex: 1`) with static `Pressable` styles and full-width `Text` labels (no `numberOfLines` truncation or `includeFontPadding: false` clipping on Android bold weights).
- Safe-area layout, the shared bottom bar, and the full-screen descending gradient background (`src/components/ScreenGradientBackground.tsx`: `#ebf1ed` → `#b9cabe` → `#81938a` via `react-native-svg`) are owned by `App.tsx`. Any tab switch dismisses open bottom composers before changing screens.
- Strict 6-color monochrome sage palette applied across all screens, modals, composers, and navbar: `#ebf1ed`, `#b9cabe`, `#81938a`, `#50605a`, `#2d2e2b`, `#121212` (with red `#D94B43` and green `#2E9E5B` reserved solely for Streak card status dots). Cards use clean transparent frosted `#ebf1ed` surfaces (`rgba(235, 241, 237, 0.48)`) with crisp `1px` highlight borders and **no Android `elevation`** (eliminating the double-frame shadow halo artifact on translucent cards).
- All five screens share a unified `src/components/ScreenHeader.tsx` (`50px` leaf avatar circle, `23px` title, `12px` subtitle, `px-5 pb-4 pt-5`) with an optional `right` slot for existing screen actions (`Refresh` + `Calendar` on Task). Goals uses a floating bottom-right `+` button matching Home.

## Implemented features

### Home tasks

- Time-based greeting and avatar placeholder, rounded white **Common tasks** card (`{N} pending` header without an inline `+ Add` button), edit-on-tap, checkbox completion, delete action, and long-press reorder inside `DraggableFlatList`.
- A floating bottom-right `+` action opens the bottom composer. The composer focuses the input, dims the app content, saves tasks, and dismisses on outside tap.
- Card-based empty states matching the Tasks tab (using `"tasks"` terminology and **no inline `+ Add task` button**):
  - No tasks: rounded white card with `ClipboardList` leaf icon badge, **`No tasks yet`**, and `"Add your to-dos and keep track of them."`.
  - Pending only: rounded white **Your tasks** card without an empty card or Completed card.
  - Pending and completed: separate rounded white **`Completed (N)`** card directly below the pending card.
  - Completed only: rounded white card with `CheckCircle2` leaf icon badge, **`All tasks completed`**, and `"Nice work!"`, followed directly by the collapsed **`Completed (N)`** card.
- Completed tasks are collapsed by default and expand smoothly one by one with a staggered `FadeInDown`. Each completed Home task records `completedAt` and displays **`Completed on <date>, <time>`** matching the Tasks tab.
- Home note drag-and-drop keeps `keyExtractor`, `onDragEnd`, `ListFooterComponent`, and list styles memoized/stable and skips reorder writes when `from === to`.
- Home notes (`18px`/`28px`), empty/caught-up messages (`17px`/`28px`), and the Completed heading (`15px`) with chevron (`21px`, `strokeWidth: 2.2`) use larger legible sizing; completed task/note items draw a `2px` custom per-line strikethrough bar via `onTextLayout` (falling back to native `line-through` before layout).

### Home Notes Android Widget

- Implemented with official Expo SDK 58 `expo-widgets` + `@expo/ui/jetpack-compose` in `src/widgets/HomeNotesWidget.tsx` (isolated `'widget'` runtime).
- Configured in `app.json` with `scheme: "daymark"`, `android.package: "com.daymark.mobile"`, and `expo-widgets` (`enableAndroid: true`, resizable `4x2` default cell size, `minWidth: 250`, `minHeight: 140`).
- Matches the reference layout in Daymark's dark teal (`#203D43`) and Bright Leaf (`#CDFF9B`) palette: `Notes` title on top-left, pill-shaped `+` button on top-right.
- Shows **only incomplete Home notes** (up to 5 rows with `+N more` overflow), `"No notes yet"` when empty, and `"All notes done!"` when all notes are completed.
- Tapping `+` opens `daymark://home?compose=1`, which `App.tsx` handles via `Linking` to switch to Home and open the note composer just like the in-app `+` button. Tapping the widget body or title opens `daymark://home`.
- `src/widgets/homeNotesWidgetBridge.ts` lazy-loads `HomeNotesWidget` inside `try/catch` and syncs `updateSnapshot` whenever `tasks` updates so **Expo Go** continues to run without crashing (native widgets require a development build).

### Dated Tasks

- Daily tasks use local date keys, with bare chevron date navigation (no button boxes or `"Go to today"` link), calendar date markers (dismissible by tapping outside the calendar modal), progress, pull-to-refresh, and horizontal day swipes.
- The screen contains pending and completed task cards (sort/ordering controls removed), separate empty states, multiline task titles, completed date & time (`Completed on <date>, <time>`), and collapsible completed rows that stay collapsed when completing a task (only updating the count).
- Adding or editing a dated task opens the same Home-style bottom composer overlay (owned by `App.tsx`, full-screen `bg-black/45` scrim covering the navbar, dismissible by tapping outside, no popup modal). The **`+ Add`** and **`+ Add task`** buttons use explicit React Native flex styling (`minWidth: 74` / `108`) to prevent Android label clipping.
- Pending items can be reordered; completed items are excluded from the reorder input. Delete supports undo.
- Add, edit, toggle, delete, restore, and reorder update the in-memory task list without a database reload.

### Countdown Goals & Daily Streaks (Goals tab)

- Segmented switcher inside `src/features/countdownGoals/screens/GoalsScreen.tsx`: **Goal** and **Streaks** (renamed from Countdown) with an animated sliding pill and smooth horizontal swipe anywhere on the screen (`Gesture.Pan()` + Reanimated `translateX` pager). A floating bottom-right **`+`** FAB (matching Home, hidden while composer is open) opens the bottom composer.
- **Bottom Goal/Streak composer (owned by `App.tsx`):** Mirrors Home's composer overlay (`bg-black/45` scrim covering screen + navbar; **no Cancel button** — tapping anywhere on the dimmed area cancels and clears unsaved input). Matches the reference layouts:
  - Goal: `Create a goal`, `"What do you want to achieve?"` input (`0/15`), `duration` input + `days` + **`save goal`**, info row `"decrements once per day automatically"`.
  - Streak: `Create a streak` (or `Edit streak`), `"What habit do you want to build?"` input (`0/15`), right-aligned **`save streak`**.
- **GitHub-style Delete Confirmation Modal:** Replaces `Alert.alert` for both Goals and Streaks. Shows `Delete {name}` + boxed `X` close button, `"To confirm, type “{name}” in the box below"`, confirmation input, full-width **`delete this goal`** / **`delete this streak`** button disabled until the typed name matches exactly, and `"This action cannot be undone."`.
- **Full-width status pill bars (`StatusPillBar`):** Replaced the dark emerald summary bar on both pages with a full-width rounded pill (`icon | divider | centered label`) matching Daymark's soft palette:
  - Goal: `All goals active` (soft sage `#EBF7E3`), `1 goal inactive` / `N goals inactive` / `All goals inactive` (soft warm rose `#FCECE9`), or `All goals achieved ✓`.
  - Streaks: `N left today` (soft warm rose `#FCECE9`) or `All done ✓` (soft sage `#EBF7E3`).
- **Countdown goals:** 1–15 character names, crisp **white card** (`bg-white`, `border-line`, subtle elevation) with Daymark `#203D43` emerald typography: `Target` icon inside a soft tinted badge (`#EFF7E8` active, `#F8F1E4` paused, `#EAF7E3` completed), bold name + uppercase status on top-left, stacked `pause`/`resume`/`done` and `delete` buttons (`minWidth: 56`, full-width centered text to avoid Android clipping, no edit action) on top-right, remaining days count + `Days to go` (or `Paused for N days` / `Goal achieved!`) on bottom-left, `CalendarDays` + `YYYY-MM-DD` on bottom-right, and a progress bar ending right at the calendar icon beside **`N% completed`** that fills gradually day by day (exact elapsed fraction with a `2%` visible minimum once at least 1 day has passed).
- **Daily streaks (opposite tracker):** 1–15 character names, sorted with **not-checked-in streaks first**. Crisp **white card** (`bg-white`, `border-line`, subtle elevation) with distinct before/after accents and **no bottom message line**: `Flame` icon badge + bold name + status tag with trailing indicator dot (`Check In` + red dot `#D94B43` before check-in; `Checked In` + green dot `#2E9E5B` after check-in), pill button switching from **`tap to check in`** (`Pointer` icon, `#FCECE9`/`#8F3D34`) to **`Done today`** (`Check` icon, `#EBF7E3`/`#1E4B30`), soft-tinted bordered day-counter tile (`01` / `Days`), and **icon-only** `edit` (`SquarePen`) and `delete` (`Trash2`) buttons with no text labels on the right. Starts at `0`, increments by `+1` **only on user click at most once per local calendar day**, and resets to `0` if a full local calendar day is missed (`src/features/countdownGoals/data/streaks.ts`, `useStreaks.ts`).
- **Late-day sad emoji warning:** When a streak is unchecked and local time is 8–10 hrs before midnight (`hour >= 14`), cards show a sad emoji warning (`😢 You haven't checked in yet today!`).
- **Local notifications (`src/features/countdownGoals/notifications/goalNotifications.ts`):** Safely guarded with `requireOptionalNativeModule("ExpoNotifications")`. Schedules a 2-day continuous-pause reminder, fires a cheering notification when a countdown completes, and schedules a `15:00` local-time streak reminder (9 hrs before midnight) when unchecked.
- **Android home screen widgets (`src/widgets/GoalsWidgets.tsx`, `goalsWidgetsBridge.ts`):** Two `2×2` resizable widgets (`CountdownGoalWidget` and `StreakGoalWidget`) showing goal name and counter value, deep-linking to `daymark://goals`, and guarded with `requireOptionalNativeModule("ExpoWidgets")` so Expo Go keeps running cleanly.

### Diary and User

- Diary remains a preparation screen pending an encryption and recovery design.
- User remains a profile/preferences placeholder.

## Temporary data model

- Daily tasks: `src/features/dailyTasks/data/dailyTasks.ts`
- Home notes: `src/features/commonTasks/data/commonTasks.ts`
- Countdown goals and pause periods: `src/features/countdownGoals/data/goals.ts`
- Daily streak goals: `src/features/countdownGoals/data/streaks.ts`
- These module-level arrays survive tab navigation while the app process is running. Data is discarded when the app process exits.
- Runtime SQLite access, its initializer/repositories, the Expo SQLite config plugin, and the `expo-sqlite` dependency have been removed.
- No backend, account, sync, or durable storage is connected.

## Planned work

- Habits, check-ins, cutoff preferences, streak history, and habit detail.
- Diary encryption, key recovery, revisions, editing rules, and calendar/reader screens.
- Opt-in reminders, additional native widgets (iOS/dated tasks/goals), optional accounts/synchronization, hardening, and release work.

## Validation

- `npx tsc --noEmit` passed after adding Streaks, goal notifications, and Goals Android widgets.
- `npx eslint` passed on Goals screen, streaks data/hook, notifications helper, Goals widgets/bridge, and `App.tsx`.
- Source search found no SQLite package, connection, or SQL statements in runtime code.
- `git diff --check` passed.
- Physical Android verification of native widgets and local notifications remains pending: `expo-widgets` and full local notification behavior require a development build (`npx expo run:android` or `eas build --profile development`).
