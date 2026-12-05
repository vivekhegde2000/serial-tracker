# Next features plan: login + Google Drive/Sheets sync

## Decision: Option A, manual sync only

"Registration/login" and "sync to Google Drive/Sheets" don't have to be
separate systems. If Google Sign-In is the only login method, the same
OAuth flow gives both identity *and* API access to Drive/Sheets — no
custom user database or password storage needed.

Two client-light options were considered — a fully client-side approach
(Option A), and that same approach plus a small token-exchange
serverless function to enable background sync while the app is closed
(Option B, previously documented here). **Decision: Option A, with sync
triggered manually only** — see "Why Option A is sufficient" below for
why Option B's rationale no longer applies and isn't part of this plan.

## Non-negotiable scope constraint

**The app must keep working fully offline, and existing local features
must not be touched.** Concretely:
- The existing **local "Export CSV" feature stays exactly as it is** —
  same component, same behavior, untouched code path.
- **"Sync now"** (push/pull with Google Drive) is a **new, additive**
  feature.
- **"Export to Google Sheet"** is a **new, additive** feature, separate
  from the local CSV export — it may reuse the same row-shaping logic
  conceptually, but as its own function/component, not a modification
  of `ExportButton.tsx`'s existing CSV behavior.
- Add/edit/view/delete/search all continue to work with zero network
  dependency, exactly as today. Google Sign-In is entirely optional —
  an enhancement layered on top of the app, never a requirement to use
  it.

## Why Option A is sufficient

Google Identity Services (GIS) issues an OAuth access token straight to
the browser. The app calls the Drive/Sheets REST APIs directly with
`fetch` + `Authorization: Bearer <token>`. No server, no database —
stays on gh-pages exactly as deployed today.

- **Auth**: GIS "Sign in with Google" → ID token (email, name, picture)
  = the login/registration, no passwords ever.
- **Storage**: the user's *own* Google Drive/Sheets — each user's data
  lives in their own account, so per-user isolation is free.
- **Cost**: $0. **Infra**: none.

The one real limitation of pure client-side OAuth is that it can't get
a long-lived refresh token, so it can't reliably sync in the
background while the app is closed — that's exactly what Option B
existed to solve. Since **sync here is manual-only by design** (the
user explicitly taps "Sync now" while the app is open), that
limitation is irrelevant, and Option B's added complexity (a
serverless function, token exchange, extra infra to run) buys nothing.
Option A alone is sufficient and is the simpler, more robust choice for
this app's actual requirements.

## Auth design: lazy, zero Google calls until invoked

Because sync is manual-only, the app should make **zero Google-related
network calls on normal launch** — no silent token-refresh attempt on
mount, nothing. This keeps the offline-first character completely
clean: a user who never taps "Sign in" or "Sync" never causes a single
request to Google, which matters for a mostly-offline, mobile,
battery/data-conscious app.

- Auth check happens lazily, only when the user opens the account/sync
  UI or taps "Sync now."
- **Token storage: in-memory only** (never localStorage/IndexedDB) —
  access tokens are short-lived (~1hr); persisting only the
  non-sensitive profile (name/email/avatar) in localStorage lets the
  header show "signed in as ___" instantly without holding the token
  itself.
- If no valid token is cached when "Sync now" is tapped, prompt sign-in
  interactively at that moment rather than pre-emptively.
- **Revised after testing:** originally, "Sign in with Google" requested
  only identity scope, with Drive access requested separately (and
  incrementally) the first time a sync/export ran — the conventional
  "least privilege" pattern. In practice this meant every user hit a
  second, seemingly-redundant consent popup right after signing in.
  Since there's no other reason to sign in to this app except to enable
  sync/export, that separation wasn't protecting anything real — it was
  just friction. Sign-in now requests identity **and** Drive scopes
  together in one popup, and primes the Drive-token cache so the first
  "Sync now"/"Export to Google Sheet" click doesn't prompt again. The
  export button's fully-independent path (usable without ever signing
  in) still requests Drive access entirely on its own when needed.

