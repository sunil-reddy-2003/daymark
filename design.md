# Dailio design process

This document records the product and interface design process: the goals, decisions, implementation sequence, and current state. It is a living design record, not a source of new requirements that overrides the product blueprint or a direct user request.

## 1. Design intent

Dailio is designed as a calm, private, mobile-first daily planning companion. Its interface should make it easy to see what matters today, capture a thought quickly, and revisit dated work without mixing it into another day. Local use is the default; optional sync and reminders are later capabilities. Diary content is treated as sensitive and is not exposed before a reviewed encryption design exists.

### Design principles

1. **Today first:** open into a useful daily workspace, with dated tasks one tap away.
2. **Fast capture:** keep common tasks and notes quick to create, edit, complete, and reorder.
3. **Clear date context:** show which day is active and make calendar and swipe navigation predictable.
4. **Quiet hierarchy:** use concise headings, readable spacing, and uncluttered rows instead of nested cards for every item.
5. **Stable navigation:** keep the shared bottom navigation in the same position across screens and while transient UI is open.
6. **Privacy by default:** keep records on device for the current milestone; never show diary plaintext in notifications or widgets.
7. **Accessible feedback:** use labels, disabled states, focus, progress, and restrained motion to communicate state.

## 2. Product discovery and scope

The blueprint defines a local-first productivity app for iOS and Android, including dated tasks, reusable common tasks, countdown goals, habits, an encrypted diary, reminders, widgets, and optional synchronization. Public profiles, social feeds, leaderboards, and collaboration are outside scope.

Core journeys identified from the blueprint:

- Navigate dates, manage daily tasks, track progress, and recover from accidental deletion.
- Maintain reusable tasks separately and deliberately copy them into a selected day.
- Create and pause countdown goals whose remaining time is derived from local dates.
- Check in to habits at most once per local date and review streak history.
- Unlock a private diary, save today's entry, and browse older entries read-only.
- Configure privacy, reminders, accessibility, recovery, and optional sync.

The first implementation order follows feature dependencies: foundation, daily tasks, common tasks, countdown goals, habits, diary security, diary experience, notifications, widgets, sync, hardening, and release. See [IMPLEMENTATION_PROGRESS.md](IMPLEMENTATION_PROGRESS.md) for the status of each feature.

## 3. Information architecture

The current application shell has five persistent destinations:

| Destination | Purpose | Current state |
| --- | --- | --- |
| Tasks | Date-specific task list, progress, calendar, and day navigation | Implemented locally |
| Goals | Countdown creation, pause/resume, and completion | Implemented locally |
| Home | Reusable common notes/tasks and fast capture | Implemented locally |
| Diary | Private journal entry and history | Preparation screen only; waits for encryption design |
| User | Profile, activity stats, settings, and authentication (local mode pending backend) | Implemented locally |

Home is the raised center action in the shared bottom bar. The bar is part of the app shell, outside individual screens, so screen content and navigation remain independently laid out. Visited tabs remain mounted inside `TabLayer` (lazy-mounted on first visit) and switch **instantly** (`opacity: 1` / `0`, no fade delay or vertical settle) like Instagram, paired with snappy critically-damped navbar springs (`damping: 32/30`, `stiffness: 420/440`). Tapping a different tab while a bottom composer is open dismisses it before changing screens. **Android back navigation** (`BackHandler`) handles both 3-button Back and edge-swipe gestures uniformly: close open composer → step back inside User sub-screens → return to Home → allow OS exit only at the Home root.

## 4. Visual design system

### Color

Strict 6-color botanical-sage palette used across every screen, card, modal, composer, and navigation control:

