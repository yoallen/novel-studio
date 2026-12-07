import { describe, it, expect, afterEach } from 'vitest';
import { freshStore } from './helpers.js';
import { Press } from '../src/core/press.js';
import { mosaicOf } from '../src/core/mosaic.js';

// Where Was I? for a publication and a nonfiction book: the next issue, what it needs, the first questions,
// the masthead's effects, and the mosaic's gold piece for an issue sent.

let env: ReturnType<typeof freshStore>;
afterEach(() => env?.cleanup());

const paper = () => {
  env = freshStore();
  const pid = env.brain.createProject('The Port Ellery Packet', { kind: 'publication' }).id as string;
  return { pid, press: new Press(env.store, env.ms) };
};

describe("a publication's desk", () => {
  it('names the next issue, its lineup and what is late, and the next piece to write', () => {
    const { pid, press } = paper();
    const i1 = (env.ms.addChapter(pid, 'Issue 1') as any).id;
    const i2 = (env.ms.addChapter(pid, 'Issue 2') as any).id;
    const a = (env.ms.addScene(i1, { text: 'The boat came back.' }) as any).id;
    const b = (env.ms.addScene(i1, { text: '' }) as any).id;
    const c = (env.ms.addScene(i2, { text: '' }) as any).id;
    press.setIssue(i1, { date: '2024-10-17' }); press.setIssue(i2, { date: '2024-10-24' });
    press.setPiece(a, { headline: 'The Boat That Came Home', status: 'drafted' } as any);
    press.setPiece(b, { headline: 'Harbor Notes', status: 'assigned', deadline: '2024-10-15' } as any);
    press.setPiece(c, { headline: 'Fog Season', status: 'idea', deadline: '2024-10-01' } as any);
    const d = press.issueDesk(pid, '2024-10-16');
    expect(d.next!.title).toBe('Issue 1');
    expect(d.next!.pieces.map((p) => p.title)).toEqual(['The Boat That Came Home', 'Harbor Notes']);
    expect(d.late.map((p) => p.title)).toEqual(['Harbor Notes', 'Fog Season']);
    expect(d.after.map((i) => i.title)).toEqual(['Issue 2']);
    // The late piece comes first.
    expect(press.nextPiece(pid, '2024-10-16')).toMatchObject({ text: 'Write "Harbor Notes" for Issue 1', sceneId: b });
    // Sent issues count, and leave the desk.
    press.setIssue(i1, { status: 'sent' });
    const after = press.issueDesk(pid, '2024-10-16');
    expect(after.next!.title).toBe('Issue 2');
    expect(after.sent).toBe(1);
    expect(after.published).toBe(2);
  });

  it('plans the next issue on the masthead rhythm, and asks for one when none is open', () => {
    const { pid, press } = paper();
    expect(press.nextPiece(pid).text).toBe('Plan your first issue');
    press.setList(pid, 'masthead', { frequency: 'weekly' });
    const i1 = (env.ms.addChapter(pid) as any).id;
    press.setIssue(i1, { date: '2099-01-07', status: 'sent' });
    expect(press.nextPiece(pid).text).toBe('Plan the next issue');
    const made = press.newIssue(pid);
    expect(made.date).toBe('2099-01-14');
    expect(press.issue(made.id).date).toBe('2099-01-14');
  });

  it('numbers new issues by volume, and gives new pieces the usual length and the newspaper shape', () => {
    const { pid, press } = paper();
    press.setList(pid, 'masthead', { kit: 'newspaper', naming: 'volume', volume: 3, pieceWords: 600 });
    const i = env.ms.addChapter(pid) as any;
    expect(i.title).toBe('Vol. 3, No. 1');
    expect((env.ms.addChapter(pid) as any).title).toBe('Vol. 3, No. 2');
    const s = (env.ms.addScene(i.id, {}) as any).id;
    expect(press.piece(s)).toMatchObject({ assignedWords: 600, shape: 'pyramid' });
  });

  it('starts a blank publication from its first questions', () => {
    const { pid, press } = paper();
    const r = press.plantSeed(pid, { audience: 'Everyone on both sides of the water', promise: 'The harbor news before the ferry', lead: 'The Boat That Came Home' });
    expect(press.list(pid, 'masthead')).toMatchObject({ audience: 'Everyone on both sides of the water', promise: 'The harbor news before the ferry' });
    expect(r.sceneId).toBeTruthy();
    expect(press.piece(r.sceneId!)).toMatchObject({ headline: 'The Boat That Came Home', status: 'idea' });
  });

  it('keeps a media kit, cleaned', () => {
    const { pid, press } = paper();
    const k = press.setList(pid, 'mediaKit', { pitch: 'The week on the harbor', rates: [{ what: 'A line under Harbor Notes', price: '$40' }], countedOn: 'yesterday' }) as any;
    expect(k.pitch).toBe('The week on the harbor');
    expect(k.rates[0]).toMatchObject({ what: 'A line under Harbor Notes', price: '$40' });
    expect(k.countedOn).toBe('');
  });

  it('sets a gold piece in the mosaic for each issue sent', () => {
    const { pid, press } = paper();
    const i1 = (env.ms.addChapter(pid, 'Issue 1') as any).id;
    env.ms.addScene(i1, { text: 'The boat came back.' });
    expect(mosaicOf(env.store, env.ms, pid).pieces.some((p) => p.kind === 'chapter')).toBe(false);
    press.setIssue(i1, { status: 'sent' });
    const m = mosaicOf(env.store, env.ms, pid);
    expect(m.pieces.filter((p) => p.kind === 'chapter').map((p) => p.title)).toEqual(['Issue 1']);
    expect(m.grewToday!.sentence).toMatch(/issue sent/);
  });
});

