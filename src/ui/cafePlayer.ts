// The Café's music. One player for the whole window.
// Built in: soft piano over a warm pad, composed as it plays, in the key and pace of the mood, so it never repeats.
// My Music: the songs in the folder the writer chose for the mood, shuffled.
// Streaming: the playlist she linked for the mood, opened in her own music app when the mood changes.
// Moving to a scene with another mood fades one into the next; nothing ever starts or stops suddenly.
import { api } from './api';

export type Feel = 'mix' | 'moody' | 'light' | 'tense' | 'tender' | 'joyful' | 'mysterious' | 'wistful' | 'hopeful' | 'dreamy' | 'somber';
export interface CafeMood { name: string; feel: Feel; folder: string; playlist: string; genres?: string[] }
export interface CafeSettings { on: boolean; source: 'builtin' | 'mine' | 'streaming' | 'none'; volume: number; moods: CafeMood[]; genres: string[]; service: 'amazon' | 'spotify' | 'apple' | 'youtube'; words: boolean }
export interface CafeState { mood: string | null; playing: boolean; what: string }

const FADE = 4; // seconds

// ---- Built-in music: each feel is a key, a pace, a set of chords and a way of moving through them. ----
const N = (name: string) => { // 'D4' -> frequency
  const m = /^([A-G])(#|b)?(\d)$/.exec(name)!; const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1] as 'C']!;
  const semis = base + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) - 4) * 12 - 9;
  return 440 * Math.pow(2, semis / 12);
};
interface Piece { bpm: number; chords: string[][]; melody: string[]; play: number; bright: number; pulse?: boolean; arp?: boolean }
const PIECES: Record<Exclude<Feel, 'mix'>, Piece> = {
  moody: { bpm: 54, chords: [['D3', 'A3', 'C4', 'F4'], ['Bb2', 'F3', 'A3', 'D4'], ['F3', 'C4', 'E4', 'A4'], ['C3', 'G3', 'Bb3', 'E4']], melody: ['D5', 'F5', 'G5', 'A5', 'C6', 'A4', 'C5', 'E5'], play: 0.32, bright: 1700 },
  light: { bpm: 72, chords: [['C3', 'G3', 'B3', 'E4'], ['A2', 'E3', 'G3', 'C4'], ['F2', 'C3', 'E3', 'A3'], ['G2', 'D3', 'E3', 'B3']], melody: ['E5', 'G5', 'A5', 'C6', 'D6', 'G4', 'C5', 'D5'], play: 0.5, bright: 2600, arp: true },
  tense: { bpm: 62, chords: [['A2', 'E3', 'B3', 'C4'], ['A2', 'E3', 'Bb3', 'D4'], ['A2', 'D3', 'G3', 'C4'], ['A2', 'E3', 'F3', 'B3']], melody: ['A4', 'Bb4', 'E5', 'F5', 'C5', 'B4'], play: 0.18, bright: 1200, pulse: true },
  tender: { bpm: 58, chords: [['F2', 'C3', 'E3', 'A3'], ['D3', 'A3', 'C4', 'E4'], ['Bb2', 'F3', 'A3', 'D4'], ['C3', 'G3', 'A3', 'E4']], melody: ['A4', 'C5', 'D5', 'F5', 'G5', 'A5', 'C6'], play: 0.38, bright: 2000 },
  joyful: { bpm: 84, chords: [['G2', 'D3', 'A3', 'B3'], ['E3', 'B3', 'D4', 'G4'], ['C3', 'G3', 'D4', 'E4'], ['D3', 'A3', 'C4', 'F#4']], melody: ['G5', 'A5', 'B5', 'D6', 'E6', 'B4', 'D5'], play: 0.62, bright: 3200, arp: true },
  // Five more (2026-12-04), recorded for Yolanda to hear before they are offered.
  mysterious: { bpm: 56, chords: [['E2', 'B2', 'F#3', 'G3'], ['C3', 'G3', 'B3', 'F#4'], ['A2', 'E3', 'G3', 'B3'], ['B2', 'F#3', 'A3', 'E4']], melody: ['B4', 'C5', 'E5', 'F#5', 'G5', 'D#5'], play: 0.24, bright: 1500 },
  wistful: { bpm: 60, chords: [['A2', 'E3', 'G3', 'C4'], ['D3', 'A3', 'C4', 'E4'], ['F2', 'C3', 'E3', 'A3'], ['E2', 'B2', 'D3', 'G3']], melody: ['E5', 'G5', 'A5', 'B5', 'C6', 'D5', 'F#5'], play: 0.34, bright: 1900 },
  hopeful: { bpm: 70, chords: [['F2', 'C3', 'E3', 'A3'], ['E2', 'C3', 'G3', 'C4'], ['D3', 'A3', 'C4', 'F4'], ['Bb2', 'F3', 'A3', 'E4']], melody: ['C5', 'E5', 'F5', 'G5', 'A5', 'C6', 'D6'], play: 0.45, bright: 2500, arp: true },
  dreamy: { bpm: 50, chords: [['Eb3', 'Bb3', 'D4', 'F4'], ['Ab2', 'Eb3', 'G3', 'D4'], ['C3', 'G3', 'Bb3', 'D4'], ['Bb2', 'F3', 'Ab3', 'Eb4']], melody: ['G5', 'Bb5', 'C6', 'D6', 'F5', 'Eb5'], play: 0.27, bright: 2300, arp: true },
  somber: { bpm: 50, chords: [['C3', 'G3', 'Eb4'], ['Ab2', 'Eb3', 'C4'], ['F2', 'C3', 'Ab3'], ['G2', 'D3', 'B3', 'F4']], melody: ['C5', 'D5', 'Eb5', 'G5', 'Ab4', 'B4'], play: 0.2, bright: 1100 },
};
/** A Little of Everything drifts through the first five, a few bars of each. */
const MIX: Exclude<Feel, 'mix'>[] = ['tender', 'light', 'moody', 'joyful', 'tense'];
const piecesFor = (feel: Feel): Piece[] => (feel === 'mix' ? MIX.map((f) => PIECES[f]) : [PIECES[feel] ?? PIECES.moody]);

