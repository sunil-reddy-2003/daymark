# Daymark architecture

## Current architecture

The app is an Expo SDK 58 React Native TypeScript client. Screens and feature logic live in `src/features`. Current task and goal data lives in module-level in-memory arrays; it survives tab navigation while the process is running and is discarded when the app process exits. The runtime has no database connection and does not send user records to a server.

## Target architecture

```mermaid
flowchart LR
  UI[Expo Router screens] --> Features[Feature modules]
  Features --> Repo[Repository interfaces]
  Repo --> SQLite[Local SQLite]
  Repo --> Sync[Optional sync queue]
  Sync --> API[Versioned REST API]
  API --> Modular[Modular monolith]
  Modular --> PG[(PostgreSQL)]
  Diary[Diary feature] --> Crypto[On-device encryption]
  Crypto --> SQLite
  Crypto --> API
  API -->|ciphertext only| PG
  Native[WidgetKit / Android App Widgets] --> Shared[Shared widget snapshots]
```

The eventual server should be a modular monolith with PostgreSQL, not a set of microservices. Authentication remains separate from the diary key. The diary client serializes a validated structured document, encrypts it with a vetted authenticated-encryption library and password-based KDF, and sends ciphertext plus versioned crypto metadata only. The server cannot merge diary plaintext; synchronize revisions and surface conflicts.

## Routing and modules

The repository currently uses an in-app five-tab shell in `App.tsx` with screens kept in their feature modules. NativeWind 4 provides utility styles through Tailwind CSS 3, while Lucide supplies consistent SVG icons. Reanimated handles screen and card entrance transitions. Feature modules own UI, hooks, domain rules, and temporary data modules. Daily tasks, reusable notes, goals, and pause periods share in-memory state across screen mounts while the app process is alive.

Countdown rules live in `src/features/countdownGoals/domain/dates.ts` and the temporary goals store. It uses calendar date keys, never a decrementing counter. Goal pause history is also held in memory.

## Security and threat model

- Device theft: OS device protections and secure storage for key material; lock diary content behind its dedicated credential.
- Account compromise or malicious API access: authorize every user-owned resource and keep diary decryption credentials independent of account auth.
- Server/database breach: diary payloads and sensitive metadata are ciphertext; TLS protects transport.
- Password guessing: vetted memory-hard KDF with unique salt and calibrated cost; rate-limit online sensitive endpoints. Recovery key is explicit.
- Tampering: authenticated encryption rejects modified payloads; never render failed decryptions.
- Logs/crash reports/widgets/notifications: redact secrets and never include diary content.
- Lost password and recovery key: diary content may be irrecoverable; communicate before setup.

Encryption design, library selection, and key-rotation migration must be completed before diary persistence or sync. Do not claim the current app implements diary security.

## Testing and release strategy

Milestones require typecheck and lint before completion. Date and streak calculations should have focused unit coverage; persistence flows need integration coverage; widgets need real-device checks. Release progresses through development, staging, internal testing, then gradual production rollout with rollback and deletion procedures. No backend, widget extension, encryption, or sync is present yet.
