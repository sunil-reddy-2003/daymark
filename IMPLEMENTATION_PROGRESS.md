# Daymark implementation progress

This file describes the current code in the workspace. Product plans that are not implemented are listed separately from working features.

## Current app foundation

- Expo SDK 58, React Native, TypeScript, NativeWind, Lucide icons, Reanimated, Gesture Handler, `expo-widgets`, `@expo/ui`, and `expo-notifications`.
- The shell has five tabs: Task, Goals, Home, Diary, and User. The shared floating navbar lives in `src/components/FloatingNavbar.tsx` (`NavbarBackground` decorative SVG + `NavigationRow` with five equal `flex: 1` `tabSlot` containers).
- Matches the reference design (manually tuned in `src/components/FloatingNavbar.tsx`): full-stadium pill (`68px` height, `34px` radius, `94%` width, soft diffused SVG shadow with no harsh border). Uses a pure `<Rect rx={34} ry={34} />` masked by a smoothly gliding concave U-cradle cutout (`NOTCH_HALF = 55`, `SHOULDER_CTRL = 35`, `VALLEY_CTRL = 40`, `VALLEY_DEPTH = 48`, `END_GAP = 3`) paired with dynamic tab-center spacing (`computeNavbarLayout`). For the first (`Task`) and last (`User`) tabs, unfocused icons use reference proportional positions (`END_TAB_ICONS = [0.493, 0.611, 0.718, 0.84]`, mirrored for `User`); middle tabs use dynamic symmetric spacing (`1/3`, `2/2`, `3/1`). The selected tab floats upward inside a `58px` `#b9cabe` circle with a slightly larger icon (`22px`) and its label visible; unfocused tabs display only smaller icons (`20px`) with no labels.
- Each tab sits inside a plain `<View style={styles.tabSlot}>` (`flex: 1`) with static `Pressable` styles and full-width `Text` labels (no `numberOfLines` truncation or `includeFontPadding: false` clipping on Android bold weights).
- Safe-area layout, the shared bottom bar, and the full-screen descending gradient background (`src/components/ScreenGradientBackground.tsx`: `#ebf1ed` → `#b9cabe` → `#81938a` via `react-native-svg`) are owned by `App.tsx`. Visited tabs stay mounted inside `TabLayer` (lazy-mounted on first visit) with smooth UI-thread crossfade + subtle vertical settle (`220ms`/`160ms` cubic easing) instead of unmounting/remounting screens on every switch. While any bottom composer is open **or the keyboard is visible**, the navbar stays hidden in place (`opacity: 0`, `pointerEvents: "none"` via `Keyboard.addListener("keyboardDidShow" / "keyboardDidHide")`) so it never peeks below the composer or rides down from mid-screen while the Android keyboard dismisses. Any tab switch dismisses open bottom composers before changing screens.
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
- Completed tasks are collapsed by default and expand/collapse instantly (no stagger or row exit animations). Tapping the **`Completed (N)`** header bar (`src/components/CompletedHeaderBar.tsx`) triggers a center-out sage ripple (`scaleX: 0 → 1` over `280ms`) that fades out as soon as it fills both edges. Pending (uncompleted) tasks also render instantly in both Home and Dated Tasks. Each completed Home task records `completedAt` and displays **`Completed on <date>, <time>`** matching the Tasks tab.
- Home note drag-and-drop keeps `keyExtractor`, `onDragEnd`, `ListFooterComponent`, and list styles memoized/stable and skips reorder writes when `from === to`.
- Home notes (`18px`/`28px`), empty/caught-up messages (`17px`/`28px`), and the Completed heading (`15px`) with chevron (`21px`, `strokeWidth: 2.2`) use larger legible sizing; completed task/note items draw a `2px` custom per-line strikethrough bar via `onTextLayout` (falling back to native `line-through` before layout). Tapping an uncompleted task's checkbox checks it and draws the `2px` strikethrough smoothly from left to right (`340ms` cubic ease-out, `500ms` total beat) before moving it out of the pending list (works in both Home and Dated Tasks; tapping again cancels).

### Home Notes Android Widget

- Implemented with official Expo SDK 58 `expo-widgets` + `@expo/ui/jetpack-compose` in `src/widgets/HomeNotesWidget.tsx` (isolated `'widget'` runtime).
- Configured in `app.json` with `scheme: "daymark"`, `android.package: "com.daymark.mobile"`, and `expo-widgets` (`enableAndroid: true`, resizable `4x2` default cell size, `minWidth: 250`, `minHeight: 140`).
- Matches the reference layout in Daymark's dark teal (`#203D43`) and Bright Leaf (`#CDFF9B`) palette: `Notes` title on top-left, pill-shaped `+` button on top-right.
- Shows **only incomplete Home notes** (up to 5 rows with `+N more` overflow), `"No notes yet"` when empty, and `"All notes done!"` when all notes are completed.
- Tapping `+` opens `daymark://home?compose=1`, which `App.tsx` handles via `Linking` to switch to Home and open the note composer just like the in-app `+` button. Tapping the widget body or title opens `daymark://home`.
- `src/widgets/homeNotesWidgetBridge.ts` lazy-loads `HomeNotesWidget` inside `try/catch` and syncs `updateSnapshot` whenever `tasks` updates so **Expo Go** continues to run without crashing (native widgets require a development build).