class Composer {
  private bus: GainNode;
  private timer: number | null = null;
  private beat = 0;
  private next = 0;
  private all: Piece[];
  private piece: Piece;
  constructor(private ctx: AudioContext, private out: AudioNode, private reverb: AudioNode, pieces: Piece[]) {
    this.all = pieces; this.piece = pieces[0]!;
    this.bus = ctx.createGain(); this.bus.gain.value = 0;
    this.bus.connect(out); this.bus.connect(reverb);
  }
  start() {
    const t = this.ctx.currentTime;
    this.bus.gain.setValueAtTime(0, t); this.bus.gain.linearRampToValueAtTime(1, t + FADE);
    this.next = t + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 200);
  }
  stop() {
    const t = this.ctx.currentTime;
    this.bus.gain.cancelScheduledValues(t); this.bus.gain.setValueAtTime(this.bus.gain.value, t); this.bus.gain.linearRampToValueAtTime(0, t + FADE);
    window.setTimeout(() => { if (this.timer) clearInterval(this.timer); this.timer = null; try { this.bus.disconnect(); } catch { /* gone */ } }, (FADE + 0.5) * 1000);
  }
  private schedule() {
    while (this.next < this.ctx.currentTime + 0.6) {
      // A mix moves to the next feel every sixteen bars.
      if (this.all.length > 1 && this.beat > 0 && this.beat % 128 === 0) this.piece = this.all[(this.beat / 128) % this.all.length]!;
      const chord = this.piece.chords[Math.floor(this.beat / 8) % this.piece.chords.length]!;
      const spb = 60 / this.piece.bpm;
      if (this.beat % 8 === 0) this.pad(chord, this.next, spb * 8);
      if (this.beat % 8 === 0) this.note(N(chord[0]!), this.next, 0.22, 4.5);
      if (this.piece.pulse && this.beat % 2 === 0) this.thump(this.next);
      if (this.piece.arp && this.beat % 2 === 1 && Math.random() < 0.7) this.note(N(chord[1 + (this.beat % 3)]!) * 2, this.next, 0.07, 2.2);
      if (Math.random() < this.piece.play) {
        const m = this.piece.melody; const f = N(m[Math.floor(Math.random() * m.length)]!);
        this.note(f, this.next + (Math.random() < 0.3 ? spb / 2 : 0), 0.11 + Math.random() * 0.05, 3.2);
      }
      this.beat++; this.next += 60 / this.piece.bpm;
    }
  }
  /** A soft piano note: a quick touch and a long fall. */
  private note(f: number, at: number, level: number, length: number) {
    const c = this.ctx, g = c.createGain(), lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = this.piece.bright; lp.Q.value = 0.3;
    const a = c.createOscillator(), b = c.createOscillator(), bg = c.createGain();
    a.type = 'sine'; a.frequency.value = f; b.type = 'triangle'; b.frequency.value = f * 2.001; bg.gain.value = 0.18;
    a.connect(g); b.connect(bg); bg.connect(g); g.connect(lp); lp.connect(this.bus);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(level, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0005, at + length);
    a.start(at); b.start(at); a.stop(at + length + 0.1); b.stop(at + length + 0.1);
  }
  /** A warm chord underneath, breathing in and out. */
  private pad(chord: string[], at: number, length: number) {
    const c = this.ctx, g = c.createGain(), lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 700; g.connect(lp); lp.connect(this.bus);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.045, at + length * 0.35); g.gain.linearRampToValueAtTime(0, at + length + 1.5);
    for (const n of chord) for (const d of [-4, 4]) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = N(n); o.detune.value = d; o.connect(g); o.start(at); o.stop(at + length + 1.6); }
  }
  /** A low, quiet heartbeat for tense scenes. */
  private thump(at: number) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(70, at); o.frequency.exponentialRampToValueAtTime(42, at + 0.25);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.12, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, at + 0.4);
    o.connect(g); g.connect(this.bus); o.start(at); o.stop(at + 0.5);
  }
}