### Libraries — deliberately minimal
- **Google Identity Services**: just a
  `<script src="https://accounts.google.com/gsi/client">` tag — no npm
  package needed. `@react-oauth/google` (MIT) is a thin, optional
  convenience wrapper if a ready-made React button is preferred.
- **Skip the `googleapis` npm package** — it's Node-oriented and heavy.
  Call the REST endpoints directly with `fetch`:
  - `https://www.googleapis.com/drive/v3/files` (create/list/get/update)
  - `https://sheets.googleapis.com/v4/spreadsheets/{id}/values/{range}`
    (append/update/get)

## What to sync where — Drive JSON as source of truth, Sheets as a separate export feature

The app's data (`Item`: itemName, serialNumber, location, timestamps)
is naturally tabular, so Sheets is tempting as *the* sync store — but
it's a poor fit as the engine of record: no real delete semantics,
fragile if a user manually reorders/edits rows, awkward conflict
handling.
- **Sync engine of record ("Sync now")**: a single JSON file in the
  user's Drive `appDataFolder` (hidden, one file per user). Push/pull
  the whole item set (small data volume for this app — even thousands
  of items is still tiny JSON). **Scope correction (found during
  testing):** appDataFolder access needs its own `drive.appdata` scope
  — `drive.file` alone doesn't cover it. The two features' scopes
  (`drive.appdata` for sync, `drive.file` for the visible Sheets export
  file) are requested together as one combined scope string in
  `driveToken.ts`, so there's one shared token and one consent prompt
  covering both.
- **"Export to Google Sheet"**: a separate, new one-click action — a
  readable *view* of the data, not the sync mechanism, and not a
  replacement for the existing local CSV export. **Implemented via the
  Drive API's CSV-to-Sheet conversion-on-upload** (uploading a file with
  a Sheets mimeType, which Drive auto-converts) rather than the Sheets
  API — this keeps it covered by the same `drive.file` scope already
  granted for sync, avoiding the separate, sensitive `spreadsheets`
  scope entirely. The Sheets API endpoint listed under "Libraries"
  below was the originally planned approach; it turned out not to be
  needed.

## Data model changes needed
The current `Item` type already has `updatedAt` (good — enables
last-write-wins). Two things are missing for safe multi-device sync:
- **Delete tombstones**: `useItems.ts`'s `deleteLocation` currently
  does a hard `db.items.where('location').equals(location).delete()`.
  A hard delete has no record to sync to other devices — device B will
  just see the item still exists forever. Needs either a soft-delete
  flag (`deletedAt: string | null` on `Item`) or a small separate
  `deletedIds` log table that sync consults before purging. The
  existing `removedIds` list already used by `saveLocationRows`
  extends naturally into a tombstone log.
- **Merge algorithm**: per item id, last-write-wins by `updatedAt`; a
  tombstone with a newer timestamp than a remote edit wins and
  deletes; a remote edit newer than a local tombstone "undeletes"
  (resurrects) it. Still needed even though sync is manual — two
  devices can each sync independently at different times and still
  need correct merging when their data has diverged. Standard,
  well-understood approach at this data scale — no need for CRDTs or
  operational transforms.

## Sync trigger: manual only

- A single **"Sync now"** button is the only way sync ever runs. No
  auto-sync on app foreground, no `online` event listeners, no
  background sync — deliberately out of scope, not just deferred.
- Store `lastSyncedAt` locally to show "Synced 2 min ago."

## PWA-specific risk to test early
OAuth popup flows can behave inconsistently inside an installed/
standalone PWA and in some in-app/WebView browsers on Android — worth
prototyping first, before building the rest, given the mobile-heavy
user base. If popups prove unreliable, GIS supports a redirect-based
fallback.

## Rollout phasing

