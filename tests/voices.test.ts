import { describe, it, expect, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/server/app.js';
import { OnlineVoices, type VoiceKeys } from '../src/core/voices.js';
import { joinOnline } from '../src/core/readaloud.js';

// The network is never reached: a fake stands in for Microsoft Azure and ElevenLabs.
type Seen = { url: string; init?: RequestInit };
function fakeNet(seen: Seen[], opts: { azureKey?: string; elevenKey?: string; status?: number } = {}) {
  return (async (url: string | URL, init?: RequestInit) => {
    const u = String(url); seen.push({ url: u, init });
    const h = (init?.headers ?? {}) as Record<string, string>;
    const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } });
    if (opts.status) return new Response('', { status: opts.status });
    if (u.includes('tts.speech.microsoft.com/cognitiveservices/voices/list')) {
      if (h['Ocp-Apim-Subscription-Key'] !== (opts.azureKey ?? 'az-key-123456')) return new Response('', { status: 401 });
      return json([
        { ShortName: 'en-NG-EzinneNeural', DisplayName: 'Ezinne', Locale: 'en-NG', Gender: 'Female', VoiceType: 'Neural' },
        { ShortName: 'en-IE-ConnorNeural', DisplayName: 'Connor', Locale: 'en-IE', Gender: 'Male', VoiceType: 'Neural', StyleList: ['cheerful', 'sad'] },
        { ShortName: 'en-US-OldStandard', DisplayName: 'Old', Locale: 'en-US', Gender: 'Male', VoiceType: 'Standard' },
      ]);
    }
    if (u.includes('tts.speech.microsoft.com/cognitiveservices/v1')) return new Response(new Uint8Array([1, 2, 3]), { status: 200 });
    if (u === 'https://api.elevenlabs.io/v1/voices') {
      if (h['xi-api-key'] !== (opts.elevenKey ?? 'el-key-123456')) return new Response('', { status: 401 });
      return json({ voices: [{ voice_id: 'abc', name: 'Rachel', labels: { accent: 'american', gender: 'female', age: 'young' } }] });
    }
    if (u.startsWith('https://api.elevenlabs.io/v1/text-to-speech/')) return new Response(new Uint8Array([9, 9]), { status: 200 });
    return new Response('', { status: 404 });
  }) as typeof fetch;
}

describe('online voices', () => {
  it('lists Azure neural voices under their accent, and leaves out the old standard ones', async () => {
    const v = new OnlineVoices({ azure: { key: 'az-key-123456', region: 'eastus' } }, undefined, fakeNet([]));
    const list = await v.list('azure');
    expect(list.map((x) => x.id)).toEqual(['azure:en-NG-EzinneNeural', 'azure:en-IE-ConnorNeural']);
    expect(list[0]!.accent).toBe('English (Nigeria)');
    expect(list[1]!.about).toContain('cheerful');
  });
  it('lists ElevenLabs voices with their accent and description', async () => {
    const v = new OnlineVoices({ elevenlabs: 'el-key-123456' }, undefined, fakeNet([]));
    const [r] = await v.list('elevenlabs');
    expect(r).toMatchObject({ id: 'elevenlabs:abc', name: 'Rachel', accent: 'English (American)', gender: 'female' });
  });
  it('tries a key before keeping it, and keeps nothing when the key is wrong', async () => {
    let kept: VoiceKeys | null = null;
    const v = new OnlineVoices(null, (k) => { kept = k; return true; }, fakeNet([]));
    await expect(v.setKeys({ azure: { key: 'wrong-key-0000', region: 'eastus' } })).rejects.toThrow(/did not accept/);
    expect(kept).toBeNull();
    expect(v.status().azure.connected).toBe(false);
    const ok = await v.setKeys({ azure: { key: 'az-key-123456', region: ' EastUS ' } });
    expect(ok.azure).toEqual({ connected: true, region: 'eastus' });
    expect(kept).toEqual({ azure: { key: 'az-key-123456', region: 'eastus' } });
    await v.setKeys({ azure: null });
    expect(v.status().azure.connected).toBe(false);
  });
  it('refuses a region that is not one word', async () => {
    const v = new OnlineVoices(null, undefined, fakeNet([]));
    await expect(v.setKeys({ azure: { key: 'az-key-123456', region: 'east us/../x' } })).rejects.toThrow(/region/);
  });
  it('sends Azure only the passage, safely escaped, and never pays twice for the same passage', async () => {
    const seen: Seen[] = [];
    const v = new OnlineVoices({ azure: { key: 'az-key-123456', region: 'eastus' } }, undefined, fakeNet(seen));
    const a = await v.speak('azure:en-NG-EzinneNeural', 'Tom & "Jerry" <ran>.');
    expect([...a]).toEqual([1, 2, 3]);
    const call = seen.find((s) => s.url.endsWith('/cognitiveservices/v1'))!;
    expect(call.init!.body).toBe('<speak version="1.0" xml:lang="en-NG"><voice name="en-NG-EzinneNeural">Tom &amp; &quot;Jerry&quot; &lt;ran&gt;.</voice></speak>');
    await v.speak('azure:en-NG-EzinneNeural', 'Tom & "Jerry" <ran>.');
    expect(seen.filter((s) => s.url.endsWith('/cognitiveservices/v1'))).toHaveLength(1);
  });
  it('asks ElevenLabs with its own key and model', async () => {
    const seen: Seen[] = [];
    const v = new OnlineVoices({ elevenlabs: 'el-key-123456' }, undefined, fakeNet(seen));
    await v.speak('elevenlabs:abc', 'Hello.');
    const call = seen[0]!;
    expect(call.url).toBe('https://api.elevenlabs.io/v1/text-to-speech/abc?output_format=mp3_44100_128');
    expect(JSON.parse(String(call.init!.body))).toEqual({ text: 'Hello.', model_id: 'eleven_multilingual_v2' });
  });
  it('says plainly when the free amount or plan is used up', async () => {
    const v = new OnlineVoices({ elevenlabs: 'el-key-123456' }, undefined, fakeNet([], { status: 429 }));
    await expect(v.speak('elevenlabs:abc', 'Hello.')).rejects.toThrow(/limit is reached/);
  });
  it('will not read in a service that is not connected', async () => {
    const v = new OnlineVoices(null, undefined, fakeNet([]));
    await expect(v.speak('azure:en-NG-EzinneNeural', 'Hi.')).rejects.toThrow(/not connected/);
  });
});