// ---- The writer's own music: one song after another, faded in and out. ----
class Shelf {
  private el = new Audio();
  private list: number[] = [];
  private url: string | null = null;
  private gain: GainNode;
  private alive = true;
  constructor(private ctx: AudioContext, out: AudioNode, private mood: string, private tell: (what: string) => void) {
    const src = ctx.createMediaElementSource(this.el);
    this.gain = ctx.createGain(); this.gain.gain.value = 0;
    src.connect(this.gain); this.gain.connect(out);
    this.el.addEventListener('ended', () => void this.play());
  }
  async start() {
    const tracks: string[] = await api.get(`/api/cafe/tracks?mood=${encodeURIComponent(this.mood)}`).catch(() => []);
    if (!tracks.length) { this.tell(`No songs in the folder for ${this.mood} yet`); return; }
    this.list = tracks.map((_t, i) => i).sort(() => Math.random() - 0.5);
    this.names = tracks;
    const t = this.ctx.currentTime; this.gain.gain.setValueAtTime(0, t); this.gain.gain.linearRampToValueAtTime(1, t + FADE);
    await this.play();
  }
  private names: string[] = [];
  private at = 0;
  private async play() {
    if (!this.alive || !this.list.length) return;
    const n = this.list[this.at++ % this.list.length]!;
    try {
      const blob = await api.blob(`/api/cafe/track?mood=${encodeURIComponent(this.mood)}&n=${n}`);
      if (this.url) URL.revokeObjectURL(this.url);
      this.url = URL.createObjectURL(blob); this.el.src = this.url;
      await this.el.play();
      const name = (this.names[n] ?? '').split(/[\\/]/).pop()!.replace(/\.[^.]+$/, '');
      this.tell(`${this.mood}, from your music: ${name}`);
    } catch { if (this.alive) window.setTimeout(() => void this.play(), 1500); }
  }
  stop() {
    this.alive = false;
    const t = this.ctx.currentTime; this.gain.gain.setValueAtTime(this.gain.gain.value, t); this.gain.gain.linearRampToValueAtTime(0, t + FADE);
    window.setTimeout(() => { this.el.pause(); if (this.url) URL.revokeObjectURL(this.url); }, (FADE + 0.3) * 1000);
  }
}

class Player {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private reverb: ConvolverNode | null = null;
  private now: { stop: () => void } | null = null;
  private settings: CafeSettings | null = null;
  private state: CafeState = { mood: null, playing: false, what: '' };
  private quiet = false;
  private opened = '';
  private listeners = new Set<(s: CafeState) => void>();

