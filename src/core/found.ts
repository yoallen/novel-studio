// New on your pages (Yolanda, 2026-12-02): what is on her pages that is nowhere in her Story Brain yet.
// It works for plotters and pantsers alike: "new" means on the page and in no record, whatever she planned.
// No AI. Names are found by their capital letters and checked against every record's names and aliases,
// and against the words she said are not names. It only offers; nothing is added unless she chooses it.

import { Store, Row } from './store.js';
import { Brain } from './brain.js';
import { WritingDesk } from './writing.js';
import { settingsOf, type ProjectSettings } from './settings.js';

/** Capitalized words that are almost never a name in a story: they start sentences, or name days and months. */
const ORDINARY = new Set(`a an the and but or nor so yet for if then than when while where wherever whenever after before because since until unless though although
as at by from in into of off on onto out over per through to toward towards under up upon with within without about above across against along among around behind below beneath beside between beyond during except inside near outside past
i i'm i'd i'll i've me my mine myself you you're you'd you'll you've your yours yourself he he's he'd he'll him his himself she she's she'd she'll her hers herself it it's its itself we we're we'd we'll we've us our ours ourselves they they're they'd they'll they've them their theirs themselves
this that these those there there's here here's what what's who who's whom whose which why how
is are was were be been being am do does did done have has had having will would shall should can could may might must
not no yes yeah oh ah okay ok well now just still even only also too very really maybe perhaps please thanks thank sorry hey hi hello goodbye bye
all any both each every few many more most much none some such one two three four five six seven eight nine ten first second third last next other another
let let's get got go going gone come came see saw look looked say said tell told know knew think thought want wanted make made take took give gave
never always sometimes often again once twice ever soon later today tonight tomorrow yesterday morning evening night
monday tuesday wednesday thursday friday saturday sunday mondays tuesdays wednesdays thursdays fridays saturdays sundays january february march april may june july august september october november december
mr mrs ms miss dr sir madam ma'am god chapter scene part book the end`.split(/\s+/));

