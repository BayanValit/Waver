# Waver — Figma Community listing kit

Everything for the publish form and asset production, EN. Copy from here.

## Name

Waver

## Tagline (one-liner)

Keep everyone on the same wave — a shared music player for Figma and FigJam boards.

## Short description (listing card)

Wave controller: keep everyone on the same wave — a shared music player for Figma and FigJam boards.
One DJ controls the playlist, every participant stays in sync — no calls, no links. Public audio links, live canvas tile, activity log, anonymous likes, listener counter, live mini strip.

## Long description (listing page)

Waver is a wave controller for Figma and FigJam: a shared music player that keeps everyone on the same wave. It works in both editors — FigJam boards and Figma design files.

One person is the DJ — everyone else just listens. The player lives inside the board: the DJ opens the window, picks a track, and every participant who opens the window hears the same track at the same second. No calls, no links, no "which tab is it in?".

### How it works

Waver syncs a shared clock, not the audio stream. The track plays locally on each participant's machine, and the board state keeps the positions in sync — so it stays light even with many participants, and a slow connection on one side does not freeze anyone else.

### Features

- **Shared playlist** — add tracks by public link (https://…/track.mp3), optional labels, rename them, drag & drop reorder
- **One DJ** — play/pause, track switching, seek, and volume sync to every open window in under a second
- **Live canvas tile** — the current track, the DJ's name, an animated waveform, and a "Run player" button, right on the board
- **Likes** — rate tracks with a heart: everyone sees the counts, nobody sees who liked what (anonymous by design)
- **Listener counter** — 🎧 N in the player header: how many people are on the wave right now
- **Collapsible** — the window folds into a thin live strip on the canvas: the seek line, the listeners, and the likes keep showing while the music plays; the strip remembers where you put it
- **Activity log** — who added, removed, reordered, played, or paused, with timestamps (up to 1000 entries)
- **Multiple windows** — each participant can open their own window whenever they want

### Good for

Design sprints, workshops, game jams, remote standups, study rooms, office parties — anywhere a shared soundtrack keeps the room on the same wave.

### Requirements

Public direct links to audio files (mp3, ogg, wav, m4a, …). Services that require a session or a token (Spotify, YouTube, etc.) do not work — direct files only.

### Privacy

The widget uses your Figma name only to attribute actions in the shared log. All data lives in the board's widget state; nothing is sent to the developer or any third party. Privacy policy: https://bayanvalit.github.io/Waver/privacy-policy.html

## Icon

`assets/icon-512.png` (512×512) — upload to the form.

## Listing images (all 1920×1080, 16:9, PNG, EN UI)

**Thumbnail (обложка) — 1920×1080 (16:9)**: официальный recommended size. **Карусельные кадры** — формат не обязателен (Figma принимает любой, карточка подстроится letterbox'ом): 16:9 держим как единый стиль набора, но если кадр лучше ложится в другую пропорцию (окно плеера почти квадратное 450×490 — для `01-hero` допустим более близкий кроп, например 4:3), это нормально. Скриншот в Figma Desktop в нативном Retina → resize (sips: `-Z 1920` + `-c H W`, или Preview) → PNG. Ключевые элементы держать в центре кадра (страховка от letterbox).

**Иконка**: загружать `assets/icon-512.png` как есть (форма рекомендует 128×128 как размер отображения — 512 уменьшится, чёткость сохранится, отдельную 128-ю версию делать не надо).

Термины (используются в сценариях ниже):
- **виджет** — плитка на холсте: имя плейлиста, «DJ …», текущий трек, волновая форма, кнопка «Run player»
- **меню-плеер** — окно плеера, основной UI-компонент: шапка с именем плейлиста, список треков, транспорт (⏮ ⏸ ⏭ + seek), громкость, журнал
- **мини-меню** — свёрнутая тонкая кликабельная полоска на холсте (текст «Expand»)

Файлы сохранять в `docs/screenshots/` ровно с этими именами — скелет README подхватит их автоматически.

### 00-thumbnail.png — обложка (обязательна формой)

FigJam-доска, светлый фон, на доске **ничего больше нет**:
- **меню-плеер** — открыт, чуть левее центра, размер M или L. Внутри: имя плейлиста в шапке, 4–5 треков (текущий подсвечен), транспорт с кнопкой паузы ⏸ (т.е. трек играет), seek-бар залит ~40%, громкость ~70%.
- **виджет** — справа от меню-плеера: имя плейлиста, «DJ Name», текущий трек, волновая форма (залита ~⅓ до playhead), кнопка «Run player».
Задача: за одну секунду понятно «музыкальный плеер играет внутри доски». Мини-меню в кадре нет.

### 01-hero.png — меню-плеер во весь рост

Чистый холст FigJam, других объектов нет. По центру — **меню-плеер** максимального размера L, всё окно в кадре с полями:
- Шапка: 🎵 + имя плейлиста; справа кнопка «Collapse»
- Список: 4–5 треков с подписями; текущий трек подсвечен акцентным цветом
- Ряд транспорта: ⏮ ⏸ ⏭, время (например 1:23 / 3:45), seek-слайдер залит ~40%
- Ряд громкости: 🔊, слайдер ~70%
- Журнал свёрнут: иконка-глаз в «выключенном» состоянии, панель лога не раскрыта
Виджет и мини-меню в кадре нет.

### 02-canvas-tile.png — виджет в Figma Design

Файл **Figma Design** (не FigJam!) — виден дизайн-холст. По центру — только **виджет**: имя плейлиста, «DJ …», трек, волновая форма, кнопка «Run player».
Меню-плеер не открыт, мини-меню нет. Задача кадра: показать, что виджет работает в обоих редакторах.

### 03-collapsed-strip.png — мини-меню

Холст FigJam:
- **мини-меню** — тонкая кликабельная полоска с текстом «Expand» (плеер свёрнут)
- (опц.) **виджет** рядом с полоской — плитка по-прежнему показывает текущий трек и «DJ …», т.е. плеер жив, пока свёрнут
Меню-плеера в кадре нет — это и есть показанное состояние.

### 04-add-track.png — добавление трека

Чистый холст, **меню-плеер** открыт (трек играет). Внутри меню-плеера, под списком треков, раскрыта мини-форма:
- поле URL с реалистичной ссылкой: `https://example.com/tracks/northern-lights.mp3`
- поле подписи с коротким лейблом: `Northern Lights`
- кнопки Cancel / OK
В остальном меню-плеер обычный (список, транспорт, громкость).

### 05-activity-log.png — журнал активности

Чистый холст, **меню-плеер** открыт, журнал **раскрыт** (иконка-глаз «включена»), панель лога занимает нижнюю часть окна. В логе 6–8 записей разных типов с разными именами акторов и читаемым временем (MSK):
- … added a track
- … play
- … reordered
- … volume 70%
- … seek 1:23
- … pause

Сверху — список треков (текущий подсвечен). Виджет и мини-меню в кадре нет.

Правила: только реальный UI (без макетов), в фоне — никаких личных файлов и чужих виджетов, светлый фон, один и тот же зум во всех кадрах. Имя в «DJ …» и в записях лога — это имя профиля Figma (на наших кадрах — «Иван Князев»): это данные пользователя, не строка интерфейса, менять не надо.

## Playground file (optional, recommended instead of a video)

A small **FigJam board** with the widget inserted and 2–3 public tracks added: the reviewer (or a prospective user) installs nothing and hears the player in action — the best possible demo for a shared music player. Upload it on the "Choose some images" page of the publish form.

## Demo video — optional (NOT required for approval)

Dropped from the plan to save effort: the form only requires the icon + an image thumbnail, and the carousel accepts images fine. If we ever record one: 20–30 s, 1080p+, sound ON (the sound is the point), original → `docs/demo.mp4` (gitignored), uploaded straight to the form.

| t (s) | Scene |
|-------|-------|
| 0–3 | FigJam board, widget tile with "Run player". Click → the window opens |
| 3–8 | DJ double-clicks a track → ▶, waveform animates; canvas tile shows the track + "DJ Name" |
| 8–14 | Second window (participant) — the same track at the same second; DJ seeks → both jump together |
| 14–19 | Add a track: "+" → URL + label → OK; drag the track up (reorder) |
| 19–24 | "Collapse" → thin strip on the canvas; click the strip → the window returns to its place |
| 24–30 | The log (eye icon) with entries; end frame: tile + "Waver — keep everyone on the same wave" |

## Data security disclosure (form answers)

The Publish modal's **Data security** page (optional, but recommended — an
approved disclosure shows a "Data security info available" label on the
Community listing). Answers for Waver; nothing in v1.1 changed them (no
backend, no auth, no new network destinations; likes and log live in board
state only):

1. **Do you host a backend service for your plugin or widget?**
   "No, I do not host a backend service for my plugin/widget". All sync goes
   through Figma's own widget synced state (board state); the developer runs
   no server. (1b/1c: not applicable.)
2. **Does your plugin or widget make network requests with services you don't
   host?**
   "Makes network requests not captured by the above" + describe: "The widget
   only fetches the public audio-file URLs (e.g. .mp3/.ogg/.wav) that users
   themselves add to the shared playlist, hosted on any domain (manifest
   `networkAccess.allowedDomains: *`). These GET requests carry no data read
   or derived from Figma's APIs; there is no analytics, telemetry or tracking
   of any kind." (Same facts as the manifest `networkAccess.reasoning`.)
3. **Does your plugin or widget have user authentication?**
   "No, my plugin/widget does not require or use any user authentication".
   The widget runs inside the user's Figma session; `figma.currentUser` is
   used only to attribute log entries and likes on the board. (3b: not
   applicable.)
4. **Do you store any data read/derived from Figma's plugin API?**
   Select all that apply: **"Yes, my plugin/widget stores data read/derived
   from Figma's plugin API in a way not captured by the above."** — not
   "No" (the widget does store data) and not "locally" (the widget synced
   state is board-synced Figma storage, not localStorage/clientStorage/
   pluginData). The two required descriptions:
   - *How and where this data is stored:* "All data is stored in the widget's
     own synced state — the shared, Figma-provided widget storage that lives
     inside the Figma file and syncs to every client of that file through
     Figma's infrastructure. It holds the shared playlist (track URLs and
     labels), playback state (current track, position, volume, transport),
     window/strip positions, the activity log (actor name, action, timestamp)
     and track likes (actor name, track id). Nothing is stored on developer
     servers or in local storage; the data disappears with the file."
   - *Who can access this data and any relevant data handling policies:*
     "Only people with access to the Figma file can see this data — exactly
     like the rest of the board's content. The developer never receives,
     stores or sees any of it: no backend, no analytics or telemetry, no
     third-party sharing. Actor names in the log and likes are the users' own
     Figma names, already visible on the board. Data is kept for the lifetime
     of the file's widget state; the full handling description is published
     in the privacy policy:
     https://bayanvalit.github.io/Waver/privacy-policy.html"