  subscribe(f: (s: CafeState) => void) { this.listeners.add(f); f(this.state); return () => { this.listeners.delete(f); }; }
  private emit(patch: Partial<CafeState>) { this.state = { ...this.state, ...patch }; for (const f of this.listeners) f(this.state); }

  private audio() {
    if (!this.ctx) {
      const C = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new C();
      this.master = this.ctx.createGain(); this.master.gain.value = this.settings?.volume ?? 0.35;
      this.master.connect(this.ctx.destination);
      // A soft room: a decaying hush, so the notes have somewhere to go.
      this.reverb = this.ctx.createConvolver();
      const len = this.ctx.sampleRate * 3.2, ir = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
      this.reverb.buffer = ir;
      const wet = this.ctx.createGain(); wet.gain.value = 0.42; this.reverb.connect(wet); wet.connect(this.master);
      // A window may not start sound until the writer has clicked or typed once.
      const wake = () => { void this.ctx?.resume(); };
      window.addEventListener('pointerdown', wake, { once: true }); window.addEventListener('keydown', wake, { once: true });
    }
    void this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  configure(s: CafeSettings) {
    const was = this.settings;
    this.settings = s;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(s.volume, this.ctx.currentTime, 0.2);
    if (!s.on) { this.stop(); return; }
    if (was && (was.source !== s.source || JSON.stringify(was.moods) !== JSON.stringify(s.moods)) && this.state.mood) { const m = this.state.mood; this.emit({ mood: null }); this.setMood(m); }
  }

  setVolume(v: number) {
    if (this.settings) this.settings.volume = v;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.1);
  }

  /** Play the music for a mood. The same mood keeps playing; a new one fades in over the old. */
  setMood(name: string | null) {
    const s = this.settings;
    if (!s?.on || !name || this.quiet) { if (name !== this.state.mood) this.emit({ mood: name }); return; }
    if (name === this.state.mood && this.now) return;
    const mood = s.moods.find((m) => m.name === name) ?? s.moods[0]!;
    this.now?.stop(); this.now = null;
    if (s.source === 'none') { this.emit({ mood: mood.name, playing: false, what: '' }); return; }
    if (s.source === 'streaming') {
      if (mood.playlist && this.opened !== mood.name) { window.open(mood.playlist, '_blank', 'noopener'); this.opened = mood.name; }
      this.emit({ mood: mood.name, playing: !!mood.playlist, what: mood.playlist ? `${mood.name}, your playlist` : `Add a playlist for ${mood.name} in Settings` });
      return;
    }
    const ctx = this.audio();
    if (s.source === 'mine') {
      const shelf = new Shelf(ctx, this.master!, mood.name, (what) => this.emit({ what }));
      void shelf.start(); this.now = shelf;
      this.emit({ mood: mood.name, playing: true, what: `${mood.name}, from your music` });
      return;
    }
    const c = new Composer(ctx, this.master!, this.reverb!, piecesFor(mood.feel));
    c.start(); this.now = c;
    this.emit({ mood: mood.name, playing: true, what: `${mood.name}, built in` });
  }

  /** Quiet: the music fades out and stays out until she asks for it again. */
  hush() { this.quiet = true; this.now?.stop(); this.now = null; this.emit({ playing: false, what: '' }); }
  resume() { this.quiet = false; const m = this.state.mood; this.emit({ mood: null }); this.setMood(m); }
  get isQuiet() { return this.quiet; }

  /** Leaving the Writing Room: the music fades away, and comes back when she returns. */
  stop() { this.now?.stop(); this.now = null; this.opened = ''; this.emit({ mood: null, playing: false, what: '' }); }
}

export const cafe = new Player();

/** The mood a scene plays in: its own, or the last one set before it in the book. */
export function moodOf(outline: { chapters: { scenes: { id: string; cafe_mood?: string | null }[] }[] } | null, sceneId: string | null, moods: CafeMood[]): string | null {
  if (!outline || !sceneId || !moods.length) return moods[0]?.name ?? null;
  const all = outline.chapters.flatMap((c) => c.scenes);
  const i = all.findIndex((s) => s.id === sceneId);
  const names = new Map(moods.map((m) => [m.name.toLowerCase(), m.name]));
  for (let k = i; k >= 0; k--) { const m = all[k]?.cafe_mood; if (m && names.has(m.toLowerCase())) return names.get(m.toLowerCase())!; }
  return moods[0]!.name;
}
