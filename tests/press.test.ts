import { describe, it, expect, afterEach } from 'vitest';
import { freshStore } from './helpers.js';
import { Press } from '../src/core/press.js';

let env: ReturnType<typeof freshStore>;
afterEach(() => env?.cleanup());

const paper = () => {
  env = freshStore();
  const pid = env.brain.createProject('The Port Ellery Packet', { kind: 'publication' }).id as string;
  const i1 = env.ms.addChapter(pid, 'October 2024') as any;
  const a = env.ms.addScene(i1.id, { text: 'The boat came back. See https://example.org/tides for the tide table.' }) as any;
  const b = env.ms.addScene(i1.id, { text: 'Harbor Notes.' }) as any;
  const i2 = env.ms.addChapter(pid, 'November 2024') as any;
  const c = env.ms.addScene(i2.id, { text: 'Fog season.' }) as any;
  return { pid, i1: i1.id, i2: i2.id, a: a.id, b: b.id, c: c.id, press: new Press(env.store, env.ms) };
};

describe('the article card, the issue card and the calendar', () => {
  it('keeps a piece, cleans what comes in, and lines issues up by date with late pieces marked', () => {
    const { pid, i1, i2, a, b, c, press } = paper();
    press.setPiece(a, { headline: 'The Boat That Came Home', dek: 'Twelve years after the Vega boy drowned', angle: 'Who tied it up in the cove?', status: 'drafted', deadline: '2024-10-10', tags: ['boat', 'harbor'], department: 'Front Page' } as any);
    press.setPiece(b, { headline: 'Harbor Notes', status: 'ready', department: 'Harbor Notes', deadline: '2024-10-01' } as any);
    expect(press.piece(a).headline).toBe('The Boat That Came Home');
    expect(press.setPiece(a, { status: 'nonsense', deadline: 'soon' } as any)).toMatchObject({ status: 'idea', deadline: '' });
    press.setPiece(a, { status: 'drafted', deadline: '2024-10-10' } as any);
    press.setIssue(i2, { date: '2024-11-01', subject: 'Fog season is here' });
    press.setIssue(i1, { date: '2024-10-15', status: 'in_progress' });
    const cal = press.calendar(pid, '2024-10-12');
    expect(cal.issues.map((x) => x.title)).toEqual(['October 2024', 'November 2024']);
    expect(cal.issues[0]!.pieces.map((p) => [p.title, p.late])).toEqual([['The Boat That Came Home', true], ['Harbor Notes', false]]);
    expect(cal.issues[0]!.late).toBe(true);
    void c;
  });

  it('Already Covered puts the nearest earlier pieces first', () => {
    const { a, c, press, pid } = paper();
    press.setPiece(a, { headline: 'The Boat That Came Home', tags: ['boat', 'harbor'] } as any);
    press.setPiece(c, { headline: 'Who Owns a Drifting Boat?', tags: ['boat'] } as any);
    const near = press.covered(pid, c);
    expect(near[0]!.headline).toBe('The Boat That Came Home');
    expect(near[0]!.shared).toContain('boat');
  });

  it('the fact-check list gathers unconfirmed claims, unattributed quotes, off-record sources and unchecked links', () => {
    const { a, i1, press } = paper();
    press.setPiece(a, {
      claims: [{ text: 'The boat was lost on October 19, 2012.', source: 'Coast Guard report', verified: false }, { text: 'The ferry stops after October 15.', source: 'ferry schedule', verified: true }],
      quotes: [{ text: 'That boat went down.', who: 'Cyrus Hale', verified: false }, { text: 'Nobody tied it.', who: '', verified: true }],
      sources: [{ name: 'A fisherman', role: 'saw the boat', onRecord: false }],
    } as any);
    const fc = press.factCheck({ sceneId: a });
    expect(fc.items.map((x) => x.kind).sort()).toEqual(['claim', 'link', 'quote', 'quote', 'source']);
    press.setPiece(a, { checkedLinks: ['https://example.org/tides'] } as any);
    expect(press.factCheck({ chapterId: i1 }).items.some((x) => x.kind === 'link')).toBe(false);
  });

  it('keeps the lists: departments, corrections, permissions, real people, the proposal', () => {
    const { pid, press } = paper();
    expect(press.setList(pid, 'departments', ['Front Page', 'Harbor Notes', ''])).toEqual(['Front Page', 'Harbor Notes']);
    const p = press.setList(pid, 'permissions', [{ item: 'Six verses of Psalm 107', kind: 'scripture', status: 'weird' }]) as any[];
    expect(p[0]).toMatchObject({ status: 'needed', kind: 'scripture' });
    expect((press.list(pid, 'proposal') as any).comps).toEqual([]);
    expect(() => press.list(pid, 'nope')).toThrow();
  });
});

describe('a piece takes its headline as its name', () => {
  it('renames a default-named piece, and follows headline changes, but never a name she chose', () => {
    env = freshStore();
    const pid = env.brain.createProject('The Port Ellery Packet', { kind: 'publication' }).id as string;
    const i = env.ms.addChapter(pid) as any;
    const a = env.ms.addScene(i.id) as any;
    const b = env.ms.addScene(i.id, { title: 'my working name' }) as any;
    const press = new Press(env.store, env.ms);
    press.setPiece(a.id, { headline: 'The Boat That Came Home' } as any);
    expect(env.ms.scene(a.id).title).toBe('The Boat That Came Home');
    press.setPiece(a.id, { headline: 'The Boat Came Home' } as any);
    expect(env.ms.scene(a.id).title).toBe('The Boat Came Home');
    press.setPiece(b.id, { headline: 'Harbor Notes' } as any);
    expect(env.ms.scene(b.id).title).toBe('my working name');
  });
});
