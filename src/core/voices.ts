// Online voices for Read Aloud: Microsoft Azure and ElevenLabs, each with the writer's own key, so the cost is
// hers and goes to her own account. Her words are sent to the service she chose only when she presses Read, and
// only the passage being read. Keys are kept by the desktop shell in the computer's secure storage.

import { ValidationError } from './store.js';

export interface VoiceKeys { azure?: { key: string; region: string } | null; elevenlabs?: string | null }
export interface OnlineVoice { id: string; provider: 'azure' | 'elevenlabs'; name: string; accent: string; gender: string; about: string }
type Fetch = typeof fetch;

const REGION = /^[a-z0-9]{2,40}$/;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const accentOf = (locale: string) => { try { return new Intl.DisplayNames(['en'], { type: 'language', languageDisplay: 'standard' }).of(locale) ?? locale; } catch { return locale; } };

export class OnlineVoices {
  private keys: VoiceKeys;
  private listCache = new Map<string, { at: number; voices: OnlineVoice[] }>();
  private audio = new Map<string, Buffer>(); // the same passage in the same voice is never paid for twice in a session
  constructor(keys: VoiceKeys | null | undefined, private onChange?: (k: VoiceKeys) => boolean, private http: Fetch = fetch) { this.keys = keys ?? {}; }

  status() {
    return { azure: this.keys.azure ? { connected: true, region: this.keys.azure.region } : { connected: false, region: null }, elevenlabs: { connected: !!this.keys.elevenlabs } };
  }

  /** Connect or disconnect a service. A key is tried before it is kept, so a wrong one says so at once. */
  async setKeys(next: VoiceKeys) {
    const merged: VoiceKeys = { ...this.keys };
    if (next.azure !== undefined) {
      if (next.azure && !REGION.test(next.azure.region.trim().toLowerCase())) throw new ValidationError('The region is one word from your Azure Speech resource, such as eastus or westeurope.');
      merged.azure = next.azure ? { key: next.azure.key.trim(), region: next.azure.region.trim().toLowerCase() } : null;
    }
    if (next.elevenlabs !== undefined) merged.elevenlabs = next.elevenlabs ? next.elevenlabs.trim() : null;
    const before = this.keys; this.keys = merged; this.listCache.clear();
    try {
      if (next.azure) await this.list('azure');
      if (next.elevenlabs) await this.list('elevenlabs');
    } catch (e) { this.keys = before; throw e; }
    const kept = this.onChange ? this.onChange(merged) : true;
    return { ...this.status(), kept };
  }

  async list(provider: 'azure' | 'elevenlabs'): Promise<OnlineVoice[]> {
    const hit = this.listCache.get(provider); if (hit && Date.now() - hit.at < 6 * 3600_000) return hit.voices;
    let voices: OnlineVoice[] = [];
    if (provider === 'azure') {
      const a = this.keys.azure; if (!a) return [];
      const r = await this.http(`https://${a.region}.tts.speech.microsoft.com/cognitiveservices/voices/list`, { headers: { 'Ocp-Apim-Subscription-Key': a.key } });
      if (!r.ok) throw new ValidationError(r.status === 401 || r.status === 403 ? 'Microsoft Azure did not accept that key for that region.' : `Microsoft Azure could not be reached (${r.status}).`);
      const rows = (await r.json()) as { ShortName: string; DisplayName: string; Locale: string; Gender: string; VoiceType?: string; StyleList?: string[] }[];
      voices = rows.filter((v) => v.VoiceType !== 'Standard').map((v) => ({ id: `azure:${v.ShortName}`, provider: 'azure', name: v.DisplayName, accent: accentOf(v.Locale), gender: v.Gender, about: v.StyleList?.length ? `Can also sound ${v.StyleList.slice(0, 3).join(', ')}` : '' }));
    } else {
      const k = this.keys.elevenlabs; if (!k) return [];
      const r = await this.http('https://api.elevenlabs.io/v1/voices', { headers: { 'xi-api-key': k } });
      if (!r.ok) throw new ValidationError(r.status === 401 ? 'ElevenLabs did not accept that key.' : `ElevenLabs could not be reached (${r.status}).`);
      const body = (await r.json()) as { voices: { voice_id: string; name: string; labels?: Record<string, string>; description?: string }[] };
      voices = body.voices.map((v) => {
        const l = v.labels ?? {};
        const accent = l.accent ? `English (${l.accent.replace(/\b\w/g, (c) => c.toUpperCase())})` : 'English';
        return { id: `elevenlabs:${v.voice_id}`, provider: 'elevenlabs', name: v.name, accent, gender: l.gender ?? '', about: [l.age, l.description ?? v.description, l.use_case].filter(Boolean).join(', ') };
      });
    }
    this.listCache.set(provider, { at: Date.now(), voices });
    return voices;
  }

  async all() {
    const out: OnlineVoice[] = []; const errors: string[] = [];
    for (const p of ['azure', 'elevenlabs'] as const) { try { out.push(...(await this.list(p))); } catch (e) { errors.push((e as Error).message); } }
    return { ...this.status(), voices: out, errors };
  }

  /** One passage read aloud in one online voice, as MP3. */
  async speak(voiceId: string, text: string): Promise<Buffer> {
    const t = text.trim().slice(0, 4000);
    if (!t) throw new ValidationError('Nothing to read.');
    const cacheKey = `${voiceId}|${t}`;
    const hit = this.audio.get(cacheKey); if (hit) return hit;
    let r: Response;
    if (voiceId.startsWith('azure:')) {
      const a = this.keys.azure; if (!a) throw new ValidationError('Microsoft Azure is not connected on this computer.');
      const name = voiceId.slice(6); const locale = name.split('-').slice(0, 2).join('-');
      r = await this.http(`https://${a.region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
        method: 'POST',
        headers: { 'Ocp-Apim-Subscription-Key': a.key, 'Content-Type': 'application/ssml+xml', 'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3', 'User-Agent': 'NovelStudio' },
        body: `<speak version="1.0" xml:lang="${esc(locale)}"><voice name="${esc(name)}">${esc(t)}</voice></speak>`,
      });
    } else if (voiceId.startsWith('elevenlabs:')) {
      const k = this.keys.elevenlabs; if (!k) throw new ValidationError('ElevenLabs is not connected on this computer.');
      r = await this.http(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId.slice(11))}?output_format=mp3_44100_128`, {
        method: 'POST', headers: { 'xi-api-key': k, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
        body: JSON.stringify({ text: t, model_id: 'eleven_multilingual_v2' }),
      });
    } else throw new ValidationError('That is not an online voice.');
    if (!r.ok) throw new ValidationError(r.status === 401 || r.status === 403 ? 'The service did not accept the key. Check it in Choose Voices.' : r.status === 429 ? 'The service says its limit is reached for now. Your plan or free amount may be used up.' : `The voice service could not read this (${r.status}).`);
    const buf = Buffer.from(await r.arrayBuffer());
    if (this.audio.size > 200) this.audio.delete(this.audio.keys().next().value!);
    this.audio.set(cacheKey, buf);
    return buf;
  }
}