### Dated Tasks

- Daily tasks use local date keys (read synchronously via `listDailyTasksSync` on date change so swiping never flashes `"No tasks yet"` before showing tasks), with bare chevron date navigation (no button boxes or `"Go to today"` link; tapping the visible date also opens the calendar), calendar date markers (dismissible by tapping outside the calendar modal), progress, pull-to-refresh, and fast UI-thread horizontal day swipes with a smooth tumble transition (`translateX`, subtle `rotateY`/`rotateZ` tilt, `scale`, and `opacity`).
- The screen contains pending and completed task cards (sort/ordering controls removed), separate empty states, multiline task titles, completed date & time (`Completed on <date>, <time>`), and collapsible completed rows that stay collapsed when completing a task (only updating the count).
- Adding or editing a dated task opens the same Home-style bottom composer overlay (owned by `App.tsx`, full-screen `bg-black/45` scrim covering the navbar, dismissible by tapping outside, no popup modal). The **`+ Add`** and **`+ Add task`** buttons use explicit React Native flex styling (`minWidth: 74` / `108`) to prevent Android label clipping.
- The **Daily progress** card animates both the bar fill width (UI-thread `withTiming`, `850ms` cubic ease-out) and the percentage readout (`displayProgress` counting smoothly in sync).
- The calendar modal renders a fixed 6-row × 7-column `flex: 1` grid (constant `298px` body height across all views and months, fixing missing Saturday dates on Android), bare month chevrons (no background boxes), horizontal month swiping with slide transition (wrapped in its own `GestureHandlerRootView` inside `<Modal>` so Android dispatches touches), a distinct muted-red accent (`#B24C43`) for Sundays, `"Highlighted dates have tasks"` below the month/year, and tapping `[Month Year]` opens a **Year → Month → Day** picker inside the same fixed-size card.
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
- **User tab (`src/features/user/`):** Replaced placeholder with a complete profile, activity, settings, and authentication experience matching the 6-color botanical-sage palette:
  - **Profile section:** Avatar (initials + 6 selectable sage/moss/charcoal/mist/slate/obsidian presets), full name, email, `Signed in` / `Guest` badge, `Edit profile` view, and a `Sign in / Create account` CTA for guests.
  - **Personal activity (`useActivityStats.ts`):** Live 2×2 stat grid derived directly from app stores (zero hardcoded values): Total tasks completed (`dailyTasks` + `commonTasks`), Current streak (highest active streak), Goals achieved (completed countdown goals), and Diary entries (`0` until diary persistence exists).
  - **Account settings (`SettingsSubViews.tsx`):** Functional sub-views for Personal information, Notifications (toggleable preferences persisted per owner), Appearance & themes (Botanical Sage swatch + compact/reduce-motion toggles), Privacy & security (account/session/storage/diary lock status), Help & support (FAQ accordion), and About Daymark.
  - **Authentication (`AuthContext.tsx`, `services/authService.ts`, `SignInView.tsx`, `SignUpView.tsx`):** Supports Sign-up (full name, email, password policy checklist, confirm password, show/hide password, duplicate email check), Sign-in (email, password, show/hide, forgot password flow), and Logout confirmation modal (`"Are you sure you want to log out?"`, Cancel / Logout; never deletes account or stored data). Redirects to Home after sign-in/sign-up.
  - **Secure storage adapter (`services/secureStorage.ts`):** Uses `expo-secure-store` via `requireOptionalNativeModule("ExpoSecureStore")` when available, with an in-memory fallback for Expo Go/unbuilt runtimes. Never stores plain-text passwords.
  - **Owner-scoped data isolation:** `dailyTasks.ts`, `commonTasks.ts`, `goals.ts`, and `streaks.ts` now partition records by `ownerId` (`"guest"` vs `user.id`). Switching accounts or logging out resets all visible hooks via `accountVersion` so no previous user's data is ever shown. Optional non-destructive guest-to-account migration banner copies guest records into a signed-in account without deleting guest data.
  - **Backend status:** No backend API exists in the repo yet. `authService.ts` uses `EXPO_PUBLIC_API_BASE_URL` when set and documents the required REST contract (`POST /v1/auth/register`, `POST /v1/auth/login`, `POST /v1/auth/refresh`, `POST /v1/auth/logout`, `POST /v1/auth/forgot-password`, `GET /v1/users/me`, `PATCH /v1/users/me`); without it, auth runs in clearly labeled local in-memory mode for the current process.

## Temporary data model

- Daily tasks: `src/features/dailyTasks/data/dailyTasks.ts` (partitioned by `ownerId`)
- Home notes: `src/features/commonTasks/data/commonTasks.ts` (partitioned by `ownerId`)
- Countdown goals and pause periods: `src/features/countdownGoals/data/goals.ts` (partitioned by `ownerId`)
- Daily streak goals: `src/features/countdownGoals/data/streaks.ts` (partitioned by `ownerId`)
- User auth/session/preferences: `src/features/user/` (local in-memory registry pending backend; session/prefs via `secureStorage.ts`)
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