- **`#ebf1ed`:** lightest mist (top gradient stop, glossy card base, inverse text on dark controls).
- **`#b9cabe`:** soft sage (mid gradient stop, active navbar circle, subtle input fills, secondary pills).
- **`#81938a`:** sage slate (bottom gradient stop, disabled labels, subtle tracks/dividers).
- **`#50605a`:** deep moss slate (secondary text, inactive icons, delete/edit icons).
- **`#2d2e2b`:** charcoal moss (primary buttons, FABs, dark progress cards, active borders).
- **`#121212`:** obsidian (highest-contrast titles, active navbar text/icon, task text).
- **Streak dots only:** red (`#D94B43` unchecked) and green (`#2E9E5B` checked in) are strictly reserved for the indicator dots inside `StreakCard`.

Every screen sits over a full-screen top-to-bottom SVG linear gradient (`src/components/ScreenGradientBackground.tsx`) driven by the active theme in `src/theme/themes.ts` + `src/theme/useTheme.ts` (defaults to **Botanical Sage**: `#ebf1ed` → `#b9cabe` → `#81938a`, with live switching across all screens, cards, icon badges, composers, ripple microinteractions, Goals/Streaks/Daily stats visualizations, and the floating navbar to **Warm Sand**, **Mist Ocean**, **Soft Lavender**, and **Muted Rose** from Settings → Appearance and themes). Cards use a clean transparent frosted glass treatment (`rgba(235, 241, 237, 0.48)`, crisp `rgba(235, 241, 237, 0.85)` border, **no Android `elevation`** so translucent surfaces never render double-frame shadow halos).

### Type and hierarchy

Use a clear page heading, a short secondary line, then direct task content. Primary text uses Emerald Green; explanatory copy uses the muted token. Task names should remain the visual focus. Empty states use one centered, friendly instruction rather than decorative content or an empty card.

### Icons and motion

Lucide outline icons provide consistent navigation and action symbols. Motion uses short Reanimated fades and restrained press feedback. Animation should support a state change without blocking touch or shifting persistent navigation.

### Shared screen header

