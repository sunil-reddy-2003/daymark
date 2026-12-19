# Daymark product requirements

## Product scope

Daymark is a calm, private iOS and Android productivity app. Today is the primary landing view. The product supports dated tasks, reusable common tasks, countdown goals, daily habit check-ins, a client-encrypted diary, native widgets, optional reminders, and local-first use. Social feeds, public profiles, leaderboards, and collaboration are out of scope.

## User journeys and screen inventory

1. Open Today, move between dates, add/edit/complete/reorder tasks, and undo an accidental delete.
2. Open Lists, maintain reusable tasks, and explicitly copy one into a selected day.
3. Open Goals, create a short countdown, pause/resume it, and review completion.
4. Open Habits, configure a local cutoff, check in once per date, and review current/best streak and history.
5. Unlock Diary, write and save today's entry, browse dates/months/years/ranges, and read older entries without editing them.
6. Open Settings to configure reminders, privacy, recovery, account/sync, and accessibility preferences.

Planned main areas: Today, Lists, Goals, Diary, Settings. Supporting screens: onboarding, habit detail/history, goal detail, diary unlock/editor/reader/calendar, notification settings, recovery flow, account/sync settings.

The current app shell exposes Tasks, Goals, Home, Diary, and User in a persistent bottom bar, with Home as the raised center action. Home presents common tasks as the landing content. Tasks defaults to the current local date, includes progress, a month calendar with task dates highlighted, horizontal day navigation, and pull-to-refresh that returns to today. Diary currently has a preparation screen; diary content is not available until encryption is implemented.

The current visual system uses Bright Leaf (`#CDFF9B`) and Emerald Green (`#203D43`), NativeWind utilities, Lucide outline icons, and restrained Reanimated transitions for tab changes, goal cards, and modal content.

**Current runtime data note:** Daily tasks, reusable notes, goals, and goal pause periods are held in temporary in-memory arrays. They remain available across tab navigation during one app process and are lost when the process exits. The previous SQLite connection and dependency have been removed at the user's request; durable persistence and sync are not currently available.

## Product defaults

- Targets: iOS and Android.
- Accounts and cross-device sync: optional; local use works without an account.
- Task dates: local calendar date keys (`YYYY-MM-DD`); unfinished work stays on its date.
- Common tasks: templates; adding to a day creates an independent task.
- Countdown: date-derived; start date is day zero for remaining duration; pause freezes remaining days and resume shifts the end date.
- Habit: one check-in per local date, default cutoff 9:00 PM local time, with current and best streak shown separately. History is retained.
- Diary: one entry per local date, timestamped revisions on save; local timezone at entry creation is captured and governs edit lock. Only today's entry can be edited; deletion is explicit.
- Diary recovery: dedicated passphrase plus recovery key; losing both means content may be unrecoverable.
- Notifications are opt-in after a contextual explanation; no diary content in notifications.
- Offline writes are local-first. Conflict resolution will use versions and present competing changes rather than silently overwrite.

## Core data model

All local records use stable IDs and creation/update timestamps. Syncable records additionally carry owner ID, server timestamp, and version.

- `DailyTask(id, localDate, title, completedAt, position, createdAt, updatedAt, version)`; index `(localDate, position)`.
- `CommonTask(id, title, completed, position, createdAt, updatedAt, version)`.
- `CountdownGoal(id, shortName<=15, startDate, endDate, status, createdAt, updatedAt, version)` with related `GoalPausePeriod(id, goalId, startedAt, endedAt)`.
- `Habit(id, name<=15, cutoffLocalTime, timezonePolicy, currentStreak, bestStreak, createdAt, updatedAt, version)`; `HabitCheckIn(id, habitId, localDate, createdAt)` unique on `(habitId, localDate)`.
- `DiaryEntry(id, localDate, timezoneAtCreation, createdAt, updatedAt, version)`; `DiaryRevision(id, entryId, revisionNumber, encryptedPayload, algorithmVersion, salt, nonce, createdAt)` unique on `(entryId, revisionNumber)`. Text and sensitive metadata remain encrypted on device.
- `UserNotificationPreference(id, category, enabled, localTime, quietHours, updatedAt)`.
- `Device(id, userId, platform, pushToken, updatedAt)` only if push delivery is enabled.

Deletion semantics: task/goal/habit records may be locally removed and queued for sync tombstones. Diary deletion is permanent unless a deliberate encrypted backup feature is added.

## API contract outline

When sync is introduced, expose versioned REST resources under `/v1`. Every user-owned query is scoped to the authenticated user. Use stable IDs, optimistic versions, ISO timestamps, pagination for history, and a consistent `{code,message,details}` error envelope.

- `GET/POST /daily-tasks?date=YYYY-MM-DD`, `PATCH/DELETE /daily-tasks/{id}`, `PUT /daily-tasks/order` (date plus complete ordered ID set).
- `GET/POST /common-tasks`, `PATCH/DELETE /common-tasks/{id}`.
- `GET/POST /goals`, `PATCH/DELETE /goals/{id}`, `POST /goals/{id}/pause`, `POST /goals/{id}/resume`.
- `GET/POST /habits`, `POST /habits/{id}/check-ins` (idempotent for local date), `GET /habits/{id}/check-ins`.
- `POST/GET/DELETE /diary/entries/{id}/revisions`; accept and return ciphertext metadata only. Reject historical edits based on recorded date/timezone policy.
- `GET/PATCH /preferences/notifications`, `POST/DELETE /devices/{id}`.

Authentication and sensitive endpoints require rate limits; requests validate business rules and record versions. API sync is not implemented in the current local-only milestone.

## Widget and notification design

Native WidgetKit and Android App Widget/Glance components are separate native milestones. Planned widgets show a small, user-selected task list, common tasks, goal, or habit, deep-link into the corresponding screen, never show diary content, and tolerate scheduled refresh delay or unavailable data. Local notifications are preferred for device-specific reminders. Ask permission after explaining a concrete reminder; respect quiet hours, timezone changes, and disabled settings.

## Current milestone and acceptance

See [IMPLEMENTATION_PROGRESS.md](../IMPLEMENTATION_PROGRESS.md) for the feature-by-feature implementation record. Milestones follow the blueprint: foundation, daily tasks, common tasks, countdown goals, habits, diary security, diary UX, notifications, widgets, sync, hardening, release.

The current Tasks screen uses pending and completed cards, an empty card for each empty state, multiline task titles, and an expandable Completed card. Home empty-state placement depends on pending and completed counts; the Completed heading follows pending notes or begins in the lower half when only completed notes exist.

## Common tasks

Reusable tasks are stored as independent records and remain separate from daily tasks. A user explicitly chooses “Add to today”; the action copies the current title into a newly identified daily record, so future edits or completion of either record do not affect the other. Common tasks can be reordered, edited, checked off, and deleted. The first local implementation orders by an explicit position and keeps completed items after active items.

## Countdown goals

Goal names contain 1–15 characters. Creating a goal starts on the current local calendar date and accepts a duration in days; the start date is day zero and the target date displays “Due today” before it becomes completed on the following local date. Remaining days are calculated from local calendar dates on every read. Pausing freezes the remaining whole days; resuming extends the end date by the number of local date boundaries spent paused. Pause/resume state transitions are conditional and idempotent. Goal and pause records are local-only at this stage. Milestone notifications and a configurable prolonged-pause reminder are planned for the notifications milestone.