5. **How do you manage updates to your plugin/widget?**
   "I am a solo developer. I manage and update my plugin/widget myself."
   Updates go through Figma's Community publish flow with Figma review; each
   version has release notes; the source repo documents behaviour and sync
   invariants; no remote config and no auto-updates outside Figma's review.

Privacy policy URL (separate form field):
https://bayanvalit.github.io/Waver/privacy-policy.html

## Release notes (form text, Version 2)

Paste into the Publish modal's Release notes field:

v1.1 — social wave & stability:

- Likes: rate tracks with a heart — anonymous counts in the player and on the collapsed strip (who liked what stays private)
- Listener counter: 🎧 N in the player header and on the strip — see who's on the wave right now
- Live collapsed strip: the folded player now shows a seek line, the listener counter and the current track's likes; click the strip to expand
- Rename tracks in place: click the name (or the pencil), type, Enter to commit
- Browser-based Figma supported end-to-end: the window joins the shared clock immediately (starts muted, one click unmutes)
- Volume icon reflects level and mute; transport buttons disable when unavailable (empty playlist, single track)
- Cleaner canvas tile: no like display, one fixed size (the old S/M/L size menu is removed — it reloaded the window)
- Stability: the window self-heals if the platform closes it; the shared clock keeps running while nobody is listening — the next window resumes from the same position

