// Waver — a shared music player for FigJam boards (the full product name
// for the community listing is "Wave Controller").
//
// The code side holds the shared state (useSyncedState) and is the single
// writer of the state and the log; the window (ui.html) plays the audio
// (seek, the add-track form, log rendering, progress ticks).
//
// Platform specifics:
//  - no timers and no local state on the code side: the window is the
//    animation clock ('widget-anim' fade, 'wave-anim' waveform frames);
//  - a canvas click = a new code run: per-client window state (winState,
//    key = user name) is synced and self-heals in the effect; a
//    deliberate X close ('win-x' on pagehide) is not restored;
//  - a property-menu handler that returns synchronously TERMINATES the
//    code run — onChange must return a promise (never resolving);
//  - the canvas waveform is ONE widget.SVG node: the src string is
//    rebuilt on every render (how the playhead and the fade update);
//  - figma.currentUser — outside rendering only;
//  - window positions are remembered in screen (window space)
//    coordinates — stable under any board zoom/pan.
//
// Localization: the interface language is a shared synced state (EN is
// the only language now; the mechanism is kept for adding more); the
// dictionaries live in widget-src/locales/ (the code side bundles them,
// the window side gets them injected into ui.html at build time,
// window.__LOCALES__); log entries keep the language active at the
// moment of the action.
//
// Waveform indicator: a seeded per-URL wave with a smooth "breathing"
// swell while playing, driven by the 2 fps 'wave-anim' frames; on pause
// the frames stop and the wave freezes (no board writes).

import en from './locales/en.json';

const { widget } = figma;
const { useSyncedState, AutoLayout, useEffect, waitForTask, usePropertyMenu } = widget;

interface Track {
  id: string;
  name: string;
  url: string;
  author: string;
  addedAt: number; // Date.now() — shown in the window next to the name
}

// Atomic transport: the fields are updated together
interface Transport {
  isPlaying: boolean;
  startedAt: number;
  offset: number;
}

// Playhead position for the canvas waveform: the window sends it 1×/sec
// while playing (no timers on the code side; only the audio knows the duration)
interface Progress {
  time: number;
  duration: number;
}

// Shared action log: manual actions that affect all users only.
// kind — the line color in the window (ok/bad/neutral/warn)
interface LogEntry {
  ts: number;
  user: string;
  action: string;
  detail?: string;
  kind: 'ok' | 'bad' | 'neutral' | 'warn';
}

type Lang = 'en';

// Dictionaries (widget-src/locales/*.json — the single source of truth;
// the window side gets them injected into ui.html at build time)
const LOCALES: Record<Lang, Record<string, string>> = {
  en: en as Record<string, string>,
};

function translate(lang: Lang, key: string, vars?: Record<string, string | number>): string {
  // a synced board saved under the two-language version may still carry
  // a lang code this build does not ship (e.g. 'ru') — fall back to en
  const dict = (LOCALES as Record<string, Record<string, string>>)[lang];
  let s = (dict || LOCALES.en)[key];
  if (s === undefined) s = key;
  if (vars) {
    for (const name of Object.keys(vars)) {
      s = s.replace('{' + name + '}', String(vars[name]));
    }
  }
  return s;
}

const MAX_LOG_ENTRIES = 1000;

function fmtSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60);
}

