# Waver — Project Working Rules

## What this is

Waver ("Wave Controller") is a shared music-player widget for **Figma FigJam and Figma Design** boards: one DJ controls the playlist, and every participant who opens the player hears the same track at the same second. Sync runs on a **shared clock**, not an audio stream: the track plays locally on each machine, and the board state keeps positions in step — so the player is light, and one slow connection does not freeze the others.

Status: pre-release (never published to the community), all feature rounds complete, listing preparation in progress.

## Repository

- Single branch `main`, local only, **no remote** (amend is safe)
- Commits — **only on explicit user request**; message = one long Russian paragraph: `тип: название — детали; Проверено: …`
- Build: `npm run build` (esbuild → `dist/code.js` + locales injection into `ui.html`), types: `npm run tsc`, lint: `npm run lint`
- Figma loads `dist/code.js` + `ui.html`. Figma may serve a **stale ui.html** — to guarantee a fresh one: X-close the window + delete and re-insert the widget

## File map

| File | What |
|---|---|
| `ui.html` | player iframe (window side): `applyState` (play/pause/epoch/drift branches), `loadTrack`/`doPlay`, drop handler (reorder + `moved`), EN markup, `t()`/`applyLocales()` |
| `widget-src/code.tsx` | code side: synced state, `transport`/`play-started`/`reorder` handlers, `translate()`, property menu, canvas widget (tile), SVG waveform |
| `widget-src/locales/en.json` | the only dictionary (48 keys) — single source of truth for strings |
| `scripts/inject-locales.cjs` | build-time injection of every `*.json` from `locales/` into `ui.html` + key-parity check |
| `manifest.json` | Waver, `permissions: ["currentuser"]`, `networkAccess: *` (only for user-added audio URLs), `containsWidget` |
| `package.json` | build scripts, version 1.0.0, listing description |
| `assets/` | `icon.svg`, `icon-512.png` (listing icons) |
| `docs/listing.md` | listing kit (EN copy, screenshot plan, video script, publish checklist, QA gate) |
| `docs/privacy-policy.html` | privacy policy, ready to host (needs a public URL) |
| `README.md` | project description (RU) + dev guide |

## Platform hard facts (Figma widgets)

Must not be violated, must not be worked around:

- **No `useState`** — `useSyncedState` only (functional updates are supported)
- **No timers on the code side** — the window (iframe) is the only animation clock
- **Property menu**: a handler that returns synchronously **terminates the code run** → `onChange` must return `new Promise<void>(() => {})` (keep-alive) — do not remove
- Canvas click = **a new code run** (`winState` self-heals in the main effect)
- `figma.currentUser` — only **outside rendering**
- **The widget manifest schema is strict**: unknown properties are rejected on insert ("Manifest has unexpected extra property: …"). `description` is a plugin-manifest field only — a widget manifest has no `description` (the listing description is entered in the Community publish form)
- The widget works in **two editors**: FigJam and Figma Design (both declared in the manifest) — verify in both

## Sync model — invariants (do not break)

- Shared clock: `position = offset + (now − startedAt)`; drift check on every state application (~1×/sec via the progress broadcast)
- **Opening phase** (first `OPEN_SYNC_SEC = 10` sec of a track): divergence in either direction `|d| > 1` s → seek to the clock. Every track switch is a resync event (this is a user requirement)
- After 10 sec: correction is **forward-only > 2 s** (stale-offset protection)
- **Track start — from 0**: `selfStart` flag at the 4 start-command send sites (dblclick, manual next/prev, auto-next `onended`); clock-seek in `doPlay` — only for non-self starts
- `markPlayStarted()`: false→true transition, proximity guard `|audio.currentTime − offset| < 0.5` (a late joiner ahead of offset does NOT post) → `play-started` post → code rebases `startedAt = Date.now()` (isPlaying guard)
- `playResolved` is reset in `loadTrack` and in the epoch branch (NotAllowedError retry works on every start)
- **Single-track auto-restart**: epoch branch (same track, `startedAt` changed) → resync `currentTime` to `computedPos()` (guard `|Δ| > 0.25`) + `play()` if shared isPlaying
- Reorder: the window sends `moved` (id of the dragged track) together with `reorder` — a bare permutation is ambiguous (adjacent swap = same final order)

**Known limits** (accepted, disclosed to the user): spread is architecturally unbounded (buffering differences + clock skew); ahead-drift self-heals on the next pause/seek; double-`next` at the track boundary (two `onended`s inside the state-propagation window) — no dedup.

## UI / window — facts