## Publish checklist

- [ ] Final QA on a clean board (gate below) + fresh `npm run build`
- [ ] 6 listing images 1920×1080 (`00-thumbnail.png` + 5 shots) → `docs/screenshots/` (scenarios above; the README skeleton fills in automatically)
- [x] Privacy policy hosted publicly: https://bayanvalit.github.io/Waver/privacy-policy.html (GitHub Pages, из `docs/`)
- [ ] Figma account: **2FA enabled** (required to publish, unless SSO login)
- [ ] (Optional) Playground file: a FigJam board with the widget + 2–3 public tracks
- [ ] Figma Desktop: Figma logo → **Widgets** → **Manage widgets** → ⋯ next to Waver → **Publish** (name/tagline/description from this file, category, icon, thumbnail, screenshots, privacy URL, support contact = knyazevi2339@gmail.com)
- [ ] Review: up to ~2 weeks
- [ ] After approval: install from the community path into a clean board, verify end-to-end, ship version 1.0.0

## Final QA gate (clean board, before publishing)

Fresh FigJam board; delete any widget instances and re-insert (Figma may serve a stale ui.html — X-close + delete/re-insert guarantees a fresh one).

1. Add tracks, incl. a ~5 MB file (slow buffer → start-from-0 path)
2. Transport: play/pause, seek, volume, prev/next (sliders: no keyboard)
3. Auto-next at track end, incl. single-track playlist
4. Track switch (next/prev, manual and auto) — auto-correction fires on any switch (opening phase)
5. Drag & drop reorder — the log shows the dragged track, not the shifted one
6. Log: entries with actor + time, eye toggle (collapsed by default), clear on 5 s long-press
7. Sizes S/M/L; collapse → strip → expand; position memory (window and strip)
8. Second window (second "participant") — sync of position/volume
9. Canvas tile: name, DJ, track, waveform animates while playing / static when paused, "Run player"
10. EN-only everywhere; property menu = size dropdown only
11. Figma Design pass (the manifest declares both editors): fresh design file — open the window, play a track, check the canvas tile, collapse/expand, position memory
