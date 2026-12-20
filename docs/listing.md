# Waver — Figma Community listing kit

Everything for the publish form and asset production, EN. Copy from here.

## Name

Waver

## Tagline (one-liner)

Keep everyone on the same wave — a shared music player for Figma and FigJam boards.

## Short description (listing card, <250 chars)

Keep everyone on the same wave — a shared music player for Figma and FigJam boards. One DJ controls the playlist, every participant stays in sync. Public audio links, live canvas tile, activity log.

## Long description (listing page)

Waver is a wave controller for Figma and FigJam: a shared music player that keeps everyone on the same wave. It works in both editors — FigJam boards and Figma design files.

One person is the DJ — everyone else just listens. The player lives inside the board: the DJ opens the window, picks a track, and every participant who opens the window hears the same track at the same second. No calls, no links, no "which tab is it in?".

### How it works

Waver syncs a shared clock, not the audio stream. The track plays locally on each participant's machine, and the board state keeps the positions in sync — so it stays light even with many participants, and a slow connection on one side does not freeze anyone else.

### Features

- **Shared playlist** — add tracks by public link (https://…/track.mp3), optional labels, drag & drop reorder
- **One DJ** — play/pause, track switching, seek, and volume sync to every open window in under a second
- **Live canvas tile** — the current track, the DJ's name, an animated waveform, and an "Open player" button, right on the board
- **Collapsible** — the window folds into a thin clickable strip on the canvas; it remembers where you put it
- **Activity log** — who added, removed, reordered, played, or paused, with timestamps (up to 1000 entries)
- **Multiple windows** — each participant can open their own window whenever they want

### Good for

Design sprints, workshops, game jams, remote standups, study rooms, office parties — anywhere a shared soundtrack keeps the room on the same wave.

### Requirements

Public direct links to audio files (mp3, ogg, wav, m4a, …). Services that require a session or a token (Spotify, YouTube, etc.) do not work — direct files only.

### Privacy

The widget uses your Figma name only to attribute actions in the shared log. All data lives in the board's widget state; nothing is sent to the developer or any third party. (Privacy policy URL — fill in the hosted link.)

## Icon

`assets/icon-512.png` (512×512) — upload to the form.

## Screenshots (3–5, PNG, ~1440–1600 px wide, same zoom, EN UI)

1. **Hero (main)** — the window at M or L size, 4–5 tracks, one playing mid-track (waveform filled + playhead), volume set, log collapsed. Clean board background.
2. **Canvas tile** — shoot this one in **Figma Design**: the canvas with the widget tile only: playlist name, "DJ …", track name, waveform, "Open player" button. No window open. (The set then shows both editors: hero in FigJam, tile in Figma Design.)
3. **Collapsed strip** — the thin clickable strip on the canvas (compact mode), optionally with the tile next to it.
4. **Add track** — the mini form open: URL field with a real-looking link + label field, Cancel/OK.
5. **Activity log** — the log panel open (eye icon), 6–8 varied entries: added / removed / reordered / play / pause / volume / seek, readable timestamps.

Rules: real UI only (no mocks), no personal files or other widgets in the background, consistent light background and zoom across all shots.

## Demo video (20–30 s, 1080p+, sound ON — the sound is the point)

Two-participant setup: two Figma windows side by side (or two people), 100% zoom.

| t (s) | Scene |
|-------|-------|
| 0–3 | FigJam board, widget tile with "Open player". Click → the window opens |
| 3–8 | DJ double-clicks a track → ▶, waveform animates; canvas tile shows the track + "DJ Name" |
| 8–14 | Second window (participant) — the same track at the same second; DJ seeks → both jump together |
| 14–19 | Add a track: "+" → URL + label → OK; drag the track up (reorder) |
| 19–24 | "Collapse" → thin strip on the canvas; click the strip → the window returns to its place |
| 24–30 | The log (eye icon) with entries; end frame: tile + "Waver — keep everyone on the same wave" |

## Publish checklist

- [ ] Final QA on a clean board (gate below) + fresh `npm run build`
- [ ] 3–5 screenshots (list above)
- [ ] Demo video 20–30 s
- [ ] Privacy policy hosted publicly → URL (see `docs/privacy-policy.html`)
- [ ] Figma Desktop: widget "…" → Publish to community (name/description from this file, privacy URL, icon, screenshots, video)
- [ ] Review: ~1–5 business days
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
9. Canvas tile: name, DJ, track, waveform animates while playing / static when paused, "Open player"
10. EN-only everywhere; property menu = size dropdown only
11. Figma Design pass (the manifest declares both editors): fresh design file — open the window, play a track, check the canvas tile, collapse/expand, position memory