- The window opens **only** from the canvas "Open player"; "Collapse" → clickable strip (the iframe keeps working); X-close is deliberate (no auto-restore)
- Position memory: `openPos`/`stripPos` in **screen coordinates** (stable under zoom/pan)
- `UI_SIZE 450×490`, `HIDE_SIZE 120×24`; sliders suppressed for keyboard (`noKeySlider`)
- Log: **single writer = the code side**, actor = `figma.currentUser`, `MAX_LOG_ENTRIES = 1000`, eye toggle collapsed by default, hidden clear = long-press `HOLD_MS = 5000`
- Track add: plus inside the list, mini form, http(s) validation, `addProbe` probe ~20 s
- Waveform: 64 bars, **one** `widget.SVG` node (playhead line inside); shape seeded per URL (FNV-1a → mulberry32: 5 sines 2–18 cycles + phrase envelope + grain); breathing — a traveling swell 0.5–1.2 (clipped at 1), 2 fps (`WAVE_STEP_MS = 500`, synced `wave-t`) **only during playback**; paused = zero board writes
- Layout: `--rail: 112px` token, fixed-width right column in both rows → the sliders' right edges are equal **by construction**; `.volIco 20px` (absorbs OS emoji-width variance), `#volume` flex:1, `#seekLabel` fills the rail + ellipsis

## Localization — rules

- **EN-only** (author's decision); **Cyrillic in source = 0** — a hard rule. The audit covers the 6 shipping files: `ui.html`, `code.tsx`, `en.json`, `package.json`, `manifest.json`, `inject-locales.cjs`
- The mechanism is kept for future languages: synced `lang` (whole board), `translate()`/`t()` with `{vars}` and key fallback, `data-locale*` + `applyLocales()`, build-time injection into `window.__LOCALES__`, `en.json` (48 keys)
- Legacy boards may carry `lang: 'ru'` in synced state — `translate()` and the window `t()` have a **defensive fallback** to en + a one-shot normalization in the main effect (one write, no log)
- Adding a language = a new `xx.json` (key parity is checked by the build) + a `Lang` type member + (opt.) a menu toggle
- Old boards named «Плейлист»: the migration was removed (author's decision) — they are renamed manually; the new-board default is `'Playlist'`

## Branding

- **"Waver"** — the name everywhere: manifest, title, package, code header
- **"DJ"** — stays in all UI strings
- **"Wave controller"** — only in the listing description (the `package.json`/`manifest.json` descriptions)
- Code comments — **English**, no AI filler

## Verification loop (mandatory before a commit)

1. `npm run build` → expect `Locales: injected 48 keys (en) into ui.html`
2. `npm run tsc` and `npm run lint` — no errors
3. Extract the `ui.html` scripts (regex on `<script>` without src) → `node --check`
4. Render harness (below) — no render loops
5. If strings were touched — the Cyrillic audit over the 6 files above

**Harness** (outside the repo, OpenCode temp dir `…/T/opencode/dj-harness`):
- `run.cjs` — renders the code side in React with a mock figma, catches render loops. Before running: `cp dist/code.js code.bundle.cjs`. `HARNESS_LANG=ru` emulates a legacy board (the fallback path). Expect `RENDER_OK … len=248` on all three runs (default / en / ru)
- `harness_wave.cjs` — 64-bar SVG / 2 fps `wave-t` / amplitudes / paused-static
- If the temp dir is gone — recreate it per the description (mock `useSyncedState` via `useState` with a stable default, `renderToString`, effect counting)

## Working rules

- Communicate with the user **in Russian**; code, comments, strings — English
- The user tests in **Figma Desktop**; after edits, remind about the possible stale ui.html
- Commit only on an explicit "commit"; before a commit — the full verification loop
- Before sync-related changes — run the harness; do not move the invariants above without an explicit task

## Pre-release (current state)

- Listing: `docs/listing.md` — EN copy (name/tagline/short/long), thumbnail 1920×1080 + 5 screenshots, publish checklist (demo video optional, not planned; playground file recommended instead)
- Privacy: `docs/privacy-policy.html` (contact knyazevi2339@gmail.com) — hosted: https://bayanvalit.github.io/Waver/privacy-policy.html (GitHub Pages, repo main `/docs`)
- `manifest.json` is publish-ready: `currentuser` + an honest networkAccess reasoning (no `description` — the widget manifest schema rejects it)
- Publish requires 2FA on the Figma account (unless SSO); review takes up to ~2 weeks
- Order: QA gate on clean boards (both editors, checklist in `docs/listing.md`) → thumbnail + screenshots (+ optional playground board) → Figma logo → Widgets → Manage widgets → ⋯ → Publish → install via the community, version 1.0.0