All five destinations (`Task`, `Goals`, `Home`, `Diary`, `User`) share `src/components/ScreenHeader.tsx`: a `50px` live `UserAvatar` (displaying the user's uploaded photo or fixed default sage initials consistently across all screens), `23px` title, `12px` muted subtitle, and consistent `px-5 pb-4 pt-5` spacing. Tabs with existing header actions pass them into the `right` slot (`Refresh` and `Calendar` on Tasks); Goals uses a floating bottom-right `+` FAB matching Home. The header stays fixed at the top of every screen so switching tabs never shifts header height or position.

### Shared floating navigation

The app shell uses one shared floating stadium pill (`src/components/FloatingNavbar.tsx`) at 94% width, `68px` height, `34px` corner radius (full semicircular ends), centered near the bottom above the Android safe-area inset on the `#F6F8F4` canvas. It renders a warm off-white `#FFFDF7` surface with a soft diffused SVG shadow following the bar silhouette (no hard outer border stroke) and five equal `flex: 1` tab slots (`Task`, `Goals`, `Home`, `Diary`, `User`). Each tab places a centered `24px` Lucide outline icon directly above a centered single-line `11.5px` label.

Its layout separates decoration from interaction and avoids Android Fabric layout bugs:
- `NavbarBackground` is an absolutely positioned decorative SVG (`pointerEvents="none"`) initialized from window width and kept synced via `onLayout`. It renders a pure symmetrical stadium `<Rect rx={34} ry={34} />` clipped by an SVG `<Mask>` containing a concave U-cradle cutout (`buildNotchCutoutPath`: `NOTCH_HALF = 55`, `SHOULDER_CTRL = 35`, `VALLEY_CTRL = 40`, `VALLEY_DEPTH = 48`) that tracks `activeCenterX` inside `[CORNER_RADIUS + NOTCH_HALF + END_GAP, width - (CORNER_RADIUS + NOTCH_HALF + END_GAP)]` (`END_GAP = 3`). Both outer rounded corners remain smooth and intact for every active tab.
- `computeNavbarLayout` dynamically positions all five tabs with Reanimated spring transitions: first (`Task`) and last (`User`) tabs use the manually tuned proportional reference positions (`END_TAB_ICONS = [0.493, 0.611, 0.718, 0.84]`, mirrored for `User`); intermediate tabs group unfocused icons closer together on each side (`1/3` for `Goals`, `2/2` for `Home`, `3/1` for `Diary`).
- Every active tab shares the same floating behavior: it lifts inside the cradle with a `58px` `#b9cabe` circle holding a slightly larger `#121212` icon (`22px`) and bold label. Unfocused tabs render only smaller `#50605a` icons (`20px`) with no labels.

## 5. Screen design decisions

### Home and common tasks

- A time-based greeting and avatar placeholder anchor the header; a short secondary line clarifies the space.
- Mirrors the Tasks tab card system using `"tasks"` terminology, **without inline `+ Add` / `+ Add task` buttons** (Home keeps its single floating bottom-right `+` FAB):
  - Active tasks sit inside a rounded white **`Common tasks`** card (`{N} pending` header + subtle divider), with edit-on-tap, completion checkbox, delete action, and long-press reorder.
  - Empty state: rounded white card with `ClipboardList` leaf badge, **`No tasks yet`**, and `"Add your to-dos and keep track of them."`.
  - All completed: rounded white card with `CheckCircle2` leaf badge, **`All tasks completed`**, and `"Nice work!"`, followed by the separate collapsed **`Completed (N)`** card.
- Completed tasks sit in a separate rounded white **`Completed (N)`** card, collapsed by default; expanding reveals rows smoothly one by one with a staggered `FadeInDown`. Each completed row displays **`Completed on <date>, <time>`** matching the Tasks tab.
- Home notes use `18px` text (`15px` for compact daily task rows), Home status messages use `17px`, the `Completed · N` heading uses `15px` with a `21px` chevron (`strokeWidth: 2.2`), and completed rows render a `2px` rounded per-line strikethrough bar measured via `onTextLayout` for crisp visibility on both single-line and multi-line text.
- Completed notes are collapsed by default and expand on tapping the Completed heading.

### Note composer

The composer is transient, focused, and anchored to the bottom of the app content:

- Opening + or editing a note shows a “Write a note...” input inside `ComposerOverlay` (`150ms` UI-thread scrim fade + `24px` slide-up with `requestAnimationFrame` focus for instant response), focuses it, and brings up the keyboard.
- Save is a plain text action. It is disabled for empty or whitespace-only content and enabled for trimmed text.
- Saving updates the temporary in-memory note array, clears the draft, and closes the composer.
- Dismissing without saving clears unsaved text. A scrim covers app content and navigation; tapping outside dismisses, while tapping the composer allows typing.
- While any bottom composer is open or the soft keyboard is visible (`keyboardDidShow` / `keyboardDidHide`), the shared navbar stays hidden in place (`opacity: 0`, `pointerEvents="none"`) so it never floats visibly below the composer or animates down from mid-screen as the Android keyboard closes.
- Implementation uses a sibling overlay layer and a keyboard-adjusting composer only. The whole Home screen is not wrapped in a keyboard-avoiding layout and is not removed from flex flow.
- Android uses `softwareKeyboardLayoutMode: "resize"`; safe-area bounds keep the app layer away from the system status and navigation areas.

This interaction is deliberately separate from screen layout. The regression that caused the navigation to jump was caused by making the entire Home screen absolute when the composer opened and applying keyboard avoidance to all of Home. The corrected structure leaves Home and the bottom bar in normal flow and places the scrim/composer above them.

### Note drag and reorder

- Note rows use stable record IDs as keys and are memoized. Stable callbacks and memoized row data limit rerenders to items whose order or active-drag state changed.
- Drag gestures remain on the UI-thread animation path provided by Gesture Handler and Reanimated. App data is not reloaded while dragging.
- On drop, the ordered list is reflected in local state immediately. The temporary in-memory store retains order only for the life of the app process; no database write occurs.
- The installed `react-native-draggable-flatlist` version compared and updated a ref and scheduled an `InteractionManager` reset from its render path whenever ordered keys changed. The project post-install patch moves detection/reset to `useLayoutEffect`, avoiding render-time side effects during concurrent rendering.
- The library patch is maintained in `scripts/patch-draggable-flatlist.cjs`; reinstalling dependencies reapplies it. Review the patch if the drag-list dependency changes.

### Home Notes Android Widget

- Uses `expo-widgets` + `@expo/ui/jetpack-compose` (`src/widgets/HomeNotesWidget.tsx`) inside a rounded `#203D43` card (`24dp` radius, `16dp` padding) with a `#F6F8F4` `Notes` title on the top-left and a Bright Leaf (`#CDFF9B`) pill `+` button (`48x32dp`) on the top-right.
- Displays **only incomplete Home notes** (compact circular bullet rows, up to 5 visible with `+N more`).
- Empty states: `"No notes yet"` centered when no notes exist; `"All notes done!"` centered in Bright Leaf when all notes are completed.
- The `+` pill deep-links to `dailio://home?compose=1` via `openURL`, launching Home with the note composer open and input focused (identical to the in-app `+` button). The widget body and title open `dailio://home`.
- Updates are pushed via `src/widgets/homeNotesWidgetBridge.ts` whenever `tasks` changes. Lazy-loading protects Expo Go from missing native module crashes; rendering the widget on the Android home screen requires a development build.
- Because Home notes still use the temporary in-memory store, widget data resets if the app process exits until durable storage is re-introduced.

### Tasks

- Default to today's local calendar date. Daily progress renders as a compact inline animated **circular progress ring** (`DailyProgressRing`, `44px` SVG ring with centered percentage) inside the top-right of the **`Your tasks`** card header, replacing the separate dark progress bar card, inline `+ Add` button, and `{N} pending` subtitle. The date bar uses a 5-day **calendar-leaf date strip** (`CalendarLeafDateStrip.tsx`): 5 vector tear-off calendar pages centered on the selected date (`[d-2, d-1, d, d+1, d+2]`) with bare `<` / `>` chevrons, an enlarged center leaf, consistent header-band color across all days, solid `#121212` body highlighting on the present day even when another date is selected, tap-to-jump on flanking leaves, tap-to-open calendar modal on the center leaf, and `"Month Year"` displayed in `ScreenHeader`'s subtitle. Re-tapping the **`Task`** navbar item while browsing another date returns directly to today (and closes the calendar modal if open). Header titles show **`Yesterday`**, **`Today`**, **`Tomorrow`**, or weekday name. **Past days are read-only** (no add, floating `+` FAB, check, edit, reorder, or delete controls). Today and future days show the floating bottom-right **`+`** FAB (`bottom: 108`) matching Home and Goals.
- Keep pending tasks in a rounded card with a title and add action (sort/options menu removed; explicit `minWidth: 74` prevents Android `+ Add` clipping). Task rows wrap multiline titles and do not use dividers between rows.
- Adding or editing a dated task opens the same Home-style bottom composer overlay owned by `App.tsx` (`bg-black/45` scrim covering the navbar; tap outside to dismiss). **Tasks-only Repeat section** below the input is a text-only trigger button (no icons) defaulting to **`Does not repeat`**, opening a radio-circle popup with **`Does not repeat`**, **`Repeat daily`**, and **`Custom`**. Selecting the first two closes the popup immediately; **`Custom`** opens a second centered popup with **Days** (`All` toggle + Mon–Sun), **From** / **To** pickers, and **`Done`**. A summary line beneath the button reads **`Repeats daily`** or **`Repeats weekly on <days>; until <last date>`**. Recurring tasks show a subtle `Repeat` subtitle badge on `TaskItem`, highlight every scheduled date on the calendar, track completion independently per local date, and preserve per-date drag ordering without touching Common Tasks or other tabs.
- Use a centered empty card with “No tasks yet” when both sections are empty, and “All tasks completed” when only completed tasks exist.
- Render Completed as a separate rounded card, collapsed initially, with a full-width heading row and chevron. Completing a task increments the count without auto-expanding the section. Expanded rows retain completed styling and display `Completed on <date>, <time>`.
- Keep pending and expanded completed tasks in a stable-key list so completion can move an item between sections without replacing the screen.
- Include a calendar affordance. Dates containing tasks are highlighted; dates without tasks remain normal. The calendar modal uses a fixed 6-row × 7-column `flex: 1` grid (constant card height across all months and picker views; ensures Saturday always renders on Android), bare month chevrons, horizontal month swiping with slide transition, a distinct `#B24C43` accent for Sundays, `"Highlighted dates have tasks"` below the month/year, and a **Year → Month → Day** picker when tapping the `[Month Year]` heading. Tapping anywhere outside the calendar modal dismisses it.
- Selecting a date opens that date's task list and gives a clear empty-day message when there are no tasks.
- Fast UI-thread horizontal swipes (`Gesture.Pan()` + Reanimated tumble transition combining `translateX`, `perspective: 900`, subtle `rotateY`/`rotateZ`, `scale`, and `opacity`; instant activation at `±12px`, velocity flick `|vx| > 260`, drag threshold `±42px`) and bare previous/next chevron arrows (no background container, `strokeWidth: 2.6`, no inline `"Go to today"` link) traverse dates. Pull-to-refresh reloads and returns to today.
- Daily records remain date-keyed; unfinished tasks do not silently roll into a different day.
- Daily tasks and calendar task-date markers use a temporary in-memory array and clear when the app process exits.

### Goals (Countdown & Streaks)

- A segmented switcher (`Goal` | `Streaks`, renamed from `Countdown`) with an animated sliding pill sits under the shared header; swiping left/right anywhere on the screen smoothly transitions between both pages via a Reanimated horizontal pager (`Gesture.Pan()`). The `+` creation button sits as a bottom-right floating action button (`bottom: 108` above the floating navbar, matching Home) and hides while the composer is open.
- **Bottom Goal/Streak composer (in `App.tsx`):** Mirrors Home's overlay architecture so the `bg-black/45` scrim dims the entire viewport including the shared navbar. There is **no Cancel button** — tapping anywhere on the dimmed area cancels and clears drafts. Goal composer shows `Create a goal`, `"What do you want to achieve?"` (`0/15`), `duration` + `days` + **`save goal`**, and `"decrements once per day automatically"`. Streak composer shows `Create a streak` (or `Edit streak`), `"What habit do you want to build?"` (`0/15`), and right-aligned **`save streak`**.
- **GitHub-style Delete Confirmation Modal:** Replacing system `Alert`, both Goal and Streak deletions require typing the exact name before the full-width **`delete this goal`** / **`delete this streak`** button enables (boxed `X` closes; info note reads `"This action cannot be undone."`).
- **Inline segment status indicators:** The separate `StatusPillBar` is removed; status lives directly inside the **`Goal | Streaks`** pill switch as compact dot/count markers (Goal: red dot + paused count, green dot when all active, green check when all achieved; Streaks: red dot + unchecked count, green check when all done), keeping both states visible regardless of which tab is selected.
- **Countdown goals:** Names are limited to 1–15 characters. White card (`bg-white`, `border-line`, subtle elevation) with Emerald (`#203D43`) primary text and muted (`#75858A`) secondary text: `Target` icon badge (`#EFF7E8` active, `#F8F1E4` paused, `#EAF7E3` completed) + name/uppercase `STATUS` top-left, stacked `pause`/`resume`/`done` and `delete` buttons (`minWidth: 56`, centered `width: "100%"` labels to avoid Android truncation, **no edit action**) top-right, numeric counter + `Days to go` (`Paused for N days` when paused, `Goal achieved!` when completed) bottom-left, `CalendarDays` + `YYYY-MM-DD` bottom-right, and a horizontal progress bar (`#203D43` fill active, `#B08448` paused, `#2E9E5B` completed) aligned to end at the calendar icon beside **`N% completed`**, advancing incrementally every day (`2%` minimum visual fill once `elapsedDays > 0`). Remaining days auto-decrement once per local calendar date; completion triggers a cheering notification and pausing schedules a 2-day reminder.
- **Daily streaks:** Names are limited to 1–15 characters. **Not-checked-in streaks always appear first.** White card (`bg-white`, `border-line`, subtle elevation) with **no bottom message line**: `Flame` icon badge + bold name + status tag with trailing dot (`Check In` + red dot `#D94B43` before check-in; `Checked In` + green dot `#2E9E5B` after check-in), pill button switching from **`tap to check in`** (`Pointer` icon, `#FCECE9`/`#8F3D34`) to **`Done today`** (`Check` icon, `#EBF7E3`/`#1E4B30`). Middle soft-tinted outlined counter box (`01` / `Days`); right column with **icon-only** `edit` (`SquarePen`) and `delete` (`Trash2`) buttons (no labels). Starts at `0`, increments by `+1` **only on manual tap, at most once per local calendar day**, and resets to `0` on a missed local day. Local streak reminder (`15:00`, 9 hours before midnight) remains scheduled for unchecked streaks.
- **Android home-screen widgets (`plugins/withIndividualGoalWidgets.js`, `assets/widget-previews/`):** Exactly 4 native Android `RemoteViews` widgets (`Common Tasks`, `Daily Tasks`, `Goal`, `Streak`), all providing both static `android:previewLayout` XML (API 31+) and `android:previewImage` PNGs (`res/drawable-nodpi/preview_*.png`) so HyperOS and older launchers show full widget previews instead of the bare app icon. `Goal` and `Streak` use a fixed **`133dp × 133dp`** rounded square (`22dp` corners, matching Chrome Dino's `1:1` proportion on-device) with a 3-row hierarchy: icon + status (+ Streak dot) on row 1, full-width auto-sized `sans-serif-black` name (`9.5sp..13sp`) on row 2 so 15-character names stay bold and never truncate, and enlarged baseline-aligned counter + unit (`48sp` / `18sp` `day`/`days` for Streak, dynamic sizing for 3+ digits) anchored at the bottom to eliminate excess empty space. Reddish `#F2D7D5`/`#8F3D34` marks Paused Goals and unchecked Streaks; the Goal/Streak picker screens dynamically adopt the active app theme gradient and surface tones via `syncWidgetThemeNative`; tapping only task headings opens the app.
- Both Countdown and Streak records use temporary in-memory arrays and clear when the app process exits.

### Diary

Diary writing and storage remain unavailable until encryption and recovery choices have been designed and reviewed. The eventual screen supports today's editing, historical reading, calendar navigation, and explicit deletion. Historical entries are not editable under the current product rule. Diary text must not appear in logs, notifications, widgets, or server plaintext.

### User & Authentication

- Matches the two wireframe blueprints using frosted botanical-sage cards (`rgba(235, 241, 237, 0.48)`, `1px` border, no Android `elevation`):
  - **Frame 1 (`UserScreen.tsx`):** Back button left, edit pencil right, centered `88px` avatar (tap to preview full-screen with a top-left back arrow and tap-outside-to-close backdrop) with a compact `26px` bottom-right **camera badge** (`Take photo`, `Upload from gallery`, or `Remove photo` via `expo-image-picker`) falling back to the fixed default sage initials style when no photo is set (no color preset switching), centered name + `Signed in`/`Guest` badge + email, and guest `Sign in / Sign up` CTA.
  - **5 Activity cards (`Your activity`):** Live 2+2+1 grid (**Daily tasks**, **Common tasks**, **Goals**, **Streaks**, **Diary**). Each card's top-right `↗` launches `ActivityDetailView.tsx` through a custom Reanimated **shared-element card-to-screen expansion** (`SharedActivityOverlay.tsx`: `460ms` ease-in-out expansion & `460ms` reverse collapse connecting card shape, radius, title, hero value, and subtitle with zero ghosting), paired with compact stat tiles and a collapsible **`Recent activity (N)`** card (collapsed by default). **Daily tasks only** places the **Time period** dropdown filter inside the hero card (replacing the circle icon): **Today** → Pie/Donut chart, **This week** → stacked Bar chart with values inside completed & pending segments, **This month** → grouped 2-bar-per-week chart (flush Completed + Uncompleted bars with values inside + `Week N` labels), **This year** & **Custom range** → Line/Area trend graph with point values, paired with responsive KPI tile rows. **Common tasks** displays the same donut chart with no filters (`Total tasks`). **Goals** renders a **Mountain summit** SVG visualization with a **This month / This year / Custom range** dropdown filter inside the hero card; each achieved goal's peak height scales proportionally by its duration in days, showing its name and `{durationDays}d` beside a small pennant flag (scrolls horizontally past 4 peaks). **Streaks** displays a **Streak garden** SVG visualization where each habit starts as a seed (`0`), grows a taller stem with **leaves equal to its streak count**, and evolves into a **branching tree at 20+ leaves** that grows taller, thicker, and fuller organically with higher streaks (no `+N` badge). Includes an **All / 0–50 / 50–100 / 100–150 / Custom** day-range dropdown filter inside the hero card.
  - **Bottom action menu:** Opens **Edit profile** (separate **First name** / **Last name** saved directly from Sign Up without splitting, **Email**, optional **Date of birth** with swipeable Tasks-style `DobCalendarModal` supporting month/year/year-page swiping, optional **Mobile number** with inline searchable country code dropdown defaulting to India `🇮🇳 +91`, and photo upload), **Settings** (Frame 2 accordion with **Notifications** expanded by default, plus **Appearance and themes**, **Privacy and security**, **Help and support**, **About**), **Change password** (`ChangePasswordView.tsx`, styled identically to `AuthView` with the shared `PasswordStrengthMeter` revealed when focusing the new password input), and **Logout** (confirmation modal) / **Sign in**. Sub-routes render inside a Reanimated `SubRouteSlideOverlay` (`300ms` right→left enter, `260ms` left→right exit) over `ScreenGradientBackground` instead of early-returning so the main Profile `ScrollView` remains mounted and preserves its scroll position and UI state when returning. Re-tapping the **`User`** navbar tab while inside a sub-route or expanded activity card smoothly returns to the User main screen.
- **Auth screen (`AuthView.tsx`):** Modern minimal Sign in / Sign up layout matching the reference with an animated top **pill switcher** (`Sign in` | `Sign up`), **Google** and **Guest** quick buttons, `Or` divider, Instagram-style animated **floating label inputs** across all form fields (`FloatingLabel` in `AuthFormFields.tsx`), side-by-side **First Name / Last Name** fields and a **Re-enter Password** field with mismatch validation on Sign up, and a **password strength meter** (animated bar + 4 check criteria including symbol) revealed **only when the password input is focused** during Sign up. Shows floating error toasts on Sign in/Sign up/Change Password and a success toast on Home after sign-in/sign-up. Shares the botanical-sage palette and never stores passwords in plain text. When `EXPO_PUBLIC_API_BASE_URL` is unset, authentication runs in local in-memory mode pending backend deployment.
- Every data store is partitioned by `ownerId` (`"guest"` vs `user.id`) with optional non-destructive guest-to-account migration after sign-in.

## 6. Interaction and state design

- **Tasks:** create, edit, complete/uncomplete, reorder, delete, undo delete, move dates, refresh.
- **Common tasks:** create, edit, complete/uncomplete, reorder, delete. They are separate records from daily tasks; adding one to a date creates an independent daily copy.
- **Goals:** create, pause/resume, delete with confirmation, and reconcile status based on local date on read.
- **Composer:** closed → opening/focus → typing → save/close, or outside-dismiss/clear. Keep focus and keyboard state synchronized with visibility.
- **Calendar:** open → select a date → load its records → return to the relevant task page.
- **Loading and errors:** show a compact progress indicator while loading; provide a retry action for failed reads; use an empty state for successful reads with no records.

## 7. Data and platform constraints

- Store dates as local calendar keys (`YYYY-MM-DD`) where the feature is date-based.
- Current runtime data is held in feature-owned in-memory arrays and is cleared when the app process exits. Durable persistence is intentionally not part of this temporary-data implementation; SQLite and its Expo plugin are removed.
- Use stable IDs, explicit ordering positions, and creation/update timestamps.
- Do not silently roll unfinished work forward or couple a reusable template to a daily copy.
- Support iOS and Android patterns using Expo SDK 58 and React Native; use Expo-supported configuration for native behavior.
- The shared app shell owns persistent navigation. Feature screens own feature presentation and operations; cross-feature state should be exposed through hooks/repositories.
- A future API is versioned and authenticated, scopes user-owned data, and transmits only encrypted diary payloads and versioned crypto metadata.

## 8. Accessibility and responsive behavior

- Give icon-only actions accessibility labels and use tab roles/selected state for navigation.
- Keep controls comfortably tappable and make disabled Save visually muted as well as functionally disabled.
- Preserve readable text size and contrast across the leaf/emerald palette.
- Keep keyboard focus visible, the composer above the keyboard, and background controls inert while the scrim is active.
- Ensure the shared navigation remains stable on small screens and during keyboard transitions.
- Respect safe areas so overlays do not cover Android system navigation or the status bar.

## 9. Implementation and validation process

For each feature:

1. Read the product blueprint and existing implementation before editing.
2. Record requirements and acceptance behavior in this design file and the product requirements document where appropriate.
3. Implement one feature at a time in its feature module, following the existing Expo, TypeScript, NativeWind, and temporary in-memory data patterns.
4. Keep shared shell changes limited to cross-screen behaviors such as persistent navigation and global overlays.
5. Run `npx expo lint` and `npx tsc --noEmit` before marking the change complete.
6. For native keyboard, widget, notification, and release behavior, verify on a physical device when one is available and record the result accurately.
7. Update [IMPLEMENTATION_PROGRESS.md](IMPLEMENTATION_PROGRESS.md) after each feature with implementation and verification status.

### Current validation record

- Latest current-code checks: `npx tsc --noEmit` and `npx eslint` pass across Goals (`Countdown` + `Streaks`), notifications helper, Home Notes + Goals Android widgets, and `App.tsx`.
- Runtime source search confirms SQLite and SQL connections are absent.
- Physical Android validation of native widgets and local notifications is pending; `expo-widgets` requires a development build (`npx expo run:android` or `eas build --profile development`).

## 10. Deferred decisions and known gaps

- Diary encryption algorithm/library, KDF calibration, secure key storage, recovery flow, and key rotation require a dedicated design before diary persistence.
- Habit interaction and history screens are not implemented yet.
- Notifications, widgets, backend, accounts, sync, conflict UI, and production release operations are planned milestones, not current capabilities.
- User profile, authentication UI, live activity stats, and owner-scoped in-memory isolation are implemented locally; remote backend auth, `expo-secure-store` native persistence (requires dependency + rebuild), image picker for custom photos, and server-side ownership enforcement remain pending.
- The app remains local-first; server validation, sync queues, conflict management, and multi-device guarantees are not available yet.

## 11. Source of truth

- Product requirements and acceptance scope: [docs/product-requirements.md](docs/product-requirements.md).
- Data flow and security boundaries: [docs/architecture.md](docs/architecture.md).
- Feature completion and verification: [IMPLEMENTATION_PROGRESS.md](IMPLEMENTATION_PROGRESS.md).
- Feature implementation: `src/features/` and the shared shell in `App.tsx`.