// Linear color interpolation for the play/pause background fade
// (both endpoints must be #RRGGBB)
function lerpColor(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (sh: number) => {
    const va = (pa >> sh) & 255;
    const vb = (pb >> sh) & 255;
    return Math.round(va + (vb - va) * t);
  };
  return '#' + ((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0');
}

// FNV-1a string hash → a 32-bit seed
function hashStr(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

// mulberry32 — a tiny deterministic PRNG
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Static per-track waveform: n normalized heights (0.1..1) derived from
// the URL — 5 sines (up to ~18 cycles: more would alias across bar
// counts), a slow "phrase" envelope, and per-bar grain keyed by
// quantized x (size-stable). A pure function of (url, i, n) — identical
// on every client and code run. Decorative by design; the honest part
// is the playhead
function waveformBars(url: string, n: number): number[] {
  const seed = hashStr(url);
  const r = mulberry32(seed);
  const p1 = r() * Math.PI * 2, p2 = r() * Math.PI * 2, p3 = r() * Math.PI * 2, p4 = r() * Math.PI * 2, p5 = r() * Math.PI * 2;
  const f1 = 2 + r() * 3, f2 = 5 + r() * 4, f3 = 9 + r() * 5, f4 = 13 + r() * 4, f5 = 16 + r() * 2;
  const pe = r() * Math.PI * 2, fe = 1 + r() * 2; // phrase envelope: 1–3 undulations
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const x = n > 1 ? i / (n - 1) : 0;
    const grain = mulberry32((seed ^ (Math.round(x * 128) + 1) * 0x9e3779b9) >>> 0)();
    const env = 0.75 + 0.25 * Math.sin(x * fe * Math.PI * 2 + pe);
    const v =
      (0.5 +
        0.24 * Math.sin(x * f1 * Math.PI * 2 + p1) +
        0.12 * Math.sin(x * f2 * Math.PI * 2 + p2) +
        0.08 * Math.sin(x * f3 * Math.PI * 2 + p3) +
        0.05 * Math.sin(x * f4 * Math.PI * 2 + p4) +
        0.03 * Math.sin(x * f5 * Math.PI * 2 + p5) +
        0.07 * (grain * 2 - 1)) *
      env;
    out.push(Math.max(0.1, Math.min(1, v)));
  }
  return out;
}

// The waveform "breathing": one smooth swell traveling along the bars,
// sampled at 2 fps by the window's 'wave-anim' frames (no timers on the
// code side). Period (2–4 s) and phase are per-track from the URL seed;
// off while paused. Depth 0.5–1.2 of the base shape (peaks clip at 1)
function beatModulate(seed: number, t: number, i: number): number {
  const period = 2 + (seed % 997) / 997 * 2; // 2–4 s per cycle
  const phase = (seed % 13) * 0.5;
  return 0.5 + 0.7 * (0.5 + 0.5 * Math.sin((Math.PI * 2 * t) / period - i * 0.18 + phase));
}

// The waveform as ONE SVG node (any bar count; the per-frame diff is a
// single src string); the playhead lives inside the same SVG.
// Coordinates are canvas px (the SVG is sized exactly w×h)
function waveSvg(
  values: number[],
  w: number,
  h: number,
  frac: number,
  showHead: boolean,
  played: string,
  unplayed: string,
  line: string
): string {
  const n = values.length;
  const gap = 1;
  const bw = Math.max(0.5, (w - (n - 1) * gap) / n);
  let out = '';
  for (let i = 0; i < n; i++) {
    const bh = Math.max(1.5, values[i] * h);
    out +=
      `<rect x="${(i * (bw + gap)).toFixed(1)}" y="${((h - bh) / 2).toFixed(1)}" ` +
      `width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" fill="${i < frac * n ? played : unplayed}"/>`;
  }
  if (showHead) {
    const x = Math.max(0, Math.min(w, frac * w)).toFixed(1);
    out += `<line x1="${x}" y1="0" x2="${x}" y2="${h}" stroke="${line}" stroke-width="1.5"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${out}</svg>`;
}

// Messages from the window (ui.html)
type UIMessage =
  | { type: 'ready' }
  | { type: 'track-added'; name: string; url: string }
  | { type: 'remove-track'; id: string }
  | { type: 'transport'; isPlaying: boolean }
  | ({ type: 'position' } | { type: 'seek' }) & { time: number }
  // 'seek-log'/'volume-log' — to the log only at the end of the gesture
  | { type: 'seek-log'; time: number }
  | { type: 'volume'; value: number }
  | { type: 'volume-log'; from: number; to: number }
  // Hidden clear (a ~5 s hold of the log button in the window): the log
  // is emptied completely, with no record of the clearing itself
  | { type: 'clear-log' }
  | { type: 'hide-ui' }
  | { type: 'expand-ui' }
  | { type: 'win-x' }
  // manual — a manual button click (logged); the auto-next on onended is
  // sent without the flag (not logged)
  | { type: 'next'; manual?: boolean }
  | { type: 'prev'; manual?: boolean }
  | { type: 'play-track'; index: number }
  | { type: 'reorder'; ids: string[]; moved?: string }
  // the window reports the moment the sound actually started — the code
  // side re-bases the clock to it (see the 'play-started' case)
  | { type: 'play-started' }
  | { type: 'playlist-name'; name: string }
  | { type: 'progress'; time: number; duration: number }
  // the canvas background fade: the window-driven theme progress
  // (0 = paused, 1 = playing; no timers on the code side)
  | { type: 'widget-anim'; value: number }
  // the waveform "breathing" clock: a 2 fps time frame (ms) while playing
  | { type: 'wave-anim'; t: number };

// A fresh widget — an empty playlist (the empty state is rendered in the window)
const DEFAULT_TRACKS: Track[] = [];
const DEFAULT_TRANSPORT: Transport = { isPlaying: false, startedAt: 0, offset: 0 };
const DEFAULT_PROGRESS: Progress = { time: 0, duration: 0 };

// Main window size: the list takes the remaining space
const UI_SIZE = { width: 450, height: 490 };
const CORNER_MARGIN = 12;
// "Hidden" window: a thin clickable strip (click — expand); the chip's
// title-bar is Figma UI and cannot be clicked
const HIDE_SIZE = { width: 120, height: 24 };
// Top-right anchor for the strip AND the full window (screen px — stable
// under any zoom/pan)
const DEFAULT_POS = { x: 300, y: 0 };

// Canvas size presets from the "Properties" menu; proportional scaling
// relative to S=240
const WIDGET_SIZES = { S: 240, M: 320, L: 400 };
const BASE_WIDTH = 240;
const ACCENT = '#8B5CF6';
const DARK_BG = '#1E1E24';
const BAR_TRACK = '#3A3A45'; // the "unplayed" part of the waveform

// The acting user (the "currentuser" permission); outside rendering only
// (the platform forbids figma.currentUser in the widget render function)
function uploaderName(lang: Lang): string {
  const u = figma.currentUser;
  return u && u.name ? u.name : translate(lang, 'common.anonymous');
}

// Is the UI alive (per docs getPosition throws when the UI is unavailable)
function uiIsOpen(): boolean {
  try {
    figma.ui.getPosition();
    return true;
  } catch {
    return false;
  }
}

// Current window position in screen (window space) coordinates
function currentPos(): { x: number; y: number } | null {
  try {
    const p = figma.ui.getPosition();
    return { x: p.windowSpace.x, y: p.windowSpace.y };
  } catch {
    return null;
  }
}

// Put the window's top-left corner at the screen coordinates w. Which
// coordinate system reposition() takes is not documented — determined
// empirically on the first call of a run and cached
let repositionSpace: 'canvas' | 'window' | null = null;
function repositionAt(w: { x: number; y: number }): void {
  try {
    if (repositionSpace === 'window') {
      figma.ui.reposition(w.x, w.y);
      return;
    }
    figma.ui.reposition(w.x, w.y);
    const pos = figma.ui.getPosition();
    if (Math.abs(pos.windowSpace.x - w.x) < 1 && Math.abs(pos.windowSpace.y - w.y) < 1) {
      repositionSpace = 'window';
      return;
    }
    repositionSpace = 'canvas';
    const z = figma.viewport.zoom;
    figma.ui.reposition(
      pos.canvasSpace.x + (w.x - pos.windowSpace.x) / z,
      pos.canvasSpace.y + (w.y - pos.windowSpace.y) / z
    );
  } catch {
    // no window — leave the position to the platform
  }
}

// Top-left corner of a window of the given size at the top-right anchor,
// screen px
function cornerScreenPos(size: { width: number; height: number }): { x: number; y: number } | null {
  try {
    const b = figma.viewport.bounds;
    const z = figma.viewport.zoom;
    const p = figma.ui.getPosition(); // anchor: window position in both systems
    const tr = {
      x: p.windowSpace.x + (b.x + b.width - p.canvasSpace.x) * z,
      y: p.windowSpace.y + (b.y - p.canvasSpace.y) * z,
    }; // top-right corner of the viewport, screen px
    return { x: tr.x - size.width - DEFAULT_POS.x, y: tr.y + CORNER_MARGIN + DEFAULT_POS.y };
  } catch {
    return null;
  }
}

// Client window state (synced, key = user name) — survives code
// restarts (canvas clicks)
interface WinEntry {
  mode: 'open' | 'parked';
  // window position while full-size
  openPos: { x: number; y: number };
  // deliberate X close ('win-x' on pagehide): no auto-restore after it
  closedAt?: number;
  // last strip position (screen coordinates); absent — the corner anchor
  stripPos?: { x: number; y: number };
}

function Widget() {
  const [tracks, setTracks] = useSyncedState<Track[]>('tracks', DEFAULT_TRACKS);
  const [current, setCurrent] = useSyncedState('current', 0);
  const [transport, setTransport] = useSyncedState<Transport>('transport', DEFAULT_TRANSPORT);
  const [volume, setVolume] = useSyncedState('volume', 50);
  const [winState, setWinState] = useSyncedState<Record<string, WinEntry>>('winstate', {});
  // universal default name (language-neutral)
  const [playlistName, setPlaylistName] = useSyncedState<string>('playlistName', 'Playlist');
  // widget size — shared (one node per board), survives restarts
  const [sizeKey, setSizeKey] = useSyncedState<string>('widgetsize', 'M');
  const [progress, setProgress] = useSyncedState<Progress>('progress', DEFAULT_PROGRESS);
  const [log, setLog] = useSyncedState<LogEntry[]>('log', []);
  // interface language — shared by the whole board; 'en' is the only
  // supported language now (the synced value is kept for the future)
  const [lang, setLang] = useSyncedState<Lang>('lang', 'en');
  const t = (key: string, vars?: Record<string, string | number>): string => translate(lang, key, vars);

  // Play-state theme progress for the background fade (0 = paused,
  // 1 = playing): the window animates it on transitions ('widget-anim');
  // synced (the only state channel) — the frames are transient and the
  // value always settles at the exact 0/1, so a fresh code run reads the
  // finished state (no snap)
  const [animP, setAnimP] = useSyncedState<number>('anim-p', transport.isPlaying ? 1 : 0);
  // Waveform "breathing" clock (ms): the window's 2 fps frames while
  // playing; frozen on pause
  const [waveT, setWaveT] = useSyncedState<number>('wave-t', 0);

  // "Properties" menu: canvas size (dropdown)
  usePropertyMenu(
    [
      {
        itemType: 'dropdown',
        tooltip: t('menu.size'),
        propertyName: 'widgetSize',
        options: [
          { option: 'S', label: t('menu.sizeS', { w: WIDGET_SIZES.S }) },
          { option: 'M', label: t('menu.sizeM', { w: WIDGET_SIZES.M }) },
          { option: 'L', label: t('menu.sizeL', { w: WIDGET_SIZES.L }) },
        ],
        selectedOption: sizeKey,
      },
    ],
    (event) => {
      if (event.propertyName === 'widgetSize' && event.propertyValue && WIDGET_SIZES[event.propertyValue as keyof typeof WIDGET_SIZES] !== undefined) {
        setSizeKey(event.propertyValue);
      }
      // Platform: a handler that returns synchronously TERMINATES the
      // code run (the window dies, the canvas freezes) — a
      // never-resolving promise keeps the long-running widget alive
      return new Promise<void>(() => {});
    }
  );

  function setMyWin(entry: WinEntry) {
    setWinState((prev: Record<string, WinEntry>) => ({ ...prev, [uploaderName(lang)]: entry }));
  }

  // "Hide" = shrink to a strip and park it (last strip position, otherwise
  // the top-right anchor); the window stays "open" — the audio keeps
  // playing
  function hideUI(): void {
    const entry = winState[uploaderName(lang)];
    setMyWin({
      mode: 'parked',
      openPos: currentPos() || { x: 0, y: 0 },
      stripPos: entry ? entry.stripPos : undefined,
    });
    try {
      figma.ui.resize(HIDE_SIZE.width, HIDE_SIZE.height);
    } catch {
      try {
        figma.ui.hide();
      } catch {
        // no window
      }
      return;
    }
    const pos = (entry && entry.stripPos) || cornerScreenPos(HIDE_SIZE);
    if (pos) repositionAt(pos);
  }

  // Show the window: open it if absent, expand it if a strip — the only
  // way from the canvas (plus a click on the strip). The closedAt mark is
  // reset: self-healing becomes active again
  function openUI(): void {
    const entry = winState[uploaderName(lang)];
    if (!uiIsOpen()) {
      // new window: was parked — go where it was; otherwise the TOP-RIGHT
      // ANCHOR (the same spot as strip parking)
      const pos = (entry && entry.mode === 'parked' ? entry.openPos : null) || cornerScreenPos(UI_SIZE);
      figma.showUI(__html__, UI_SIZE);
      setMyWin({
        mode: 'open',
        openPos: pos || currentPos() || { x: 0, y: 0 },
        stripPos: entry ? entry.stripPos : undefined,
      });
      if (pos) repositionAt(pos);
      return;
    }
    // the window exists: if it is a strip — FIRST remember where it is
    // (the user may have dragged it), then expand
    const wasParked = !!(entry && entry.mode === 'parked');
    const stripNow = wasParked ? currentPos() : null;
    try {
      figma.ui.show();
    } catch {
      // already shown
    }
    if (wasParked) {
      try {
        figma.ui.resize(UI_SIZE.width, UI_SIZE.height);
      } catch {
        // the size is already fine
      }
      repositionAt(entry.openPos);
    }
    setMyWin({
      mode: 'open',
      openPos: entry ? entry.openPos : currentPos() || { x: 0, y: 0 },
      stripPos: stripNow || (entry ? entry.stripPos : undefined),
    });
  }

  useEffect(() => {
    figma.ui.onmessage = (msg: UIMessage) => {
      switch (msg.type) {
        case 'ready':
          // the window has loaded (possibly later than this effect)
          postState();
          break;
        case 'hide-ui':
          hideUI();
          break;
        case 'expand-ui':
          openUI();
          break;
        case 'win-x':
          // deliberate X: mark it so self-healing does not restore the
          // window (on a platform death the window is already self-healed
          // by the time the message arrives → no mark needed)
          if (!uiIsOpen()) {
            setWinState((prev: Record<string, WinEntry>) => {
              const e = prev[uploaderName(lang)];
              return e ? { ...prev, [uploaderName(lang)]: { ...e, closedAt: Date.now() } } : prev;
            });
          }
          break;
        case 'track-added': {
          // the window validates http(s), but the code side is the single
          // writer: re-check the protocol and cap the lengths
          const url = String(msg.url);
          if (!url || url.length > 4096 || !/^https?:\/\//i.test(url)) break;
          const author = uploaderName(lang);
          const name = String(msg.name).trim().slice(0, 200) || `DJ ${author} - #${tracks.length + 1}`;
          setTracks((prev: Track[]) => [
            ...prev,
            { id: 'u' + Date.now() + '-' + Math.floor(Math.random() * 10000), name, url, author, addedAt: Date.now() },
          ]);
          addLog({ user: author, action: t('log.addedTrack'), detail: `«${name}»`, kind: 'ok' });
          break;
        }
        case 'remove-track': {
          const id = String(msg.id);
          const i = tracks.findIndex((t) => t.id === id);
          if (i === -1) break;
          setTracks((prev: Track[]) => prev.filter((t) => t.id !== id));
          addLog({ user: uploaderName(lang), action: t('log.removedTrack'), detail: `«${tracks[i] ? tracks[i].name : id}»`, kind: 'bad' });
          if (i === current) {
            const restCount = tracks.length - 1;
            if (restCount === 0) {
              setCurrent(0);
              setTransport({ isPlaying: false, startedAt: 0, offset: 0 });
            } else {
              // the next one in order takes the removed slot; the index
              // may not change — the window detects the change by track id
              setCurrent(Math.min(i, restCount - 1));
              setTransport({ isPlaying: true, startedAt: Date.now(), offset: 0 });
            }
            // a new (or no) current track must not inherit the old fill /
            // live position
            setProgress({ time: 0, duration: 0 });
          }
          break;
        }
        case 'reorder': {
          // ids only: unknown ids are ignored, tracks not in the list are
          // appended; current follows its track by id (no interruption)
          const ids = (Array.isArray(msg.ids) ? msg.ids : []).map((s) => String(s));
          if (!ids.length) break;
          const curId = tracks[current] ? tracks[current].id : null;
          setTracks((prev: Track[]) => {
            const byId = new Map<string, Track>(prev.map((t) => [t.id, t]));
            const next = ids.map((id) => byId.get(id)).filter((t): t is Track => t !== undefined);
            const missing = prev.filter((t) => ids.indexOf(t.id) === -1);
            return next.concat(missing);
          });
          if (curId) {
            const ni = ids.indexOf(curId);
            if (ni !== -1) setCurrent(ni);
          }
          // The window reports which track was dragged: from the resulting
          // order alone it is ambiguous (the shifted rows change position too)
          const movedId = typeof msg.moved === 'string' ? msg.moved : null;
          const o = movedId ? tracks.findIndex((t) => t.id === movedId) : -1;
          const n = movedId ? ids.indexOf(movedId) : -1;
          if (o !== -1 && n !== -1 && o !== n) {
            addLog({ user: uploaderName(lang), action: t('log.reordered'), detail: `«${tracks[o].name}» ${o + 1} → ${n + 1}`, kind: 'warn' });
          }
          break;
        }
        case 'transport': {
          // the transition only (functional update — no stale closure);
          // on PLAY the offset is re-based from the live progress: it is
          // written only on pause/seek, so a stale value (a lost
          // 'position' after an autoplay-blocked play) would otherwise be
          // re-applied as a backward seek on the next resume
          const toPlay = msg.isPlaying;
          setTransport((prev: Transport) =>
            toPlay === prev.isPlaying
              ? prev
              : { isPlaying: toPlay, startedAt: toPlay ? Date.now() : prev.startedAt, offset: toPlay ? Math.max(prev.offset, progress.time) : prev.offset }
          );
          if (toPlay !== transport.isPlaying) {
            addLog({
              user: uploaderName(lang),
              action: toPlay ? t('log.play') : t('log.pause'),
              detail: toPlay && tracks[current] ? `«${tracks[current].name}»` : undefined,
              kind: toPlay ? 'ok' : 'bad',
            });
          }
          break;
        }
        case 'position':
          setTransport((prev: Transport) => ({ ...prev, offset: Math.max(0, Number(msg.time) || 0) }));
          break;
        case 'seek':
          setTransport((prev: Transport) => ({ ...prev, offset: Math.max(0, Number(msg.time) || 0), startedAt: Date.now() }));
          break;
        case 'play-started':
          // the audio actually started: re-base the shared clock to "now"
          // so the position matches the real sound — a slow initial buffer
          // must not shift the shared timeline (the intro would be skipped)
          setTransport((prev: Transport) =>
            prev.isPlaying ? { ...prev, startedAt: Date.now() } : prev
          );
          break;
        case 'seek-log': {
          const sec = Math.max(0, Number(msg.time) || 0);
          if (tracks[current]) {
            addLog({ user: uploaderName(lang), action: t('log.seek'), detail: `«${tracks[current].name}» → ${fmtSec(sec)}`, kind: 'warn' });
          }
          break;
        }
        case 'progress': {
          // write to synced only on a whole-second / duration change —
          // otherwise every tick would shake the render of all clients
          const time = Math.max(0, Number(msg.time) || 0);
          const duration = Math.max(0, Number(msg.duration) || 0);
          setProgress((prev: Progress) =>
            Math.floor(prev.time) === Math.floor(time) && Math.abs(prev.duration - duration) < 0.5 ? prev : { time, duration }
          );
          break;
        }
        case 'widget-anim': {
          const v = Math.max(0, Math.min(1, Number(msg.value) || 0));
          // the fade is monotonic toward the current state: a value going
          // the wrong way is stale (a superseded fade or a rapid toggle)
          // — ignore it
          setAnimP((prev: number) => (transport.isPlaying ? Math.max(prev, v) : Math.min(prev, v)));
          break;
        }
        case 'wave-anim': {
          // the breathing clock (ms, bounded to the day by the window);
          // a single driver window posts in order — no guard needed
          const ms = Number(msg.t) || 0;
          if (isFinite(ms)) setWaveT(ms);
          break;
        }
        case 'volume':
          setVolume(Math.max(0, Math.min(100, Number(msg.value) || 0)));
          break;
        case 'volume-log': {
          const from = Math.max(0, Math.min(100, Math.round(Number(msg.from) || 0)));
          const to = Math.max(0, Math.min(100, Math.round(Number(msg.to) || 0)));
          if (from !== to) addLog({ user: uploaderName(lang), action: t('log.volume'), detail: `${from}% → ${to}%`, kind: 'neutral' });
          break;
        }
        case 'clear-log':
          // the only operation that empties the log; it leaves no trace
          setLog([]);
          break;
        case 'playlist-name': {
          const v = String(msg.name).trim().slice(0, 60);
          if (v && v !== playlistName) {
            setPlaylistName(v);
            addLog({ user: uploaderName(lang), action: t('log.playlistName'), detail: `«${playlistName}» → «${v}»`, kind: 'neutral' });
          }
          break;
        }
        case 'next':
        case 'prev':
        case 'play-track': {
          const n = Math.max(tracks.length, 1);
          setCurrent((prev: number) =>
            msg.type === 'play-track' ? ((Number(msg.index) || 0) % n + n) % n : msg.type === 'next' ? (prev + 1) % n : (prev - 1 + n) % n
          );
          setTransport({ isPlaying: true, startedAt: Date.now(), offset: 0 });
          // a new track must not inherit the old one's fill / live position
          setProgress({ time: 0, duration: 0 });
          // to the log only when manual (the auto-next on onended is not
          // logged)
          if (tracks.length) {
            const ni = msg.type === 'play-track' ? ((Number(msg.index) || 0) % n + n) % n : msg.type === 'next' ? (current + 1) % n : (current - 1 + n) % n;
            const nm = tracks[ni] ? tracks[ni].name : '?';
            if (msg.type === 'play-track') addLog({ user: uploaderName(lang), action: t('log.startedTrack'), detail: `«${nm}»`, kind: 'warn' });
            else if (msg.manual) addLog({ user: uploaderName(lang), action: msg.type === 'next' ? t('log.nextTrack') : t('log.prevTrack'), detail: `«${nm}»`, kind: 'warn' });
          }
          break;
        }
      }
    };

    // SELF-HEALING: this client had a window (a winState entry) and it is
    // gone now — restore it (a deliberate X close is marked by closedAt)
    const myWin = winState[uploaderName(lang)];
    if (myWin && !myWin.closedAt && !uiIsOpen()) {
      try {
        if (myWin.mode === 'parked') {
          figma.showUI(__html__, HIDE_SIZE);
          const p = myWin.stripPos || cornerScreenPos(HIDE_SIZE);
          if (p) repositionAt(p);
        } else {
          figma.showUI(__html__, UI_SIZE);
          repositionAt(myWin.openPos);
        }
      } catch {
        // the window was not created — try on the next state change
      }
    }
    // boards saved under the two-language version may carry a lang code
    // this build does not ship — one-shot normalization to the only
    // supported language (not a manual action — no log entry)
    if (lang !== 'en') setLang('en');
    postState();
    waitForTask(new Promise<void>(() => {}));
  });

  function postState() {
    try {
      figma.ui.postMessage({ type: 'state', tracks, current, transport, volume, playlistName, log, lang });
    } catch {
      // the window is not open yet / still loading
    }
  }

  function addLog(entry: Omit<LogEntry, 'ts'>): void {
    setLog((prev: LogEntry[]) => {
      const next = prev.length >= MAX_LOG_ENTRIES ? prev.slice(prev.length - MAX_LOG_ENTRIES + 1) : prev.slice();
      next.push({ ts: Date.now(), ...entry });
      return next;
    });
  }

  const track = tracks[current] || tracks[0];
  // widget width = the preset (the track row is the widest hug child)
  const nameW = WIDGET_SIZES[sizeKey as keyof typeof WIDGET_SIZES] || WIDGET_SIZES.M;
  const k = nameW / BASE_WIDTH;
  const px = (v: number) => Math.round(v * k);
  // the seeded wave, breathed by the 2 fps 'wave-anim' frames while
  // playing; duration=0 → playhead hidden
  const frac = progress.duration > 0 ? Math.max(0, Math.min(1, progress.time / progress.duration)) : 0;
  const WAVE_BARS = 64;
  const waveH = px(28);
  let bars: number[] | null = null;
  if (track) {
    bars = waveformBars(track.url, WAVE_BARS);
    if (transport.isPlaying) {
      const seed = hashStr(track.url);
      const t = waveT / 1000;
      bars = bars.map((v, i) => Math.min(1, v * beatModulate(seed, t, i)));
    }
  }

  // Play-state theme progress (0 = paused, 1 = playing): every
  // theme-dependent color lerps with it, so the fade never breaks the
  // contrast mid-transition
  const p = animP;

  return (
    // Title: the full text at a fixed width (wrapping) — the widget does
    // not grow for long titles. Background fades with the play state
    // (accent — playing, dark — paused)
    <AutoLayout
      fill={lerpColor(DARK_BG, ACCENT, p)}
      padding={px(20)}
      spacing={px(12)}
      stroke={ACCENT}
      strokeWidth={2}
      direction="vertical"
    >
      {/* Playlist name — read-only on the canvas (widget.Input hangs the
          widget in this Figma build); edited in the window */}
      <widget.Text fontSize={px(16)} fill="#EEF">
        {playlistName}
      </widget.Text>
      <widget.Text fontSize={px(14)} fill={lerpColor(ACCENT, '#222233', p)}>
        {track && track.author ? `DJ ${track.author}` : t('canvas.unknownDj')}
      </widget.Text>
      <widget.Text fontSize={px(20)} fill="#FFFFFF" width={nameW}>
        {track ? track.name : t('canvas.noTracks')}
      </widget.Text>
      {/* Position: the seeded per-track waveform (stable everywhere,
          unique per track) + the playhead in ONE SVG node; played bars
          are lighter */}
      {bars && (
        <widget.SVG
          src={waveSvg(
            bars,
            nameW,
            waveH,
            frac,
            progress.duration > 0,
            lerpColor(ACCENT, '#FFFFFF', p),
            BAR_TRACK,
            lerpColor('#FFFFFF', DARK_BG, p)
          )}
          width={nameW}
          height={waveH}
        />
      )}
      <AutoLayout
        fill={lerpColor(ACCENT, '#FFFFFF', p)}
        cornerRadius={px(10)}
        padding={px(10)}
        width="fill-parent"
        horizontalAlignItems="center"
        verticalAlignItems="center"
        onClick={openUI}
      >
        <widget.Text fontSize={px(16)} fill={lerpColor('#FFFFFF', DARK_BG, p)}>
          {t('canvas.openPlayer')}
        </widget.Text>
      </AutoLayout>
    </AutoLayout>
  );
}

widget.register(Widget);
