# Daymark implementation progress

This file describes the current code in the workspace. Product plans that are not implemented are listed separately from working features.

## Current app foundation

- Expo SDK 58, React Native, TypeScript, NativeWind, Lucide icons, Reanimated, Gesture Handler, `expo-widgets`, `@expo/ui`, and `expo-notifications`.
- The shell has five tabs: Task, Goals, Home, Diary, and User. The shared floating navbar lives in `src/components/FloatingNavbar.tsx` (`NavbarBackground` decorative SVG + `NavigationRow` with five equal `flex: 1` `tabSlot` containers).
- Matches the reference design: full-stadium cream pill (`68px` height, `34px` radius, `94%` width, soft diffused SVG shadow with no harsh border). Whichever tab is selected (`Task`, `Goals`, `Home`, `Diary`, or `User`), the SVG concave U-cradle (`valleyDepth = 52px`) smoothly glides to that tab's center and the selected tab floats upward inside a `66px` lime-green (`#CDFF9B`) circle containing both its dark teal icon and bold label. Outer tabs (`Task` and `User`) smoothly blend the notch into the pill's semicircular end caps. Inactive tabs sit centered in the pill with muted `#75858A` icons and labels.
- Each tab sits inside a plain `<View style={styles.tabSlot}>` (`flex: 1`) with static `Pressable` styles and full-width `Text` labels (no `numberOfLines` truncation or `includeFontPadding: false` clipping on Android bold weights).
- Safe-area layout and the shared bottom bar are owned by `App.tsx` on the `#F6F8F4` canvas background. Any tab switch dismisses the Home note composer before changing screens.
- All five screens share a unified `src/components/ScreenHeader.tsx` (`50px` leaf avatar circle, `23px` title, `12px` subtitle, `px-5 pb-4 pt-5`) with an optional `right` slot for existing screen actions (`Refresh` + `Calendar` on Task). Goals uses a floating bottom-right `+` button matching Home.

## Implemented features

### Home notes

- Time-based greeting and avatar placeholder, note list, edit-on-tap, checkbox completion, delete action, and long-press reorder.
- A floating add action opens the bottom composer. The composer focuses the input, dims the app content, saves notes, and dismisses on outside tap.
- Empty-state layout follows the task counts:
  - No notes: first-note message centered in the available Home content area.
  - Pending only: show pending notes without an empty message or Completed section.
  - Pending and completed: place Completed directly after pending notes.
  - Completed only: render the caught-up message and Completed section inside a single `ScrollView`, keeping the message block at a consistent `50%` height so the `Completed · N` heading stays anchored directly beneath the message (never pushed to the bottom) and does not jump when toggled. Expanded completed notes animate in smoothly one by one with a staggered `FadeInDown`.
- Completed notes are collapsed by default and can be expanded.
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

- Daily tasks use local date keys, with date navigation, calendar date markers, progress, pull-to-refresh, and horizontal day swipes.
- The screen contains pending and completed task cards, separate empty states, multiline task titles, completed dates, and collapsible completed rows.
- Pending items can be reordered; completed items are excluded from the reorder input. Delete supports undo.
- Add, edit, toggle, delete, restore, and reorder update the in-memory task list without a database reload.

### Countdown Goals & Daily Streaks (Goals tab)

- Segmented switcher inside `src/features/countdownGoals/screens/GoalsScreen.tsx`: **Countdown** and **Streaks** with an animated sliding pill and smooth horizontal swipe anywhere on the screen (`Gesture.Pan()` + Reanimated `translateX` pager). A floating bottom-right **`+`** FAB (matching Home) creates whichever type is active; `+` was removed from the header.
- **Countdown goals:** 1–15 character names, rounded warm botanical card (`#93C08C` active, `#E2D9C5` warm sand when paused, `#A9D29A` completed): `Target` icon, bold name + uppercase status on top-left, stacked `pause`/`resume`/`done` and `delete` buttons with **full visible labels** (`min-w-[44px]`, no edit action) on top-right, remaining days count + `Days to go` (or `Paused for N days` / `Challenge achieved!`) on bottom-left, `CalendarDays` + `YYYY-MM-DD` on bottom-right, and a full-width progress bar (`#203D43` fill on `#EDF3EA` track, `#7C6A4E` on `#F4F0E6` when paused) that fills gradually as days pass.
- **Daily streaks (opposite tracker):** 1–15 character names, sorted with **not-checked-in streaks first**. Uses distinct warm colors before and after check-in: muted terracotta-rose (`#C98780`) with **`tap to check in`** pill and `"Small steps count. Check in and keep your streak alive! 🔥"` before check-in; calm botanical green (`#82BF7D`) with **`Done today`** pill and `"Well done! You're showing up for yourself. 💚"` after check-in. Outlined rounded counter box (`01` / `Days`) in white text, and **icon-only** `edit` (`SquarePen`) and `delete` (`Trash2`) buttons with no text labels on the right. Starts at `0`, increments by `+1` **only on user click at most once per local calendar day**, and resets to `0` if a full local calendar day is missed (`src/features/countdownGoals/data/streaks.ts`, `useStreaks.ts`).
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