const NAME = /(?<![\p{L}\p{N}'’])\p{Lu}[\p{L}'’-]*(?:\s+\p{Lu}[\p{L}'’-]*)*/gu;
const bare = (w: string) => w.replace(/['’]s$/u, '').replace(/['’-]+$/u, '');

export interface FoundName { name: string; count: number; sceneIds: string[]; firstSceneId: string; firstSceneTitle: string }
interface Tally extends FoundName { midSentence: boolean }
export interface FoundScene { id: string; title: string; planned: boolean; onBeat: boolean }

export class Found {
  constructor(private store: Store, private brain: Brain, private desk: WritingDesk) {}

  /** Every name her records already answer to: titles, a first or last name on its own, and aliases. */
  known(projectId: string): Set<string> {
    const out = new Set<string>();
    for (const e of this.brain.elements(projectId, {})) {
      const title = String(e.title ?? '').trim();
      if (!title) continue;
      const attrs = JSON.parse((e.attrs_json as string) || '{}') as { aliases?: string[] };
      const plain = title.replace(/^(Miss|Mr\.?|Mrs\.?|Ms\.?|Dr\.?|Rev\.?|Prof\.?|Aunt|Uncle)\s+/i, '');
      const words = plain.split(/\s+/).filter((w) => /^\p{Lu}/u.test(w));
      for (const n of [title, plain, words[0], words.length > 1 ? words[words.length - 1] : undefined, ...(attrs.aliases ?? [])]) if (n) out.add(n.toLowerCase());
    }
    for (const n of settingsOf(this.brain.project(projectId).profile).notNames) out.add(n.toLowerCase());
    return out;
  }

  /** Names on these scenes' pages that match no record. With no scenes given, the whole book. */
  names(projectId: string, sceneIds?: string[]): FoundName[] {
    const rows = (sceneIds
      ? sceneIds.map((id) => this.store.db.prepare('SELECT id, title, text FROM scenes WHERE id=? AND project_id=? AND deleted_at IS NULL').get(id, projectId) as Row | undefined).filter((r): r is Row => !!r)
      : this.store.db.prepare(`SELECT s.id, s.title, s.text FROM scenes s JOIN chapters c ON c.id=s.chapter_id WHERE s.project_id=? AND s.deleted_at IS NULL AND c.deleted_at IS NULL ORDER BY c.position, s.position`).all(projectId) as Row[]);
    const known = this.known(projectId);
    const all = rows.map((r) => String(r.text ?? '')).join('\n');
    // A word she also writes in lowercase is an ordinary word that started a sentence ("Kitchen" and "kitchen").
    const lower = new Set((all.match(/(?<![\p{L}'’])\p{Ll}[\p{L}'’-]*/gu) ?? []).map((w) => bare(w)));
    const found = new Map<string, Tally>();
    for (const r of rows) {
      const text = String(r.text ?? '');
      for (const m of text.matchAll(NAME)) {
        // Where a sentence starts, any word wears a capital; in the middle of one, only a name does.
        const before = text.slice(Math.max(0, m.index - 4), m.index);
        const starts = m.index === 0 || /(^|[.!?…:\n]["“”'’)\]]*\s*)$/u.test(before) || /^["“'‘]$/u.test(before.slice(-1));
        let words = m[0].split(/\s+/).map(bare).filter(Boolean);
        let led = false;
        while (words.length && ORDINARY.has(words[0]!.toLowerCase())) { words = words.slice(1); led = true; }
        while (words.length && ORDINARY.has(words[words.length - 1]!.toLowerCase())) words = words.slice(0, -1);
        if (!words.length) continue;
        const name = words.join(' ');
        if (name.length < 2 || known.has(name.toLowerCase())) continue;
        if (words.length === 1 && lower.has(name.toLowerCase())) continue;
        if (words.some((w) => known.has(w.toLowerCase())) && words.length > 1 && words.every((w) => known.has(w.toLowerCase()) || ORDINARY.has(w.toLowerCase()))) continue;
        const f = found.get(name) ?? { name, count: 0, sceneIds: [], firstSceneId: r.id as string, firstSceneTitle: String(r.title ?? ''), midSentence: false };
        f.count++;
        // A leading word dropped above ("When Marcus") leaves the name mid-sentence.
        if (!starts || led) f.midSentence = true;
        if (!f.sceneIds.includes(r.id as string)) f.sceneIds.push(r.id as string);
        found.set(name, f);
      }
    }
    // "Uncle Ray" found, and "Ray" alone too: keep the longer one, with both counts.
    const list = [...found.values()];
    for (const f of list) {
      const longer = list.find((g) => g !== f && g.name.split(' ').includes(f.name) && g.count > 0);
      if (longer && f.name.split(' ').length === 1) { longer.count += f.count; for (const s of f.sceneIds) if (!longer.sceneIds.includes(s)) longer.sceneIds.push(s); f.count = 0; }
    }
    // One word, only ever at the start of a sentence, once: most likely an ordinary word ("Window"), not a name.
    return list.filter((f) => f.count > 0 && (f.midSentence || f.name.includes(' ') || f.count >= 2)).map(({ midSentence: _m, ...f }) => f).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }

  /** Whether a scene has a plan and a beat, so the panel can offer to give it them. */
  scene(sceneId: string): FoundScene {
    const c = this.desk.sceneContext(sceneId);
    const planned = c.fields.some((f) => { const v = f.latest?.value ?? f.current?.value; return v !== undefined && v !== null && String(v).trim() !== ''; });
    return { id: c.scene.id as string, title: c.scene.title as string, planned, onBeat: !!c.card?.beat };
  }

  /** What to show for one scene, one chapter, or what changed since she last looked. */
  report(projectId: string, scope: { scene?: string; chapter?: string; since?: boolean }) {
    let ids: string[] | undefined;
    if (scope.scene) ids = [scope.scene];
    else if (scope.chapter) ids = (this.store.db.prepare('SELECT id FROM scenes WHERE chapter_id=? AND deleted_at IS NULL ORDER BY position').all(scope.chapter) as Row[]).map((r) => r.id as string);
    else if (scope.since) {
      const seen = settingsOf(this.brain.project(projectId).profile).foundSeenAt;
      ids = (this.store.db.prepare(`SELECT id FROM scenes WHERE project_id=? AND deleted_at IS NULL ${seen ? 'AND updated_at > ?' : ''}`).all(...(seen ? [projectId, seen] : [projectId])) as Row[]).map((r) => r.id as string);
    }
    const names = this.names(projectId, ids);
    const scene = scope.scene ? this.scene(scope.scene) : null;
    return { names, scene: scene && (!scene.planned || !scene.onBeat) ? scene : null };
  }

  /** She said this word is not a name: it is never offered again. */
  notAName(projectId: string, name: string) {
    const st = settingsOf(this.brain.project(projectId).profile);
    if (!st.notNames.some((n) => n.toLowerCase() === name.toLowerCase())) this.saveSettings(projectId, { notNames: [...st.notNames, name] });
    return { notNames: [...st.notNames, name] };
  }

  /** She has seen what was found up to now. */
  seen(projectId: string) { this.saveSettings(projectId, { foundSeenAt: new Date().toISOString() }); return { ok: true }; }

  private saveSettings(projectId: string, patch: Partial<ProjectSettings>) {
    this.brain.updateSettings(projectId, patch);
  }
}