describe("a nonfiction book's desk", () => {
  it('starts from its first questions and shows each chapter\'s promise', () => {
    env = freshStore();
    const pid = env.brain.createProject('Keeping the Light', { kind: 'nonfiction' }).id as string;
    const press = new Press(env.store, env.ms);
    const r = press.plantSeed(pid, { reader: 'Someone who left the water', takeaway: 'How to keep watch without hiding', why: 'Twelve years at the light', chapter: 'Reading the Sea', chapterPromise: 'You will know how a keeper reads the sea for weather.' });
    expect(press.list(pid, 'bookPlan')).toMatchObject({ reader: 'Someone who left the water', why: 'Twelve years at the light' });
    const d = press.bookDesk(pid);
    expect(d.chapters[0]).toMatchObject({ id: r.chapterId, title: 'Reading the Sea', promise: 'You will know how a keeper reads the sea for weather.' });
    expect(d.withPromise).toBe(1);
  });
});

describe("the writer's side of a piece", () => {
  it('keeps the thinking field by field, the writing stage, the outline and the answers', () => {
    const { pid, press } = paper();
    const i = (env.ms.addChapter(pid) as any).id;
    const sc = (env.ms.addScene(i, {}) as any).id;
    expect(press.piece(sc).stage).toBe('prewriting');
    press.setPiece(sc, { thinking: { thesis: 'A harbor that will not ask what went wrong will keep losing boats.' } } as any);
    press.setPiece(sc, { thinking: { objection: 'Reopening an old loss hurts the families.' } } as any);
    const p = press.piece(sc);
    expect(p.thinking).toMatchObject({ thesis: 'A harbor that will not ask what went wrong will keep losing boats.', objection: 'Reopening an old loss hurts the families.' });
    press.setPiece(sc, { asked: { 'pw-why': 'Nobody would say who closed it.' } } as any);
    press.setPiece(sc, { asked: { 'tt-0': 'Closed and settled.' } } as any);
    expect(press.piece(sc).asked).toEqual({ 'pw-why': 'Nobody would say who closed it.', 'tt-0': 'Closed and settled.' });
    press.setPiece(sc, { stage: 'drafting', outline: [{ move: 'The Opening', note: 'At the inquest' }] } as any);
    expect(press.piece(sc)).toMatchObject({ stage: 'drafting', outline: [{ move: 'The Opening', note: 'At the inquest' }] });
    expect(press.setPiece(sc, { stage: 'nonsense' } as any).stage).toBe('prewriting');
    press.setPiece(sc, { questions: [{ technique: 'distinction', q: 'What separates loyalty that holds a town together from loyalty that keeps it from the truth?' }], thinking: { keep: 'Closed is a word people use when they are afraid.' } } as any);
    const k = press.piece(sc);
    expect(k.questions[0]).toMatchObject({ technique: 'distinction' });
    expect(k.thinking.keep).toBe('Closed is a word people use when they are afraid.');
    expect(k.thinking.thesis).toBe('A harbor that will not ask what went wrong will keep losing boats.');
    expect(press.calendar(pid).issues[0]!.pieces[0]).toMatchObject({ stage: 'prewriting', stageName: 'Prewriting and Discovery' });
  });
});

describe('reading her own draft', () => {
  it('keeps a version word for word, remembers the stages she worked in, and keeps ideas and craft notes', () => {
    const { pid, press } = paper();
    const i = (env.ms.addChapter(pid) as any).id;
    const sc = (env.ms.addScene(i, { text: 'Dear Port Ellery, you have told yourselves the matter is closed.' }) as any).id;
    press.setPiece(sc, { stage: 'drafting' } as any);
    press.setPiece(sc, { stage: 'prewriting' } as any);
    press.setPiece(sc, { stage: 'revising' } as any);
    expect(press.piece(sc).stagesDone).toEqual(['prewriting', 'drafting', 'revising']);
    const k = press.keepVersion(sc, 'Dear Port Ellery v1');
    expect(k.kept[0]).toMatchObject({ name: 'Dear Port Ellery v1', text: 'Dear Port Ellery, you have told yourselves the matter is closed.' });
    expect(press.keepVersion(sc).kept[1]!.name).toBe('Version 2');
    // An ordinary save never drops a kept version.
    press.setPiece(sc, { headline: 'Dear Port Ellery' } as any);
    expect(press.piece(sc).kept).toHaveLength(2);
    press.setPiece(sc, { craft: { address: 'The salutation.' } } as any);
    press.setPiece(sc, { craft: { volta: 'Ask.' }, ideas: [{ idea: 'Loyalty', question: 'Is loyalty the problem, or what we are loyal to?' }], alsoKinds: ['devotional'] } as any);
    const p = press.piece(sc);
    expect(p.craft).toEqual({ address: 'The salutation.', volta: 'Ask.' });
    expect(p.ideas[0]).toMatchObject({ idea: 'Loyalty' });
    expect(p.alsoKinds).toEqual(['devotional']);
  });
});