1. ✅ **Phase 0 — done.** GCP project, OAuth consent screen, "Sign in
   with Google" button wired up (auth only, no sync yet, lazy — no
   calls until the user opens this UI). `src/auth/googleIdentity.ts`,
   `src/auth/googleProfile.ts`, `src/auth/useGoogleAuth.ts`,
   `src/components/AccountMenu.tsx`. Uses the popup-based OAuth token
   flow (not Google's rendered button / One Tap) for reliable
   click-triggered sign-in with app-consistent styling.
2. ✅ **Phase 1 — done.** `deletedAt: string | null` added to `Item`;
   Dexie bumped to `db.version(2)` with an `.upgrade()` that backfills
   existing rows automatically. `useItems.ts` now filters deleted items
   out of every read and soft-deletes instead of hard-deleting.
3. ✅ **Phase 2 — done.** `src/sync/merge.ts` (pure last-write-wins
   merge, unit-tested with Vitest — the project's first test suite,
   `npm run test`), `src/sync/driveClient.ts`, `src/sync/driveToken.ts`,
   `src/sync/syncEngine.ts`, `src/sync/useDriveSync.ts`. "Sync now" and
   "Synced ⟨time⟩" live in `AccountMenu`, signed-in state only. One
   deliberate simplification from this doc: skipped the "re-pull
   immediately before the final write" optimistic-concurrency guard —
   the added complexity wasn't worth it for manual, low-concurrency
   sync.
4. ✅ **Phase 3 — done.** `src/sync/sheetExport.ts`,
   `src/components/ExportToSheetButton.tsx`, wired into the toolbar
   next to (not inside) the existing `ExportButton`. Doesn't require
   prior "Sign in with Google" — requests Drive access itself on first
   use, reusing the cached token if sync already granted it this
   session.
5. ✅ **Phase 4 — fixes after real-world testing.**
   - **Sheets export moved to the Sheets API.** Drive's CSV-to-Sheet
     conversion guessed cell types (serials lost leading zeros, `12E5`
     became a number, long numeric serials became `1.23E+18`) and named
     the tab after the file, so the title appeared twice. The export
     now calls `spreadsheets.create` with explicit cell types: text for
     names, serials and locations, a real date-time for "Created at",
     a bold frozen header, a tab named "Items", and auto-sized columns.
     The Sheets API accepts `drive.file`, so **no new scope** is needed.
     The Google Cloud project must have the **Google Sheets API enabled**.
     Titles include seconds, and filtered exports are labelled as such.
   - **Shared sign-in state** (`GoogleAuthProvider`/`useGoogleAccount`):
     the export goes to the signed-in account, verified like sync.
   - **Sync UI**: a labelled "Sync" button, a status line ("Synced
     11:01 AM" / "3 changes not synced"), a prompt right after sign-in,
     and a "Synced N items" confirmation. "Last synced" now survives
     sign-out, since it describes the local data, not the session.
   - **Lost-edit race fixed**: the local read, merge and write now run in
     one Dexie transaction *after* the download, instead of writing back
     a snapshot taken before it.
   - **Clock skew**: local edits use `nextUpdatedAt` (at least the
     previous `updatedAt` + 1ms), so an edit always supersedes the
     version it was made on.
   - **Tombstones are scrubbed**: a deleted item keeps only its id and
     timestamps, locally (Dexie v3 upgrade) and in Drive (on sync).
   - **Account switch**: "Merge" or "Replace with this account's items";
     sign-out can also remove all items from the device. Both refuse to
     discard changes that aren't in any Drive yet.
   - **Popup reliability**: for signed-in users only, the Google script is
     preloaded in the background, so the first tap after a reload isn't
     blocked as a popup. Users who never sign in still cause no Google
     requests.
   - **Robustness**: downloaded sync data is validated, a deleted sync
     file is re-found or re-created automatically, the oldest file wins if
     two were ever created, expired/revoked tokens are dropped on 401, and
     Google's own error messages are shown.
