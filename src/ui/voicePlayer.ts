// Read Aloud's player: one reading, part by part, in voices from this computer and from an online service, in order.
import { api } from './api';
import { isOnline, joinOnline, type ReadPart } from '../core/readaloud';
export { isOnline, joinOnline, type ReadPart };

// One reading, part by part, in voices from this computer and voices from an online service, in order.
// Computer voices speak through the browser's speech; online voices come back as audio from the writer's own account.

export interface PlayHooks {
  rate: number;
  /** A word is being spoken (computer voices report each word). */
  onWord?: (at: number, len: number) => void;
  /** A part has begun (online voices report only the part). */
  onPart?: (at: number, len: number, online: boolean) => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}
export class VoicePlayer {
  private run = 0; // each reading has its own number, so a stopped one never carries on
  private paused = false;
  private audio: HTMLAudioElement | null = null;
  private halted = new WeakSet<object>();
  private fetched = new Map<number, Promise<string>>();
  constructor(private synth: SpeechSynthesis | undefined, private systemVoice: (name: string) => SpeechSynthesisVoice | undefined) {}

  private fetchAudio(p: ReadPart): Promise<string> {
    return api.post('/api/voices/speak', { voice: p.voice, text: p.text }).then((r: { audio: string; type: string }) => `data:${r.type};base64,${r.audio}`);
  }

  async play(parts: ReadPart[], hooks: PlayHooks) {
    this.stop(); this.paused = false;
    const me = ++this.run; const gone = () => me !== this.run;
    const list = joinOnline(parts);
    // The next online part is fetched while the current one plays, so there is no gap.
    const prefetch = (i: number) => { const p = list[i]; if (p && isOnline(p.voice) && !this.fetched.has(i)) { const f = this.fetchAudio(p); f.catch(() => {}); this.fetched.set(i, f); } };
    try {
      for (let i = 0; i < list.length && !gone(); i++) {
        const p = list[i]!;
        prefetch(i); prefetch(i + 1);
        if (isOnline(p.voice)) {
          const src = await this.fetched.get(i)!;
          if (gone()) break;
          hooks.onPart?.(p.start, p.text.length, true);
          await this.playAudio(src, hooks.rate);
        } else {
          // A run of computer voices goes to the speech queue together, as it always has, and the reading
          // waits only for the last of them; an online part after it starts when that one ends.
          const run = [p];
          while (list[i + 1] && !isOnline(list[i + 1]!.voice)) run.push(list[++i]!);
          prefetch(i + 1);
          hooks.onPart?.(p.start, p.text.length, false);
          await this.say(run, hooks);
        }
      }
    } catch (e) {
      if (!gone()) hooks.onError?.((e as Error).message || 'The voice could not read this.');
    } finally {
      this.fetched.clear();
      if (!gone()) hooks.onEnd?.();
    }
  }

  private say(run: ReadPart[], hooks: PlayHooks) {
    return new Promise<void>((resolve) => {
      if (!this.synth) return resolve();
      run.forEach((p, k) => {
        const u = new SpeechSynthesisUtterance(p.text);
        const v = this.systemVoice(p.voice); if (v) u.voice = v;
        u.rate = hooks.rate;
        u.onboundary = (e) => {
          if (e.name !== 'word') return;
          const a = p.start + e.charIndex;
          hooks.onWord?.(a, e.charLength || (/^[\p{L}\p{N}'’]+/u.exec(p.text.slice(e.charIndex))?.[0].length ?? 1));
        };
        if (k === run.length - 1) { u.onend = () => resolve(); u.onerror = () => resolve(); }
        this.synth!.speak(u);
      });
    });
  }

  private playAudio(src: string, rate: number) {
    return new Promise<void>((resolve, reject) => {
      const a = new Audio(src);
      a.playbackRate = rate;
      this.audio = a;
      a.onended = () => { this.audio = null; resolve(); };
      a.onerror = () => { this.audio = null; reject(new Error('The audio from the voice service could not be played.')); };
      (a as HTMLAudioElement & { onstopped?: () => void }).onstopped = () => resolve();
      a.play().catch((e) => { this.audio = null; if (this.halted.has(a)) resolve(); else reject(e); });
    });
  }

  /** Say one short line, so she can hear a voice before she chooses it. */
  async sample(voice: string, line: string, rate: number, onError?: (m: string) => void) {
    await this.play([{ text: line, start: 0, voice }], { rate, onError });
  }

  pause() { this.paused = true; this.synth?.pause(); this.audio?.pause(); }
  resume() { this.paused = false; this.synth?.resume(); void this.audio?.play(); }
  stop() {
    this.run++;
    this.synth?.cancel();
    const a = this.audio as (HTMLAudioElement & { onstopped?: () => void }) | null;
    if (a) { this.halted.add(a); a.pause(); a.onstopped?.(); this.audio = null; }
  }
  get isPaused() { return this.paused; }
}