describe('joining parts for online voices', () => {
  it('joins neighbouring parts in the same online voice, and never joins computer voices', () => {
    const out = joinOnline([
      { text: 'One.', start: 0, voice: 'azure:x' },
      { text: 'Two.', start: 5, voice: 'azure:x' },
      { text: '"Hi."', start: 10, voice: 'Zira' },
      { text: 'Three.', start: 16, voice: 'Zira' },
    ]);
    expect(out).toEqual([
      { text: 'One. Two.', start: 0, voice: 'azure:x' },
      { text: '"Hi."', start: 10, voice: 'Zira' },
      { text: 'Three.', start: 16, voice: 'Zira' },
    ]);
  });
});

describe('the voice routes', () => {
  let app: FastifyInstance; let dir: string;
  afterEach(async () => { await app?.close(); rmSync(dir, { recursive: true, force: true }); });
  it('connects, lists and reads, with keys kept by the shell and never sent back to the window', async () => {
    dir = mkdtempSync(join(tmpdir(), 'ns-voices-'));
    let saved: VoiceKeys | null = null;
    ({ app } = await buildApp({ dataPath: join(dir, 'db.sqlite3'), backupDir: join(dir, 'b'), token: 'tok-0123456789abcdef', port: 47124, voiceFetch: fakeNet([]), onVoiceKeysChange: (k) => { saved = k; return true; } }));
    const call = async (method: string, url: string, payload?: unknown) => {
      const r = await app.inject({ method: method as never, url, headers: { host: '127.0.0.1:47124', 'x-studio-token': 'tok-0123456789abcdef', ...(payload ? { 'content-type': 'application/json' } : {}) }, payload: payload ? JSON.stringify(payload) : undefined });
      return { status: r.statusCode, body: JSON.parse(r.body) };
    };
    expect((await call('GET', '/api/voices/online')).body.voices).toEqual([]);
    expect((await call('PUT', '/api/voices/keys', { elevenlabs: 'wrong-key-000' })).status).toBe(400);
    const put = await call('PUT', '/api/voices/keys', { elevenlabs: 'el-key-123456' });
    expect(put.body.elevenlabs.connected).toBe(true);
    expect(JSON.stringify(put.body)).not.toContain('el-key-123456');
    expect(saved).toEqual({ elevenlabs: 'el-key-123456' });
    const list = await call('GET', '/api/voices/online');
    expect(list.body.voices.map((v: { id: string }) => v.id)).toEqual(['elevenlabs:abc']);
    expect(JSON.stringify(list.body)).not.toContain('el-key-123456');
    const spoken = await call('POST', '/api/voices/speak', { voice: 'elevenlabs:abc', text: 'Hello.' });
    expect(spoken.body).toEqual({ audio: Buffer.from([9, 9]).toString('base64'), type: 'audio/mpeg' });
  });
});
