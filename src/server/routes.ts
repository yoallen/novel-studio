import { addDays } from '../core/progress.js';
import { Grow } from '../core/grow.js';
import { SceneIdeas, PURPOSES } from '../core/ideas.js';
import { Pad } from '../core/pad.js';
import { Mood } from '../core/mood.js';
import { Companions } from '../core/companions.js';
import { lookUp, tipOfTongue, wiktionary } from '../core/words.js';
import { Research } from '../core/research.js';
import { mosaicOf } from '../core/mosaic.js';
import { createReadStream } from 'node:fs';
// HTTP routes for the core services. Each handler validates input with zod before touching data.

import { BRAND } from '../brand.js';
import { HAS_AI, HAS_CONVERSATIONS, SOUNDING_BOARD_SWITCH, setSoundingBoard } from '../edition.js';
import { QUESTION_SETS } from '../core/storytime.js';
import { existsSync, readdirSync, readFileSync, mkdirSync, accessSync, constants as fsConstants } from 'node:fs';
import { join, isAbsolute } from 'node:path';
import { AppError } from '../core/store.js';
import * as methodsLib from '../core/methods.js';
import { saveTheCatAsBeats } from '../core/structure.js';
import { makePractice } from '../core/practice.js';
import { settingsOf } from '../core/settings.js';
import { Press, LIST_KEYS } from '../core/press.js';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { Services } from './app.js';
import { STATUSES, RELATIONS } from '../core/brain.js';
import { exportArchive, importArchive, planImport, snapshot, listSnapshots } from '../core/backup.js';
import { NotFoundError, ValidationError } from '../core/store.js';
import { describeChange, undoMeaning } from '../core/trailwords.js';
import { DEFAULT_STATUS_LABELS } from '../core/labels.js';
import { createHash } from 'node:crypto';
import { SelfEdit } from '../core/selfedit.js';
import { PitchKit } from '../core/pitch.js';
import { Readers } from '../core/readers.js';
import { SeriesMemory } from '../core/series.js';
import { CastLens } from '../core/castlens.js';
import { BoardReads } from '../core/boardreads.js';
import { Remind } from '../core/remind.js';
import { bookDesignOf, TRIMS, type BookDesign } from '../core/io/bookChoices.js';

const id = z.string().min(1).max(64);
const P = z.object({ id });
const json = z.record(z.string(), z.unknown());
const doc = z.object({ type: z.literal('doc') }).passthrough();
const speaker = z.object({ kind: z.enum(['author', 'assistant', 'source']), name: z.string().max(120).optional() });

function params<T extends z.ZodTypeAny>(req: FastifyRequest, s: T): z.infer<T> { return s.parse(req.params); }
function body<T extends z.ZodTypeAny>(req: FastifyRequest, s: T): z.infer<T> { return s.parse(req.body ?? {}); }
function query<T extends z.ZodTypeAny>(req: FastifyRequest, s: T): z.infer<T> { return s.parse(req.query ?? {}); }

export function registerRoutes(app: FastifyInstance, svc: Services) {
  const pad = new Pad(svc.store);
  const press = new Press(svc.store, svc.ms);
  const moodBoard = new Mood(svc.store);
  const companions = new Companions(svc.store, svc.brain);
  const selfEdit = new SelfEdit(svc.store, svc.ms);
  const readers = new Readers(svc.store, svc.ms);
  const series = new SeriesMemory(svc.store, svc.brain, svc.continuity);
  const pitchKit = () => new PitchKit(svc.store, svc.brain, svc.continuity, svc.setup);
  const { brain, ms, store, desk, convs, structure, ripple, zoom, continuity } = svc;

  // Routes that exist only while the Sounding Board is on. When it is off they answer as if absent.
  const aiOnly = new Set<string>(), convOnly = new Set<string>();
  const onlyAi = (url: string) => (aiOnly.add(url), url);
  const onlyConv = (url: string) => (convOnly.add(url), url);
  app.addHook('preHandler', async (req, reply) => {
    const u = req.routeOptions.url ?? '';
    if ((aiOnly.has(u) && !HAS_AI) || (convOnly.has(u) && !HAS_CONVERSATIONS)) return reply.code(404).send({ error: 'not_found', message: 'The Sounding Board is off.' });
  });

  // ----- the Sounding Board switch (Mosaic & Ink; Story Canon's is always on) -----
  app.get('/api/sounding-board', async () => ({ on: HAS_AI, switchable: SOUNDING_BOARD_SWITCH }));
  app.put('/api/sounding-board', async (req) => {
    const b = body(req, z.object({ on: z.boolean() }));
    if (!SOUNDING_BOARD_SWITCH) throw new AppError('invalid', 'The Sounding Board is always on in this program.');
    store.db.prepare("INSERT INTO settings(key,value_json) VALUES ('sounding_board',?) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json").run(JSON.stringify(b.on));
    setSoundingBoard(b.on);
    return { on: HAS_AI, switchable: true };
  });

  app.get('/api/health', async () => ({ ok: true, schema: store.schemaVersion() }));

  // ----- projects -----
  app.get('/api/projects', async () => brain.listProjects());
  app.post('/api/projects', async (req) => {
    const b = body(req, z.object({ title: z.string().min(1).max(300), profile: json.optional(), useDefaults: z.boolean().optional(), frameworks: z.array(z.string().max(60)).max(30).optional(), spine: z.string().max(60).nullable().optional() }));
    return svc.setup.createNovel(b.title, { profile: b.profile as Record<string, unknown> | undefined, useDefaults: b.useDefaults, frameworks: b.frameworks, spine: b.spine });
  });
  app.get('/api/projects/:id/names', async (req) => svc.lenses.names(params(req, P).id));
  app.get('/api/projects/:id/pacing', async (req) => svc.lenses.pacing(params(req, P).id));
  // ----- the cast across the story -----
  app.get('/api/projects/:id/cast', async (req) => svc.cast.presence(params(req, P).id));
  app.get('/api/projects/:id/cast/pairs', async (req) => svc.cast.pairs(params(req, P).id));
  app.post('/api/projects/:id/cast/together', async (req) => { const b = body(req, z.object({ ids: z.array(id).min(2).max(30), only: z.boolean().optional() })); return svc.cast.together(params(req, P).id, b.ids, { only: b.only }); });
  app.get('/api/projects/:id/cast/groups', async (req) => svc.cast.groups(params(req, P).id));
  app.get('/api/projects/:id/cast/bechdel', async (req) => svc.cast.bechdel(params(req, P).id));
  app.put('/api/projects/:id/cast/bechdel', async (req) => { const b = body(req, z.object({ unit: z.string().max(60), answer: z.enum(['yes', 'no']).nullable() })); return svc.cast.answerBechdel(params(req, P).id, b.unit, b.answer); });
  // ----- many books at once: stages, drafts, the shelf -----
  // A publication's next step on the shelf comes from its issues, as on Where Was I?
  app.get('/api/library', async () => svc.books.shelf().map((b) => (b.kind === 'publication' && !settingsOf(brain.project(b.id).profile).nextWritingAction.trim() ? { ...b, next: press.nextPiece(b.id).text } : b)));
  app.get('/api/library/removed', async () => brain.removedProjects());
  app.post('/api/projects/:id/restore', async (req) => brain.restoreProject(params(req, P).id));
  app.get('/api/stages', async () => svc.books.stages());
  app.put('/api/projects/:id/stage', async (req) => svc.books.setStage(params(req, P).id, body(req, z.object({ stage: z.string().min(1).max(60) })).stage));
  app.get('/api/projects/:id/drafts', async (req) => svc.books.drafts(params(req, P).id));
  app.post('/api/projects/:id/drafts/complete', async (req) => svc.books.complete(params(req, P).id, body(req, z.object({ note: z.string().max(2000).optional(), nextName: z.string().max(60).optional() }))));
  app.post('/api/projects/:id/drafts/reopen', async (req) => svc.books.reopenLast(params(req, P).id));
  app.get('/api/projects/:id/drafts/:draftId/compare', async (req) => { const q = z.object({ id, draftId: id }).parse(req.params); return svc.books.compare(q.id, q.draftId); });
  app.get('/api/scenes/:id/drafts', async (req) => svc.books.sceneAcross(params(req, P).id));
  // ----- her own methods and craft shelf (author level, every novel) -----
  const beatIn = z.object({ key: z.string().max(40).optional(), name: z.string().max(80), at: z.tuple([z.number(), z.number()]), act: z.enum(['I', 'IIA', 'IIB', 'III']).optional(), description: z.string().max(4000).optional(), test: z.string().max(1000).optional(), moment: z.string().max(20).nullable().optional() });
  app.get('/api/methods', async () => ({ methods: methodsLib.methods(store), moments: methodsLib.MOMENTS }));
  app.post('/api/methods', async (req) => methodsLib.saveMethod(store, body(req, z.object({ key: z.string().max(60).optional(), name: z.string().min(1).max(80), job: z.string().max(2000).optional(), source: z.string().max(300).optional(), beats: z.array(beatIn).max(60).optional(), questions: z.array(z.string().max(500)).max(40).optional(), fields: z.array(z.object({ kind: z.string().max(60), label: z.string().max(80), prompt: z.string().max(500).optional() })).max(60).optional() })) as never));
  app.delete('/api/methods/:key', async (req) => { methodsLib.removeMethod(store, z.object({ key: z.string().max(60) }).parse(req.params).key); return { removed: true }; });
  app.get('/api/methods/start/:key', async (req) => { const k = z.object({ key: z.string().max(60) }).parse(req.params).key; return k === 'save_the_cat' ? { beats: saveTheCatAsBeats(), source: 'Save the Cat' } : methodsLib.startFrom(k); });
  app.post('/api/projects/:id/methods/:key/refresh', async (req) => { const q = z.object({ id, key: z.string().max(60) }).parse(req.params); return structure.applyTemplate(q.id, q.key).length; });
  app.get('/api/shelf', async () => methodsLib.shelf(store));
  app.put('/api/shelf', async (req) => methodsLib.setShelf(store, body(req, z.object({ books: z.array(z.object({ key: z.string().max(80).optional(), title: z.string().max(200), author: z.string().max(120), useFor: z.string().max(500) })).max(200) })).books as never));
  app.patch('/api/author-profile', async (req) => {
    const t = (n: number) => z.string().max(n).optional();
    const b = body(req, z.object({ stages: z.array(z.string().min(1).max(60)).max(40).optional(), about: z.object({ name: t(80), pronouns: t(60), approach: t(200), experience: t(300), helpStyle: t(2000), avoid: t(2000), more: t(4000), asked: z.boolean().optional() }).optional() }));
    if (b.about) b.about = { ...svc.setup.authorProfile().about, ...b.about };
    return svc.setup.setAuthorProfile(b as never);
  });
  // ----- novel setup and author profile (R-B-088 to R-B-095) -----
  const role = z.enum(['primary', 'secondary', 'influence']);
  app.get('/api/projects/:id/setup', async (req) => svc.setup.get(params(req, P).id));
  app.patch('/api/projects/:id/setup', async (req) => svc.setup.update(params(req, P).id, body(req, z.object({
    genres: z.array(z.object({ key: z.string().max(60), name: z.string().max(80), role, parent: z.string().max(60).nullable().optional() })).max(40).optional(),
    storyTypes: z.array(z.object({ key: z.string().max(60), role })).max(10).optional(),
    characteristics: z.array(z.string().max(60)).max(60).optional(),
    customCharacteristics: z.array(z.object({ key: z.string().max(60), name: z.string().max(80), group: z.string().max(40) })).max(40).optional(),
    frameworks: z.array(z.string().max(60)).max(30).optional(),
    frameworkNotes: z.record(z.string().max(60), z.string().max(4000)).optional(),
    customFrameworks: z.array(z.object({ key: z.string().max(60), name: z.string().max(80), job: z.string().max(1000) })).max(20).optional(),
    spine: z.string().max(60).nullable().optional(),
    carryPlacements: z.boolean().optional(),
    premise: z.string().max(600).optional(),
    paragraph: z.string().max(4000).optional(),
  }).strict())));
  app.get('/api/projects/:id/heart', async (req) => svc.setup.heart(params(req, P).id));
  app.get('/api/projects/:id/setup/active', async (req) => svc.setup.activeFeatures(params(req, P).id));
  app.get('/api/author-profile', async () => svc.setup.authorProfile());
  app.post('/api/projects/:id/setup/save-as-defaults', async (req) => svc.setup.saveAsDefaults(params(req, P).id));
  app.get('/api/projects/:id', async (req) => brain.project(params(req, P).id));
  app.patch('/api/projects/:id', async (req) => {
    const b = body(req, z.object({ title: z.string().max(300).optional(), profile: json.optional(), expectVersion: z.number().int().optional() }));
    return brain.updateProject(params(req, P).id, b, b.expectVersion);
  });
  app.get('/api/projects/:id/settings', async (req) => brain.settings(params(req, P).id));
  app.post('/api/projects/:id/push/pause', async (req) => {
    const b = body(req, z.object({ back: z.string().max(10), extend: z.boolean() }));
    return brain.pushAction(params(req, P).id, 'pause', b);
  });
  app.post('/api/projects/:id/push/resume', async (req) => brain.pushAction(params(req, P).id, 'resume'));
  app.post('/api/projects/:id/push/end', async (req) => brain.pushAction(params(req, P).id, 'end'));
  app.patch('/api/projects/:id/settings', async (req) => {
    const step = z.object({ key: z.string(), label: z.string().max(80), drafted: z.boolean().optional() });
    const b = body(req, z.object({
      authorName: z.string().max(80).optional(),
      byline: z.string().max(120).optional(),
      sceneLadder: z.array(step).min(1).max(30).optional(),
      guidanceWhileDrafting: z.enum(['quiet', 'advisory', 'deep']).optional(),
      guidanceWhilePlanning: z.enum(['quiet', 'advisory', 'deep']).optional(),
      goal: z.object({ type: z.enum(['none', 'words', 'scenes', 'time', 'milestones']), target: z.number().nullable(), note: z.string().max(500) }).optional(),
      push: z.object({ id: z.string().max(64).optional(), name: z.string().max(60), start: z.string().max(10), end: z.string().max(10), words: z.number().nullable(), deadline: z.boolean().optional() }).nullable().optional(),
      nextPush: z.object({ id: z.string().max(64).optional(), name: z.string().max(60), start: z.string().max(10), end: z.string().max(10), words: z.number().nullable(), deadline: z.boolean().optional() }).nullable().optional(),
      targetWords: z.number().nullable().optional(),
      wordsPerPage: z.array(z.number()).min(1).max(4).optional(),
      versions: z.object({
        naming: z.enum(['title', 'datetime', 'version', 'version_datetime', 'date_letter']),
        when: z.enum(['every', 'say_so']),
        stamp: z.enum(['none', 'title', 'foot']),
        numbers: z.object({ manuscript: z.number().int().min(0).max(99999), planning: z.number().int().min(0).max(99999), profiles: z.number().int().min(0).max(99999), beatsheet: z.number().int().min(0).max(99999) }),
      }).optional(),
      statusLabels: z.partialRecord(z.enum(['established', 'developing', 'unanswered', 'illustrative', 'proposed', 'set_aside']), z.string().max(80)).optional(),
      ownedLabel: z.string().max(120).optional(),
      reservedMarkers: z.array(z.string().max(60)).max(30).optional(),
      nextWritingAction: z.string().max(500).optional(),
      watchWords: z.array(z.string().min(1).max(40)).max(100).optional(),
      importLabels: z.array(z.object({ label: z.string().min(1).max(80), status: z.enum(['established', 'developing', 'unanswered', 'illustrative', 'proposed', 'set_aside']) })).max(80).optional(),
      doorClosedUntil: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
      kit: z.string().max(40).nullable().optional(),
      styleSheet: z.array(z.object({ word: z.string().min(1).max(120), rule: z.string().max(400), never: z.array(z.string().min(1).max(120)).max(12) })).max(500).optional(),
      bookWords: z.array(z.string().min(1).max(80)).max(5000).optional(),
      coach: z.boolean().optional(),
      foundWhen: z.enum(['scene', 'chapter', 'session', 'look']).optional(),
      notNames: z.array(z.string().min(1).max(120)).max(2000).optional(),
      writingNow: z.array(z.string().max(64)).max(40).nullable().optional(),
      editorsDesk: z.object({ open: z.boolean(), plotHoles: z.boolean(), onHome: z.boolean(), selfEdit: z.boolean().default(true), betaReaders: z.boolean().default(true) }).optional(),
      readAloud: z.object({ narrator: z.string().max(300), cast: z.record(z.string().max(64), z.string().max(300)) }).optional(),
      bookDesign: z.record(z.string(), z.unknown()).optional().transform((v) => (v === undefined ? undefined : bookDesignOf(v))),
    }).strict());
    return brain.updateSettings(params(req, P).id, b);
  });
  app.delete('/api/projects/:id', async (req) => brain.removeProject(params(req, P).id));

  // ----- elements -----
  app.get('/api/projects/:id/elements', async (req) => {
    const q = query(req, z.object({ kind: z.string().max(60).optional() }));
    return brain.elements(params(req, P).id, q);
  });
  app.post('/api/projects/:id/elements', async (req) => {
    const b = body(req, z.object({ kind: z.string(), title: z.string().max(500), body: z.string().max(2_000_000).optional(), state: z.string().optional(), parentId: id.nullable().optional(), sortKey: z.number().optional(), attrs: json.optional(), reserved: z.string().max(120).nullable().optional() }));
    return brain.createElement(params(req, P).id, b);
  });
  app.get('/api/projects/:id/deleted', async (req) => {
    const pid = params(req, P).id; brain.project(pid);
    return { elements: brain.deletedElements(pid), scenes: ms.deletedScenes(pid), chapters: ms.deletedChapters(pid) };
  });
  app.get('/api/elements/:id', async (req) => brain.elementView(params(req, P).id));
  app.patch('/api/elements/:id', async (req) => {
    const b = body(req, z.object({ title: z.string().max(500).optional(), body: z.string().max(2_000_000).optional(), state: z.string().optional(), parentId: id.nullable().optional(), sortKey: z.number().optional(), attrs: json.optional(), reserved: z.string().max(120).nullable().optional(), expectVersion: z.number().int().optional() }));
    return brain.updateElement(params(req, P).id, b, b.expectVersion);
  });
  app.delete('/api/elements/:id', async (req) => { brain.deleteElement(params(req, P).id); return { deleted: true }; });
  app.post('/api/elements/:id/restore', async (req) => { brain.restoreElement(params(req, P).id); return { restored: true }; });
  app.post('/api/elements/:id/refile', async (req) => {
    const b = body(req, z.object({ kind: z.enum(['question', 'idea', 'note']) }));
    return brain.refile(params(req, P).id, b.kind);
  });

  // ----- statements -----
  app.post('/api/elements/:id/statements', async (req) => {
    const b = body(req, z.object({
      field: z.string(), value: z.unknown(), status: z.enum(STATUSES), speaker: speaker.optional(),
      sourceId: id.nullable().optional(), excerptId: id.nullable().optional(), madeAt: z.string().datetime().optional(),
      supersedes: z.union([id, z.array(id), z.literal('current')]).nullable().optional(), note: z.string().max(5000).optional(),
      turnId: id.nullable().optional(), qualifiers: json.optional(),
    }));
    return brain.addStatement({ ...b, elementId: params(req, P).id, speaker: b.speaker ?? { kind: 'author' } });
  });
  app.get('/api/elements/:id/fields/:field', async (req) => {
    const p = params(req, z.object({ id, field: z.string() }));
    brain.element(p.id);
    return brain.field(p.id, p.field);
  });
  app.post('/api/statements/:id/status', async (req) => {
    const b = body(req, z.object({ status: z.enum(STATUSES), replaceCurrent: z.boolean().optional() }));
    return brain.setStatementStatus(params(req, P).id, b.status, { replaceCurrent: b.replaceCurrent });
  });
  app.delete('/api/statements/:id', async (req) => { brain.retractStatement(params(req, P).id); return { removed: true }; });
  app.get('/api/statements/:id/provenance', async (req) => brain.statementProvenance(params(req, P).id));

  // ----- sources -----
  app.get('/api/projects/:id/sources', async (req) => brain.sources(params(req, P).id));
  app.post('/api/projects/:id/sources', async (req) => {
    const b = body(req, z.object({ kind: z.enum(['story_bible', 'archive', 'conversation', 'spreadsheet', 'author_entry', 'ai_session', 'document', 'other']), name: z.string().min(1).max(300), madeAt: z.string().nullable().optional(), notes: z.string().max(5000).optional() }));
    return brain.addSource(params(req, P).id, b);
  });

  // ----- links -----
  app.get('/api/projects/:id/links', async (req) => brain.links(params(req, P).id));
  app.post('/api/projects/:id/links', async (req) => {
    const b = body(req, z.object({ fromId: id, toId: id, relation: z.enum(RELATIONS), strength: z.enum(['direct', 'inferred']).optional(), note: z.string().max(5000).optional() }));
    return brain.link(params(req, P).id, b);
  });
  app.delete('/api/links/:id', async (req) => { brain.unlink(params(req, P).id); return { removed: true }; });

  // ----- capture and search -----
  app.post('/api/projects/:id/capture', async (req) => {
    const b = body(req, z.object({ text: z.string().max(2_000_000), kind: z.enum(['thought', 'question', 'idea']).optional(), linkTo: z.array(id).optional(), urgency: z.enum(['now', 'later']).optional() }));
    return brain.capture(params(req, P).id, b.text, { kind: b.kind, linkTo: b.linkTo, urgency: b.urgency });
  });
  app.get('/api/search', async (req) => {
    const q = query(req, z.object({ q: z.string().max(500), project: id.optional() }));
    return brain.search(q.project ?? null, q.q);
  });

  // ----- manuscript -----
  // Read It Back as a book: the chapter that holds a scene, laid out as numbered pages.
  app.get('/api/projects/:id/book-pages', async (req) => {
    const pid = params(req, P).id;
    const q = z.object({ scene: id.optional(), chapter: id.optional() }).parse(req.query);
    const chapters = ms.outline(pid) as any[];
    const { docToBlocks } = await import('../core/io/blocks.js');
    const { chapterPages, pagesFor } = await import('../core/pages.js');
    const idx = Math.max(0, chapters.findIndex((c) => (q.chapter ? c.id === q.chapter : c.scenes.some((s: any) => s.id === q.scene))));
    const ch = chapters[idx];
    if (!ch) return { chapter: null, pages: [], chapterStart: 1, totalPages: 0, scenePage: 0, prev: null, next: null };
    let start = 1, total = 0;
    chapters.forEach((c, i) => { const w = c.scenes.reduce((a: number, s: any) => a + s.word_count, 0); if (i < idx) start += pagesFor(w); total += pagesFor(w); });
    const scenes = ch.scenes.map((s: any) => ({ id: s.id as string, blocks: docToBlocks(JSON.parse(String(ms.scene(s.id).doc_json))) }));
    const pages = chapterPages(scenes);
    let before = 0; for (const s of ch.scenes) { if (s.id === q.scene) break; before += s.word_count; }
    return { chapter: { id: ch.id, number: idx + 1, title: ch.title }, pages, chapterStart: start, totalPages: Math.max(total, start + pages.length - 1), scenePage: Math.min(pages.length - 1, Math.floor(before / 250)), prev: chapters[idx - 1]?.id ?? null, next: chapters[idx + 1]?.id ?? null };
  });
  app.get('/api/projects/:id/outline', async (req) => { const pid = params(req, P).id; brain.project(pid); return { chapters: ms.outline(pid), totalWords: ms.totalWords(pid) }; });
  app.post('/api/projects/:id/chapters', async (req) => {
    const b = body(req, z.object({ title: z.string().max(300).optional(), after: id.nullable().optional() }));
    return ms.addChapter(params(req, P).id, b.title, b.after);
  });
  app.post('/api/projects/:id/chapters/order', async (req) => {
    ms.reorderChapters(params(req, P).id, body(req, z.object({ order: z.array(id) })).order); return { ok: true };
  });
  app.patch('/api/chapters/:id', async (req) => {
    const b = body(req, z.object({ title: z.string().max(300), expectVersion: z.number().int().optional() }));
    return ms.renameChapter(params(req, P).id, b.title, b.expectVersion);
  });
  app.put('/api/chapters/:id/part', async (req) => ms.setPart(params(req, P).id, body(req, z.object({ title: z.string().max(200) })).title));
  app.delete('/api/chapters/:id', async (req) => { ms.deleteChapter(params(req, P).id); return { deleted: true }; });
  app.post('/api/chapters/:id/restore', async (req) => { ms.restoreChapter(params(req, P).id); return { restored: true }; });
  app.post('/api/chapters/:id/scenes', async (req) => {
    const b = body(req, z.object({ title: z.string().max(300).optional(), text: z.string().max(20_000_000).optional(), doc: doc.optional(), afterSceneId: id.nullable().optional(), status: z.string().max(40).optional() }));
    return ms.addScene(params(req, P).id, b);
  });
  // ----- Remind me: answers beside the page -----
  const remind = new Remind(store, brain, ms, structure, continuity, ripple);
  const RT = z.object({ id, topic: z.enum(['menu', 'characters', 'voice', 'storylines', 'knows', 'decided', 'promises', 'next', 'beat', 'beats', 'scene', 'names', 'when']) });
  app.get('/api/scenes/:id/remind/:topic', async (req) => {
    const p = params(req, RT); const q = query(req, z.object({ q: z.string().max(200).optional(), beat: id.optional() }));
    const pid = ms.scene(p.id).project_id as string;
    switch (p.topic) {
      case 'menu': return remind.menu(p.id);
      case 'characters': return remind.characters(pid);
      case 'voice': return remind.voice(p.id);
      case 'storylines': return remind.storylines(p.id);
      case 'knows': return remind.knows(p.id);
      case 'decided': return remind.decided(pid, q.q ?? '');
      case 'promises': return remind.promises(p.id);
      case 'next': return remind.next(p.id);
      case 'beats': return remind.beats(pid);
      case 'scene': return remind.scene(p.id);
      // Who Goes by What Name?: every other name a character goes by, who uses it, and how.
      case 'names': return brain.elements(pid, { kind: 'character' }).map((c) => ({ id: c.id as string, title: c.title as string, names: brain.alsoCalled(c.id as string) })).sort((a, b) => b.names.length - a.names.length || a.title.localeCompare(b.title));
      // When Is This?: this scene's place on the story clock, and how old everyone in it is.
      case 'when': {
        const sc = ms.scene(p.id); const plan = sc.plan_element_id as string | null;
        const v = (f: string) => { if (!plan) return null; const x = brain.field(plan, f); const y = x.current?.value ?? x.latest?.value; return y == null || y === '' ? null : String(y); };
        const world = brain.elements(pid, { kind: 'storyworld' })[0];
        const w = (f: string) => { if (!world) return null; const x = brain.field(world.id as string, f); const y = x.current?.value ?? x.latest?.value; return y == null || y === '' ? null : String(y); };
        return { scene: sc.title as string, planned: !!plan, day: v('story_day'), date: v('story_date'), year: v('story_year'), timeOfDay: v('time_of_day'), season: v('season'), era: w('era'), clock: w('day_counter'), ages: svc.storytime.agesInScene(p.id).people };
      }
      case 'beat': { const b = q.beat ?? remind.menu(p.id).beat?.id; if (!b) throw new NotFoundError('beat'); return remind.beat(pid, b); }
    }
  });
  app.post('/api/scenes/:id/split-chapter', async (req) => {
    const b = body(req, z.object({ before: doc, after: doc, expectVersion: z.number().int() }));
    return ms.splitChapter(params(req, P).id, b);
  });
  app.get('/api/scenes/:id', async (req) => ms.scene(params(req, P).id));
  app.patch('/api/scenes/:id', async (req) => {
    const b = body(req, z.object({ title: z.string().max(300).optional(), status: z.string().max(40).optional(), povElementId: id.nullable().optional(), planElementId: id.nullable().optional(), confirmed: z.boolean().optional(), reserved: z.string().max(120).nullable().optional(), notes: z.string().max(200_000).optional(), cafeMood: z.string().max(40).nullable().optional(), expectVersion: z.number().int().optional() }));
    // Joining a scene to a card from the plan: the scene's own empty plan card, made automatically, goes to Deleted.
    const before = ms.scene(params(req, P).id);
    const old = before.plan_element_id as string | null;
    const out = ms.updateSceneMeta(params(req, P).id, b, b.expectVersion);
    if (b.planElementId && old && old !== b.planElementId) {
      const used = store.db.prepare('SELECT COUNT(*) AS n FROM statements WHERE element_id=? AND deleted_at IS NULL').get(old) as { n: number };
      const el = store.get('elements', old);
      if (el && el.kind === 'scene_plan' && !el.deleted_at && used.n === 0) try { brain.deleteElement(old); } catch { /* it stays; nothing is lost */ }
    }
    return out;
  });
  app.put('/api/scenes/:id/prose', async (req) => {
    const b = body(req, z.object({ doc, expectVersion: z.number().int(), reason: z.string().max(200).optional(), pasted: z.number().int().min(0).max(10_000_000).optional() }));
    return ms.saveScene(params(req, P).id, b);
  });
  app.put('/api/scenes/:id/autosave', async (req) => {
    const b = body(req, z.object({ doc, baseVersion: z.number().int() }));
    return ms.autosave(params(req, P).id, b.doc, b.baseVersion);
  });
  app.get('/api/scenes/:id/recovery', async (req) => ms.recoveryDoc(params(req, P).id));
  app.delete('/api/scenes/:id/recovery', async (req) => { ms.clearAutosave(params(req, P).id); return { cleared: true }; });
  app.get('/api/projects/:id/recoveries', async (req) => ms.pendingRecoveries(params(req, P).id));
  app.post('/api/scenes/:id/move', async (req) => {
    const b = body(req, z.object({ chapterId: id, index: z.number().int().min(0) }));
    ms.moveScene(params(req, P).id, b.chapterId, b.index); return { moved: true };
  });
  app.delete('/api/scenes/:id', async (req) => { ms.deleteScene(params(req, P).id); return { deleted: true }; });
  app.post('/api/scenes/:id/restore', async (req) => { ms.restoreScene(params(req, P).id); return { restored: true }; });
  app.get('/api/scenes/:id/revisions', async (req) => ms.revisions(params(req, P).id));
  app.get('/api/revisions/:id', async (req) => ms.revision(params(req, P).id));
  app.post('/api/scenes/:id/revisions/:rid/restore', async (req) => {
    const p = params(req, z.object({ id, rid: id }));
    return ms.restoreRevision(p.id, p.rid);
  });

  // ----- find and replace in her pages: a preview first, then only what she ticked -----
  const replaceIn = z.object({ find: z.string().min(1).max(500), replace: z.string().max(2000), matchCase: z.boolean().optional(), wholeWords: z.boolean().optional() });
  app.post('/api/projects/:id/replace/preview', async (req) => ms.replacePreview(params(req, P).id, body(req, replaceIn)));
  app.post('/api/projects/:id/replace', async (req) => {
    const b = body(req, replaceIn.extend({ picks: z.array(z.object({ sceneId: id, version: z.number().int(), matches: z.array(z.number().int().min(0)).max(100_000) })).max(10_000) }));
    return ms.replaceInPages(params(req, P).id, b, b.picks);
  });

  // ----- writing state, trail, sessions -----
  app.get('/api/projects/:id/writing-state', async (req) => { const pid = params(req, P).id; brain.project(pid); return { state: ms.writingState(pid), trail: ms.openTrail(pid), recoveries: ms.pendingRecoveries(pid) }; });
  app.put('/api/projects/:id/writing-state', async (req) => {
    const b = body(req, z.object({ sceneId: id.nullable().optional(), cursor: z.unknown().optional(), view: z.unknown().optional() }));
    ms.setWritingState(params(req, P).id, b); return { ok: true };
  });
  app.post('/api/projects/:id/trail', async (req) => {
    const b = body(req, z.object({ from: z.unknown(), to: z.unknown(), reason: z.string().max(2000).optional() }));
    return ms.leave(params(req, P).id, b.from, b.to, b.reason);
  });
  app.post('/api/projects/:id/trail/return', async (req) => { ms.returnFromTrail(params(req, P).id); return { ok: true }; });
  app.post('/api/projects/:id/sessions/start', async (req) => { const pid = params(req, P).id; brain.project(pid); return ms.startSession(pid); });
  app.post('/api/projects/:id/sessions/end', async (req) => ms.endSession(params(req, P).id, body(req, z.object({ note: z.string().max(5000).optional() })).note));
  app.get('/api/projects/:id/sessions', async (req) => ms.sessions(params(req, P).id));

  // ----- writing desk -----
  app.get('/api/scenes/:id/context', async (req) => desk.sceneContext(params(req, P).id));
  // The scene's own card, made on first use, so a conversation can be about this scene.
  app.post('/api/scenes/:id/card', async (req) => ({ id: desk.ensurePlan(params(req, P).id) }));
  app.post('/api/scenes/:id/plan', async (req) => {
    const b = body(req, z.object({ field: z.string().max(40), value: z.string().min(1).max(200_000), status: z.enum(['established', 'developing', 'unanswered']).optional() }));
    return desk.setPlanField(params(req, P).id, b.field, b.value, b.status);
  });
  app.post('/api/scenes/:id/capture', async (req) => {
    const b = body(req, z.object({ text: z.string().max(2_000_000), kind: z.enum(['thought', 'question', 'idea']).optional(), urgency: z.enum(['now', 'later']).optional() }));
    return desk.captureForScene(params(req, P).id, b.text, b);
  });
  // ----- New on your pages: what is on the page and in no record yet -----
  app.get('/api/projects/:id/found', async (req) => {
    const q = query(req, z.object({ scene: id.optional(), chapter: id.optional(), since: z.literal('1').optional() }));
    const pid = params(req, P).id; brain.project(pid);
    return svc.found.report(pid, { scene: q.scene, chapter: q.chapter, since: q.since === '1' });
  });
  app.post('/api/projects/:id/found/not-a-name', async (req) => svc.found.notAName(params(req, P).id, body(req, z.object({ name: z.string().min(1).max(120) })).name));
  // The Sounding Board's part: it reads the new pages and offers what is new, as suggestions that wait for her.
  // The Café: music for the mood of the scene. Its settings are the writer's, kept for all her novels.
  const mood = z.object({ name: z.string().min(1).max(40), feel: z.enum(['mix', 'moody', 'light', 'tense', 'tender', 'joyful', 'mysterious', 'wistful', 'hopeful', 'dreamy', 'somber']), folder: z.string().max(1000), playlist: z.string().max(1000), genres: z.array(z.string().max(60)).max(40).default([]) });
  app.get('/api/cafe', async () => svc.cafe.get());
  app.put('/api/cafe', async (req) => svc.cafe.set(body(req, z.object({ on: z.boolean().optional(), source: z.enum(['builtin', 'mine', 'streaming', 'none']).optional(), volume: z.number().min(0).max(1).optional(), moods: z.array(mood).min(1).max(30).optional(), genres: z.array(z.string().max(60)).max(200).optional(), service: z.enum(['amazon', 'spotify', 'apple', 'youtube']).optional(), words: z.boolean().optional() }))));
  app.get('/api/cafe/tracks', async (req) => svc.cafe.tracks(String((req.query as Record<string, string>).mood ?? '')));
  app.get('/api/cafe/track', async (req, reply) => {
    const q = req.query as Record<string, string>;
    const f = svc.cafe.file(String(q.mood ?? ''), Number(q.n ?? -1));
    return reply.type(f.type).header('cache-control', 'no-store').send(createReadStream(f.path));
  });
  app.post(onlyAi('/api/projects/:id/cafe/suggest'), async (req) => {
    const b = body(req, z.object({ mood: z.string().min(1).max(40), exclude: z.array(z.string().max(300)).max(100).optional() }));
    const pid = params(req, P).id; brain.project(pid);
    return svc.cafe.suggest(pid, b.mood, b.exclude ?? []);
  });
  app.post(onlyAi('/api/projects/:id/found/read'), async (req) => {
    const b = body(req, z.object({ scene: id.optional(), chapter: id.optional(), since: z.boolean().optional(), again: z.boolean().optional() }));
    return svc.pages.read(params(req, P).id, b);
  });
  app.get(onlyAi('/api/projects/:id/found/waiting'), async (req) => { const pid = params(req, P).id; brain.project(pid); return svc.pages.waiting(pid); });
  app.put(onlyAi('/api/chapters/:id/narrator'), async (req) => svc.pages.setNarrator(params(req, P).id, body(req, z.object({ povElementId: id.nullable(), person: z.string().max(40).nullable().optional() }))));
  app.get('/api/elements/:id/also-called', async (req) => brain.alsoCalled(params(req, P).id));
  app.put('/api/elements/:id/also-called', async (req) => brain.setAlsoCalled(params(req, P).id, body(req, z.object({ list: z.array(z.object({ name: z.string().max(120), whoId: id.nullable().optional(), who: z.string().max(120).optional(), how: z.string().max(300).optional() })).max(100) })).list.map((x) => ({ name: x.name, whoId: x.whoId ?? null, who: x.who ?? '', how: x.how ?? '' }))));
  app.post('/api/projects/:id/found/seen', async (req) => svc.found.seen(params(req, P).id));
  // A publication's next thing to write comes from its issues, unless she wrote her own.
  const nextAction = (pid: string) => { const a = desk.nextWritingAction(pid); return a.source !== 'author' && press.kind(pid) === 'publication' ? press.nextPiece(pid) : a; };
  app.get('/api/projects/:id/where-was-i', async (req) => { const pid = params(req, P).id; const w = desk.whereWasI(pid); return { ...w, nextAction: nextAction(pid) }; });
  app.get('/api/projects/:id/next-action', async (req) => nextAction(params(req, P).id));
  app.get('/api/scenes/:id/ages', async (req) => svc.storytime.agesInScene(params(req, P).id));
  app.get('/api/elements/:id/across-time', async (req) => svc.storytime.character(params(req, P).id));
  app.get('/api/projects/:id/reader-map', async (req) => { const pid = params(req, P).id; brain.project(pid); return svc.storytime.readerMap(pid); });
  app.get('/api/projects/:id/soundtrack', async (req) => { const pid = params(req, P).id; brain.project(pid); return svc.storytime.soundtrack(pid); });
  app.post('/api/projects/:id/ask-all', async (req) => { const pid = params(req, P).id; brain.project(pid); const b = body(req, z.object({ question: z.string().min(1).max(300), ids: z.array(id).max(200).default([]) })); return svc.storytime.askAll(pid, b.question, b.ids); });
  app.get('/api/interview-sets', async (req) => QUESTION_SETS[query(req, z.object({ kind: z.string().max(60).optional() })).kind ?? 'character'] ?? []);
  app.post('/api/elements/:id/interview', async (req) => svc.storytime.addInterview(params(req, P).id, body(req, z.object({ set: z.string().max(40).optional(), question: z.string().max(300).optional() }))));
  app.post('/api/projects/:id/seed', async (req) => {
    const t = z.string().max(2000).optional();
    return svc.setup.plantSeed(params(req, P).id, body(req, z.object({ name: z.string().max(80).optional(), who: t, want: t, obstacle: t, stakes: t, ending: t })));
  });
  app.post('/api/projects/:id/seed/skip', async (req) => { svc.setup.skipSeed(params(req, P).id); return { skipped: true }; });
  app.get('/api/projects/:id/this-week', async (req) => desk.thisWeek(params(req, P).id));
  // The wall display: a few big numbers, read from across the room. Counts only; none of her words.
  app.get('/api/projects/:id/wall', async (req) => {
    const pid = params(req, P).id; const proj = brain.project(pid);
    const tz = z.object({ tz: z.string().max(64).optional() }).parse(req.query ?? {}).tz;
    const pr = svc.progress.progress(pid, { tz });
    const daily = svc.progress.dailyWords(pid, tz);
    const inInk = (store.db.prepare("SELECT COUNT(*) AS n FROM statements s JOIN elements e ON e.id=s.element_id WHERE s.project_id=? AND s.status='established' AND s.speaker_kind IN ('author','source') AND s.deleted_at IS NULL AND e.deleted_at IS NULL").get(pid) as { n: number }).n;
    const next = nextAction(pid);
    return { title: proj.title, today: pr.todayWords, yesterday: daily.get(addDays(pr.today, -1)) ?? 0, streak: pr.streak, inInk, bookWords: pr.bookWords, targetWords: pr.targetWords, push: pr.push, pushTotal: pr.total, daysLeft: pr.daysLeft, pushStatus: pr.status, next: next ? next.text : null };
  });
  app.get('/api/projects/:id/progress', async (req) => {
    const pid = params(req, P).id; brain.project(pid);
    const tz = z.object({ tz: z.string().max(64).optional() }).parse(req.query ?? {}).tz;
    return svc.progress.progress(pid, { tz });
  });
  // The stakes, scene by scene, in story order: read as one line in The Living Mosaic.
  app.get('/api/projects/:id/stakes', async (req) => {
    const pid = params(req, P).id; brain.project(pid);
    const val = (eid: string, f: string) => { const v = brain.field(eid, f); const x = v.current ?? v.latest; return typeof x?.value === 'string' ? x.value : ''; };
    const ordered = structure.plannedOrder(pid);
    const seen = new Set(ordered.map((c) => c.id));
    const rest = brain.elements(pid, { kind: 'scene_plan' }).filter((c) => !seen.has(c.id as string)).map((c) => ({ id: c.id as string, title: c.title as string, beat: null }));
    return [...ordered.map((c) => ({ id: c.id, title: c.title, beat: c.beat ?? null })), ...rest].map((c) => ({ ...c, stake: val(c.id, 'stake'), start: val(c.id, 'value_start'), end: val(c.id, 'value_end') }));
  });
  // Scene and sequel as they form: every scene card in story order, grouped by act and beat, with which of
  // Swain's three parts each already has. Nothing judged: a card with no parts yet is simply still forming.
  app.get('/api/projects/:id/units', async (req) => {
    const pid = params(req, P).id; brain.project(pid);
    const val = (eid: string, f: string) => { try { const v = brain.field(eid, f); const x = v.current ?? v.latest; return typeof x?.value === 'string' ? x.value.trim() : ''; } catch { return ''; } };
    const beats = structure.beats(pid);
    const actOf = new Map<string, string>(beats.map((b) => [b.element.id as string, String(b.act ?? '')]));
    const parentOf = new Map<string, string | null>(beats.map((b) => [b.element.id as string, (b.element.parent_id as string | null) ?? null]));
    const ACTS: Record<string, string> = { I: 'Act One', IIA: 'Act Two, First Half', IIB: 'Act Two, Second Half', III: 'Act Three' };
    const cards = structure.plannedOrder(pid).map((c) => {
      const goal = val(c.id, 'objective'), conflict = val(c.id, 'conflict'), disaster = val(c.id, 'outcome');
      const reaction = val(c.id, 'reaction'), dilemma = val(c.id, 'dilemma'), decision = val(c.id, 'decision');
      const said = val(c.id, 'scene_kind').toLowerCase();
      const kind = /sequel/.test(said) ? 'sequel' : /scene/.test(said) ? 'scene' : (reaction || dilemma || decision) && !(goal || conflict || disaster) ? 'sequel' : (goal || conflict || disaster) ? 'scene' : null;
      const parts = kind === 'sequel' ? [['Reaction', !!reaction], ['Dilemma', !!dilemma], ['Decision', !!decision]] : [['Goal', !!goal], ['Conflict', !!conflict], ['Disaster', !!disaster]];
      const top = c.beatId ? (parentOf.get(c.beatId) ?? c.beatId) : null;
      return { id: c.id, title: c.title, beat: c.beat, act: c.beatId ? actOf.get(c.beatId) ?? actOf.get(top ?? '') ?? '' : '', kind, parts: parts.map(([name, has]) => ({ name, has })), written: c.words > 0 };
    });
    const acts = Object.entries(ACTS).map(([k, name]) => ({ name, cards: cards.filter((c) => c.act === k) })).filter((a) => a.cards.length);
    const loose = cards.filter((c) => !ACTS[c.act]);
    return { acts: loose.length ? [...acts, { name: 'Not on a Beat Yet', cards: loose }] : acts };
  });
  // Grow Your Story: the Snowflake Method's steps, landing where each belongs.
  const grow = new Grow(brain, continuity, svc.setup);
  app.get('/api/projects/:id/grow', async (req) => { const pid = params(req, P).id; brain.project(pid); return grow.state(pid); });
  app.post('/api/projects/:id/grow', async (req) => {
    const pid = params(req, P).id; brain.project(pid);
    const b = body(req, z.object({ world: z.enum(['logline', 'paragraph', 'synopsis_page', 'synopsis_long']).optional(), elementId: id.optional(), field: z.string().max(40).optional(), text: z.string().max(200_000) }));
    grow.write(pid, { world: b.world, elementId: b.elementId, field: b.field }, b.text);
    return grow.state(pid);
  });
  // Scene Ideas: before they are plans, each with its purpose.
  const ideas = new SceneIdeas(store, brain);
  app.get('/api/projects/:id/scene-ideas', async (req) => { const pid = params(req, P).id; brain.project(pid); return { ideas: ideas.list(pid), purposes: PURPOSES }; });
  app.post('/api/projects/:id/scene-ideas', async (req) => {
    const pid = params(req, P).id; brain.project(pid);
    const b = body(req, z.object({ text: z.string().max(20_000), purpose: z.enum(['becoming', 'brainstorming', 'undecided', 'set_aside']).optional() }));
    return ideas.add(pid, b.text, b.purpose);
  });
  app.post('/api/scene-ideas/:id/card', async (req) => ideas.toCard(params(req, P).id));
  // The Scratch Pad: dated pages to think on beside the manuscript.
  app.get('/api/projects/:id/pad', async (req) => { const pid = params(req, P).id; brain.project(pid); return pad.list(pid); });
  app.post('/api/projects/:id/pad', async (req) => {
    const pid = params(req, P).id; brain.project(pid);
    const b = body(req, z.object({ body: z.string().max(200_000).optional(), kind: z.enum(['note', 'checkin']).optional() }));
    return pad.add(pid, b.body ?? '', b.kind ?? 'note');
  });
  // My Pad for Every Book: the writer's own pad, kept for the whole library.
  app.get('/api/pad/library', async () => pad.libraryList());
  app.post('/api/pad/library', async (req) => pad.libraryAdd(body(req, z.object({ body: z.string().max(200_000).optional() })).body ?? ''));
  app.patch('/api/pad/library/:lid', async (req) => pad.libraryWrite(String((req.params as Record<string, string>).lid), body(req, z.object({ body: z.string().max(200_000) })).body));
  app.delete('/api/pad/library/:lid', async (req) => { pad.libraryRemove(String((req.params as Record<string, string>).lid)); return { ok: true }; });
  app.patch('/api/pad/:id', async (req) => pad.write(params(req, P).id, body(req, z.object({ body: z.string().max(200_000) })).body));
  app.delete('/api/pad/:id', async (req) => { pad.remove(params(req, P).id); return { ok: true }; });
  // ----- the Research Room -----
  const research = new Research(store, brain);
  app.get('/api/research/prefs', async () => research.prefs());
  app.put('/api/research/prefs', async (req) => research.setPrefs(body(req, z.object({ engine: z.string().max(40).nullable().optional(), ownEngine: z.string().max(300).optional(), allowed: z.array(z.string().max(200)).max(500).optional() }))));
  app.get('/api/research/search-url', async (req) => ({ url: research.searchUrl(z.object({ q: z.string().min(1).max(500) }).parse(req.query ?? {}).q) }));
  app.get('/api/projects/:id/trusted-sources', async (req) => research.sources(params(req, P).id));
  app.post('/api/projects/:id/trusted-sources', async (req) => research.addSource(body(req, z.object({ name: z.string().max(120), url: z.string().max(600), why: z.string().max(600).optional() })), params(req, P).id));
  app.patch('/api/trusted-sources/:sid', async (req) => { research.updateSource(z.object({ sid: z.string().max(60) }).parse(req.params).sid, body(req, z.object({ name: z.string().max(120).optional(), why: z.string().max(600).optional() }))); return { ok: true }; });
  app.delete('/api/trusted-sources/:sid', async (req) => { research.removeSource(z.object({ sid: z.string().max(60) }).parse(req.params).sid); return { ok: true }; });
  app.put('/api/projects/:id/trusted-sources/:sid/pin', async (req) => { const q = z.object({ id, sid: z.string().max(60) }).parse(req.params); return research.pin(q.id, q.sid, body(req, z.object({ on: z.boolean() })).on); });
  app.post('/api/projects/:id/clips', async (req) => research.clip(params(req, P).id, body(req, z.object({ text: z.string().max(20_000), title: z.string().max(300), url: z.string().max(2000), note: z.string().max(2000).optional(), tieTo: id.nullable().optional() }))));
  // ----- the Dictionary and Thesaurus, and the writer's own word tools -----
  const WT = z.object({ first: z.enum(['wordnet', 'wiktionary']), online: z.boolean(), sites: z.array(z.object({ name: z.string().min(1).max(60), url: z.string().max(300).regex(/^https?:\/\/\S*\{word\}\S*$/) })).max(12) });
  const wordTools = () => { const r = store.db.prepare("SELECT value_json FROM settings WHERE key='word_tools'").get() as { value_json: string } | undefined; const d = { first: 'wordnet', online: false, sites: [] }; try { return r ? { ...d, ...JSON.parse(r.value_json) } : d; } catch { return d; } };
  app.get('/api/word-tools', async () => wordTools());
  app.put('/api/word-tools', async (req) => { const b = body(req, WT); store.db.prepare("INSERT INTO settings(key,value_json) VALUES ('word_tools',?) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json").run(JSON.stringify(b)); return b; });
  app.get('/api/words/look-up', async (req) => {
    const q = z.object({ word: z.string().min(1).max(80), source: z.enum(['wordnet', 'wiktionary']).optional() }).parse(req.query ?? {});
    if (q.source === 'wiktionary') { if (!wordTools().online) throw new ValidationError('Wiktionary is turned off. Turn it on under Your Word Tools.'); return { source: 'wiktionary', ...(await wiktionary(q.word)) }; }
    return { source: 'wordnet', ...lookUp(q.word) };
  });
  app.get('/api/words/tip', async (req) => tipOfTongue(z.object({ q: z.string().min(1).max(200) }).parse(req.query ?? {}).q));
  app.get('/api/projects/:id/companions', async (req) => companions.get(params(req, P).id));
  app.post('/api/projects/:id/companions', async (req) => companions.join(params(req, P).id, body(req, z.object({ otherId: id })).otherId));
  app.delete('/api/projects/:id/companions', async (req) => companions.leave(params(req, P).id));
  app.post('/api/projects/:id/shared-events', async (req) => companions.addEvent(params(req, P).id, body(req, z.object({ title: z.string().max(200), when: z.string().max(120).optional() }))));
  app.patch('/api/projects/:id/shared-events/:eid', async (req) => { const q = params(req, z.object({ id, eid: id })); return companions.updateEvent(q.id, q.eid, body(req, z.object({ title: z.string().max(200).optional(), when: z.string().max(120).optional(), telling: z.object({ mode: z.enum(['tells', 'hides', 'absent', '']), where: z.string().max(600), toldWhen: z.string().max(120).optional(), who: z.string().max(400).optional() }).optional() }))); });
  app.delete('/api/projects/:id/shared-events/:eid', async (req) => { const q = params(req, z.object({ id, eid: id })); return companions.removeEvent(q.id, q.eid); });
  app.get('/api/projects/:id/mood', async (req) => { const pid = params(req, P).id; brain.project(pid); return moodBoard.list(pid, z.object({ element: id.optional() }).parse(req.query ?? {}).element); });
  app.post('/api/projects/:id/mood', async (req) => { const pid = params(req, P).id; brain.project(pid); return moodBoard.add(pid, body(req, z.object({ kind: z.enum(['picture', 'link']), title: z.string().max(200).optional(), url: z.string().max(2000).optional(), data: z.string().max(5_000_000).optional(), elementId: id.nullable().optional() }))); });
  app.patch('/api/mood/:id', async (req) => moodBoard.update(params(req, P).id, body(req, z.object({ title: z.string().max(200).optional(), elementId: id.nullable().optional() }))));
  app.delete('/api/mood/:id', async (req) => { moodBoard.remove(params(req, P).id); return { ok: true }; });
  app.get('/api/projects/:id/pad/marks', async (req) => { const pid = params(req, P).id; brain.project(pid); return pad.marks(pid); });
  app.post('/api/projects/:id/pad/marks', async (req) => {
    const pid = params(req, P).id; brain.project(pid);
    const b = body(req, z.object({ entryId: id.nullable().optional(), kind: z.enum(['task', 'label']), text: z.string().max(2000), label: z.string().max(200).optional(), due: z.string().max(10).nullable().optional() }));
    return pad.mark(pid, b);
  });
  app.patch('/api/pad/marks/:id', async (req) => pad.updateMark(params(req, P).id, body(req, z.object({ done: z.boolean().optional(), due: z.string().max(10).nullable().optional(), text: z.string().max(2000).optional() }))));
  app.delete('/api/pad/marks/:id', async (req) => { pad.removeMark(params(req, P).id); return { ok: true }; });
  app.get('/api/projects/:id/pad/due', async (req) => {
    const pid = params(req, P).id; brain.project(pid);
    const q = z.object({ day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).parse(req.query ?? {});
    return pad.dueBy(pid, q.day);
  });
  app.get('/api/projects/:id/mosaic', async (req) => {
    const pid = params(req, P).id; brain.project(pid);
    const tz = z.object({ tz: z.string().max(64).optional() }).parse(req.query ?? {}).tz;
    return mosaicOf(svc.store, svc.ms, pid, { tz });
  });
  app.get('/api/projects/:id/shelves', async (req) => {
    const pid = params(req, P).id; brain.project(pid);
    const tz = z.object({ tz: z.string().max(64).optional() }).parse(req.query ?? {}).tz;
    return svc.progress.shelves(pid, { tz });
  });
  app.get('/api/projects/:id/coach', async (req) => {
    const pid = params(req, P).id; brain.project(pid);
    const q = z.object({ tz: z.string().max(64).optional(), wpm: z.coerce.number().min(0).max(200).optional() }).parse(req.query ?? {});
    return svc.coach.today(pid, { tz: q.tz, wpm: q.wpm ?? null });
  });
  app.get('/api/projects/:id/coach/own-notes', async (req) => { const pid = params(req, P).id; brain.project(pid); return { notes: svc.coach.ownNotes(pid) }; });
  app.put('/api/projects/:id/coach/own-notes', async (req) => {
    const pid = params(req, P).id; brain.project(pid);
    const b = body(req, z.object({ notes: z.array(z.string().max(500)).max(200) }));
    return { notes: svc.coach.setOwnNotes(pid, b.notes) };
  });
  app.get('/api/projects/:id/words-since', async (req) => {
    const pid = params(req, P).id; brain.project(pid);
    const at = z.object({ at: z.string().datetime() }).parse(req.query ?? {}).at;
    return { words: svc.progress.wordsSince(pid, new Date(at).toISOString()) };
  });
  // Suggestions that arrived inside her planning documents ("Here's a suggestion"): they wait beside the Sounding Board's.
  app.get('/api/projects/:id/proposed-facts', async (req) => {
    const pid = params(req, P).id; brain.project(pid);
    return store.db.prepare(
      `SELECT s.id, s.element_id, s.field, s.value_json, s.speaker_name, s.made_at, e.title AS element_title, e.kind AS element_kind
       FROM statements s JOIN elements e ON e.id = s.element_id
       WHERE s.project_id = ? AND s.status = 'proposed' AND s.deleted_at IS NULL AND s.superseded_by_id IS NULL AND e.deleted_at IS NULL
       ORDER BY e.kind, e.title, s.made_at`,
    ).all(pid).map((r: any) => ({ ...r, value: JSON.parse(r.value_json) }));
  });
  app.get('/api/projects/:id/planned-order', async (req) => { const pid = params(req, P).id; brain.project(pid); return structure.plannedOrder(pid); });
  app.get('/api/projects/:id/later', async (req) => { const pid = params(req, P).id; brain.project(pid); return ms.laterNotes(pid); });
  // A day she sets herself: a lighter day, a rest day (0), or a bigger one. null clears it.
  app.put('/api/projects/:id/day-goal', async (req) => {
    const b = body(req, z.object({ day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), words: z.number().int().min(0).max(100_000).nullable() }));
    const pid = params(req, P).id;
    const cur = brain.settings(pid) as { dayGoals: Record<string, number> };
    const dayGoals = { ...cur.dayGoals };
    if (b.words == null) delete dayGoals[b.day]; else dayGoals[b.day] = b.words;
    return brain.updateSettings(pid, { dayGoals });
  });
  app.get('/api/projects/:id/trail', async (req) => { const pid = params(req, P).id; brain.project(pid); return ms.trail(pid); });
  app.post('/api/trail/:id/resolve', async (req) => {
    const b = body(req, z.object({ resolved: z.boolean(), outcome: z.string().max(2000).optional() }));
    ms.resolveTrail(params(req, P).id, b.resolved, b.outcome); return { ok: true };
  });

  // ----- story brain -----
  app.get('/api/projects/:id/kinds', async (req) => brain.kinds(params(req, P).id));
  app.post('/api/projects/:id/kinds', async (req) => brain.defineKind(params(req, P).id, body(req, z.object({ label: z.string().max(80), plural: z.string().max(80).optional(), description: z.string().max(2000).optional() }))));
  app.get('/api/projects/:id/fields', async (req) => brain.fieldsFor(params(req, P).id, query(req, z.object({ kind: z.string().max(60) })).kind));
  app.post('/api/projects/:id/fields', async (req) => brain.defineField(params(req, P).id, body(req, z.object({ kind: z.string().max(60), label: z.string().max(80), group: z.string().max(80).optional(), prompt: z.string().max(1000).optional(), multi: z.boolean().optional(), private: z.boolean().optional() }))));
  app.post('/api/elements/:id/own-fields', async (req) => brain.defineOwnField(params(req, P).id, body(req, z.object({ label: z.string().max(80), multi: z.boolean().optional(), prompt: z.string().max(1000).optional() }))));
  app.delete('/api/fields/:id', async (req) => { brain.removeField(params(req, P).id); return { removed: true }; });
  app.get('/api/elements/:id/page', async (req) => brain.elementPage(params(req, P).id));
  app.get('/api/projects/:id/open-decisions', async (req) => brain.openDecisions(params(req, P).id));
  app.get('/api/projects/:id/choice', async (req) => {
    const q = z.object({ element: id, field: z.string().min(1).max(80) }).parse(req.query);
    return brain.choiceDetail(params(req, P).id, q.element, q.field);
  });
  // Bring records from another novel on her shelf, one by one, as one step she can undo.
  app.get('/api/projects/:id/bring', async (req) => { const q = query(req, z.object({ from: id, kind: z.string().max(60) })); return brain.bringable(params(req, P).id, q.from, q.kind); });
  app.post('/api/projects/:id/bring', async (req) => { const b = body(req, z.object({ from: id, ids: z.array(id).min(1).max(500) })); return brain.bring(params(req, P).id, b.from, b.ids); });
  app.get('/api/projects/:id/summaries', async (req) => brain.kindSummaries(params(req, P).id, query(req, z.object({ kind: z.string().max(60) })).kind));
  app.get('/api/projects/:id/proposals', async (req) => { const pid = params(req, P).id; brain.project(pid); return brain.proposals(pid, query(req, z.object({ status: z.enum(['pending', 'accepted', 'rejected', 'deferred']).optional() })).status); });
  app.post('/api/projects/:id/proposals', async (req) => {
    const b = body(req, z.object({ origin: z.string().max(80), kind: z.enum(['statement', 'element', 'link']), target: json, after: z.unknown(), before: z.unknown().optional(), rationale: z.string().max(10_000).optional(), conversationId: id.nullable().optional(), turnId: id.nullable().optional() }));
    return brain.propose(params(req, P).id, b);
  });
  app.post('/api/proposals/:id/accept', async (req) => brain.acceptProposal(params(req, P).id, body(req, z.object({ status: z.enum(['established', 'developing']).optional(), value: z.unknown().optional() }))));
  app.post('/api/proposals/:id/plan', async (req) => brain.answerPlanDifference(params(req, P).id, body(req, z.object({ answer: z.enum(['update', 'keep', 'unsure']) })).answer));
  app.post('/api/proposals/:id/decide', async (req) => brain.decideProposal(params(req, P).id, body(req, z.object({ status: z.enum(['rejected', 'deferred', 'pending']) })).status));

  // ----- structure, Narrative Zoom, the Ripple Effect -----
  app.post('/api/projects/:id/structure/save-the-cat', async (req) => structure.applySaveTheCat(params(req, P).id).length);
  app.get('/api/projects/:id/landmarks', async (req) => structure.landmarks(params(req, P).id));
  app.get('/api/projects/:id/board', async (req) => structure.board(params(req, P).id));
  app.get('/api/projects/:id/strip', async (req) => structure.strip(params(req, P).id, query(req, z.object({ scene: id.optional() })).scene ?? null));
  app.get('/api/beats/:id', async (req) => structure.beatDetail(params(req, P).id));
  app.get('/api/projects/:id/structure-questions', async (req) => structure.questions(params(req, P).id, query(req, z.object({ profile: z.string().max(60).optional() })).profile));
  app.post('/api/projects/:id/cards', async (req) => structure.addCard(params(req, P).id, body(req, z.object({ title: z.string().min(1).max(300), beatId: id.nullable().optional(), mode: z.enum(['decide', 'candidate']).optional() }))));
  app.post('/api/elements/:id/place', async (req) => { const b = body(req, z.object({ beatId: id, mode: z.enum(['decide', 'candidate']).optional() })); return structure.place(params(req, P).id, b.beatId, b.mode); });
  // Where a scene card stands: its idea, the beat it is placed on, and the scene written from it.
  app.get('/api/projects/:id/beat-choices', async (req) => structure.beatChoices(params(req, P).id));
  app.put('/api/elements/:id/beat', async (req) => {
    const b = body(req, z.object({ template: z.string().max(80).optional(), key: z.string().max(80).optional() }));
    return b.template && b.key ? structure.placeOnBeat(params(req, P).id, b.template, b.key) : structure.unplace(params(req, P).id);
  });
  app.get('/api/elements/:id/card-place', async (req) => {
    const el = brain.element(params(req, P).id);
    if (el.kind !== 'scene_plan') throw new NotFoundError('scene card');
    let a: any = {}; try { a = JSON.parse(String((el as any).attrs_json ?? '{}')); } catch { /* none */ }
    const idea = a.fromIdea ? store.db.prepare("SELECT id, title FROM elements WHERE id=? AND deleted_at IS NULL").get(a.fromIdea) as any : null;
    const beatId = structure.placements(el.id as string).decided?.beatId ?? null;
    const beat = beatId ? store.db.prepare("SELECT id, title, attrs_json FROM elements WHERE id=? AND deleted_at IS NULL").get(beatId) as any : null;
    let ba: any = {}; try { ba = JSON.parse(String(beat?.attrs_json ?? '{}')); } catch { /* none */ }
    const sc = store.db.prepare('SELECT s.id, s.title, s.word_count, c.title AS chapter FROM scenes s JOIN chapters c ON c.id = s.chapter_id WHERE s.plan_element_id=? AND s.deleted_at IS NULL').get(el.id) as any;
    return { idea: idea ?? null, beat: beat ? { id: beat.id, name: beat.title, template: ba.template ?? 'save_the_cat', key: ba.template_key, method: structure.registry().names[ba.template] ?? (ba.template ? ba.template : 'Save the Cat') } : null, scene: sc ? { id: sc.id, title: sc.title, words: sc.word_count, chapter: sc.chapter } : null };
  });
  app.post('/api/elements/:id/write-scene', async (req) => {
    const planId = params(req, P).id;
    const el = brain.element(planId);
    if (el.kind !== 'scene_plan') throw new NotFoundError('scene card');
    const existing = store.db.prepare('SELECT id FROM scenes WHERE plan_element_id=? AND deleted_at IS NULL').get(planId) as { id: string } | undefined;
    if (existing) return ms.scene(existing.id);
    const b = body(req, z.object({ chapterId: id.optional() }));
    const pid = el.project_id as string;
    // The new scene goes where the plan says: right after the written scene of the nearest card before
    // it in story order, or at the very start when nothing before it is written yet.
    const order = structure.plannedOrder(pid);
    const at = order.findIndex((c) => c.id === planId);
    const before = order.slice(0, Math.max(0, at)).reverse().find((c) => c.sceneId);
    let sc;
    if (!b.chapterId && before?.sceneId) {
      const prev = ms.scene(before.sceneId);
      sc = ms.addScene(prev.chapter_id as string, { title: el.title as string, afterSceneId: before.sceneId });
    } else {
      let chapterId = b.chapterId ?? (ms.outline(pid)[0]?.id as string | undefined);
      if (!chapterId) chapterId = ms.addChapter(pid).id;
      sc = ms.addScene(chapterId, { title: el.title as string });
      if (!b.chapterId) ms.moveScene(sc.id as string, chapterId, 0);
    }
    ms.updateSceneMeta(sc.id as string, { planElementId: planId });
    return ms.scene(sc.id as string);
  });
  const op = z.discriminatedUnion('type', [
    z.object({ type: z.literal('moveScene'), sceneId: id, chapterId: id, index: z.number().int().min(0) }),
    z.object({ type: z.literal('moveCard'), planId: id, beatId: id.nullable(), beforePlanId: id.nullable().optional() }),
    z.object({ type: z.literal('moveElement'), elementId: id, fromPlanId: id, toPlanId: id }),
  ]);
  app.post('/api/projects/:id/ripple/preview', async (req) => ripple.preview(params(req, P).id, body(req, z.object({ op })).op));
  app.post('/api/projects/:id/ripple/commit', async (req) => ripple.commit(params(req, P).id, body(req, z.object({ op })).op));
  app.get('/api/projects/:id/ripple/current', async (req) => ripple.current(params(req, P).id));
  app.get('/api/projects/:id/alternates', async (req) => ripple.alternates(params(req, P).id));
  app.post('/api/projects/:id/alternates', async (req) => { const b = body(req, z.object({ name: z.string().max(200), ops: z.array(op).min(1).max(50), note: z.string().max(5000).optional() })); return ripple.saveAlternate(params(req, P).id, b.name, b.ops, b.note); });
  app.get('/api/alternates/:id/compare', async (req) => ripple.compareAlternate(params(req, P).id));
  app.post('/api/alternates/:id/adopt', async (req) => ripple.adoptAlternate(params(req, P).id));
  app.delete('/api/alternates/:id', async (req) => { ripple.discardAlternate(params(req, P).id); return { discarded: true }; });
  const node = z.discriminatedUnion('level', [
    z.object({ level: z.literal('story') }),
    z.object({ level: z.literal('act'), key: z.string().max(10) }),
    z.object({ level: z.literal('beat'), id }),
    z.object({ level: z.literal('card'), id }),
    z.object({ level: z.literal('element'), id }),
  ]);
  app.post('/api/projects/:id/zoom', async (req) => zoom.view(params(req, P).id, body(req, z.object({ node })).node));
  app.get('/api/scenes/:id/locate', async (req) => { const s = ms.scene(params(req, P).id); return zoom.locateScene(s.project_id as string, s.id as string); });

  // ----- continuity -----
  app.post('/api/projects/:id/storyworld', async (req) => continuity.storyWorld(params(req, P).id, true));
  const povShape = z.object({ person: z.string().max(40).optional(), tense: z.string().max(40).optional(), distance: z.string().max(80).optional(), reliability: z.string().max(80).optional(), function: z.string().max(2000).optional(), narrator: id.nullable().optional(), also: z.array(id).max(10).optional() }).strict();
  app.patch('/api/chapters/:id/pov', async (req) => { const b = body(req, z.object({ povElementId: id.nullable().optional(), pov: povShape.optional() })); return continuity.setChapterPov(params(req, P).id, b); });
  app.patch('/api/scenes/:id/pov', async (req) => continuity.setScenePov(params(req, P).id, body(req, z.object({ pov: povShape })).pov));
  app.get('/api/projects/:id/pov', async (req) => continuity.povCoverage(params(req, P).id));
  app.get('/api/projects/:id/timelines', async (req) => continuity.timelines(params(req, P).id));
  app.get('/api/projects/:id/knowledge', async (req) => continuity.knowledge(params(req, P).id));
  app.get('/api/projects/:id/clues', async (req) => continuity.clues(params(req, P).id));
  app.get('/api/projects/:id/storylines', async (req) => continuity.storylines(params(req, P).id));
  app.get('/api/projects/:id/storylines/:sid/square', async (req) => { const q = params(req, z.object({ id, sid: id })); return continuity.valueSquare(q.id, q.sid); });
  app.get('/api/projects/:id/secret-log', async (req) => continuity.secretLog(params(req, P).id));
  app.get('/api/projects/:id/motifs', async (req) => continuity.motifs(params(req, P).id));
  app.get('/api/projects/:id/review', async (req) => continuity.review(params(req, P).id));
  app.get('/api/projects/:id/self-edit', async (req) => { const pid = params(req, P).id; brain.project(pid); return selfEdit.pass(pid, { chapterId: query(req, z.object({ chapter: id.optional() })).chapter ?? null }); });
  app.get('/api/projects/:id/pitch', async (req) => pitchKit().get(params(req, P).id));
  app.put('/api/projects/:id/pitch', async (req) => { const b = body(req, z.object({ key: z.enum(['logline', 'synopsis', 'blurb']), text: z.string().max(20000) })); return pitchKit().write(params(req, P).id, b.key, b.text); });
  app.post('/api/projects/:id/pitch/checked', async (req) => pitchKit().checked(params(req, P).id, body(req, z.object({ key: z.enum(['logline', 'synopsis', 'blurb']) })).key));
  app.get('/api/projects/:id/readers', async (req) => { const pid = params(req, P).id; brain.project(pid); return readers.inbox(pid); });
  app.post('/api/projects/:id/readers/import', async (req) => {
    const pid = params(req, P).id; brain.project(pid);
    const b = body(req, z.object({ name: z.string().min(1).max(300), data: z.string().max(80_000_000), reader: z.string().max(120).optional() }));
    return readers.read(pid, { name: b.name, data: Buffer.from(b.data, 'base64') }, b.reader ?? '');
  });
  app.get('/api/scenes/:id/readers', async (req) => readers.onScene(params(req, P).id));
  app.put('/api/reader-notes/:id', async (req) => readers.setState(params(req, P).id, body(req, z.object({ state: z.enum(['new', 'kept', 'done']) })).state));
  app.get('/api/projects/:id/series', async (req) => series.memory(params(req, P).id));
  app.put('/api/elements/:id/planted', async (req) => { const b = body(req, z.object({ plan: z.object({ forBook: z.string().max(120), note: z.string().max(600) }).nullable() })); return series.plant(params(req, P).id, b.plan); });
  app.put('/api/projects/:id/paid-off', async (req) => { const b = body(req, z.object({ elementId: id, paid: z.boolean() })); return series.payOff(params(req, P).id, b.elementId, b.paid); });
  app.put('/api/projects/:id/series', async (req) => { const b = body(req, z.object({ name: z.string().max(120), number: z.number().int().nullable() })); return series.set(params(req, P).id, b); });
  app.get('/api/projects/:id/archetypes', async (req) => new CastLens(svc.store, svc.brain).read(params(req, P).id));
  app.post('/api/projects/:id/checkin/reply', async (req) => {
    const pid = params(req, P).id; brain.project(pid);
    const b = body(req, z.object({ feel: z.enum(['wonderful', 'good', 'steady', 'hard', 'stuck']).nullable(), words: z.string().max(10_000), wrote: z.number().int().min(0).max(1_000_000), minutes: z.number().int().min(0).max(100_000), scene: z.string().max(300).nullable().optional(), name: z.string().max(120).nullable().optional() }));
    return new BoardReads(brain, svc.ai).checkin(pid, b);
  });
  app.post(onlyAi('/api/projects/:id/holes/ask'), async (req) => {
    const pid = params(req, P).id;
    const units = svc.ripple.order(pid, { plans: true });
    await new BoardReads(brain, svc.ai).holes(pid, svc.continuity, units.map((u) => { const st = u.planId ? brain.field(u.planId, 'stake') : null; const v = st?.current ?? st?.latest; return `${u.title}${typeof v?.value === 'string' ? `. At stake: ${v.value}` : ''}`; }));
    return svc.continuity.holes(pid);
  });
  app.post(onlyAi('/api/elements/:id/what-if'), async (req) => new BoardReads(brain, svc.ai).whatIf(params(req, P).id));
  app.get('/api/projects/:id/holes', async (req) => continuity.holes(params(req, P).id));
  app.post('/api/projects/:id/review/respond', async (req) => continuity.respond(params(req, P).id, body(req, z.object({ key: z.string().min(1).max(500), status: z.enum(['intentional', 'deferred', 'resolved']), note: z.string().max(5000).optional(), text: z.string().max(5000).optional() }))));
  app.delete('/api/finding-notes/:id', async (req) => { continuity.reopen(params(req, P).id); return { reopened: true }; });

  // ----- the Sounding Board (off until she turns it on; the key never leaves this process) -----
  app.get(onlyAi('/api/projects/:id/ai'), async (req) => svc.ai.status(params(req, P).id));
  app.patch(onlyAi('/api/projects/:id/ai'), async (req) => svc.ai.configure(params(req, P).id, body(req, z.object({ enabled: z.boolean().optional(), shareManuscript: z.boolean().optional(), model: z.string().regex(/^[a-z0-9.-]{3,60}$/).optional(), may: z.object({ brainstorm: z.boolean().optional(), teach: z.boolean().optional(), examples: z.boolean().optional(), critique: z.boolean().optional() }).optional() }))));
  app.put(onlyAi('/api/ai/key'), async (req) => { const b = body(req, z.object({ key: z.string().max(400).nullable() })); svc.ai.setKey(b.key); const kept = svc.opts.onKeyChange ? svc.opts.onKeyChange(b.key?.trim() || null) : true; return { keySet: svc.ai.hasKey(), kept }; });
  // ----- the Authorship Record: how the book was written, from the saved versions. Counts, dates and titles only. -----
  const tzOf = (req: { query: unknown }) => z.object({ tz: z.string().max(80).optional() }).parse(req.query).tz;
  app.get('/api/projects/:id/authorship', async (req) => svc.authorship.record(params(req, P).id, tzOf(req)));
  app.put('/api/projects/:id/authorship/pieces/:rev', async (req) => {
    const q = z.object({ id, rev: id }).parse(req.params);
    return svc.authorship.mark(q.id, q.rev, body(req, z.object({ mine: z.boolean().optional(), note: z.string().max(300).optional() })));
  });
  app.post('/api/projects/:id/authorship/report', async (req) => {
    const pid = params(req, P).id;
    const r = svc.authorship.record(pid, tzOf(req));
    const { authorshipPdf } = await import('../core/io/authorshipReport.js');
    const data = await authorshipPdf(r, { showBoard: HAS_AI || r.board.conversations > 0 });
    const safe = r.title.replace(/[\\/:*?"<>|]+/g, '').trim() || 'Novel';
    return { filename: `${safe} - Authorship Record - ${new Date().toISOString().slice(0, 10)}.pdf`, mime: 'application/pdf', data: data.toString('base64'), bytes: data.length };
  });

  // ----- online voices for Read Aloud (both editions; the writer's own keys) -----
  app.get('/api/voices/online', async () => svc.voices.all());
  app.put('/api/voices/keys', async (req) => {
    const b = body(req, z.object({ azure: z.object({ key: z.string().min(8).max(400), region: z.string().min(2).max(40) }).nullable().optional(), elevenlabs: z.string().min(8).max(400).nullable().optional() }));
    return svc.voices.setKeys(b);
  });
  app.post('/api/voices/speak', async (req) => {
    const b = body(req, z.object({ voice: z.string().min(3).max(200), text: z.string().min(1).max(4000) }));
    const audio = await svc.voices.speak(b.voice, b.text);
    return { audio: audio.toString('base64'), type: 'audio/mpeg' };
  });
  app.get(onlyAi('/api/projects/:id/ai/context'), async (req) => { const q = z.object({ element: id.optional(), scene: id.optional() }).parse(req.query); return { text: svc.ai.context(params(req, P).id, q.element ?? null, q.scene ?? null) }; });
  app.post(onlyAi('/api/conversations/:id/ask'), async (req) => svc.ai.ask(params(req, P).id, body(req, z.object({ text: z.string().min(1).max(200_000), mode: z.enum(['discuss', 'teach', 'show', 'hand', 'critique', 'resources']).optional(), focusElementId: id.nullable().optional(), sceneId: id.nullable().optional() }))));

  // ----- conversations -----
  app.get('/api/projects/:id/conversations', async (req) => { const pid = params(req, P).id; brain.project(pid); return convs.list(pid); });
  app.post(onlyConv('/api/projects/:id/conversations'), async (req) => convs.create(params(req, P).id, body(req, z.object({ title: z.string().max(300), focusElementId: id.nullable().optional(), mode: z.string().max(40).optional() }))));
  app.post(onlyConv('/api/projects/:id/conversations/import'), async (req) => {
    const b = body(req, z.object({ title: z.string().min(1).max(300), text: z.string().min(1).max(50_000_000), focusElementId: id.nullable().optional() }));
    const pid = params(req, P).id;
    return convs.importText(pid, { ...b, authorName: brain.settings(pid).authorName });
  });

  app.get('/api/projects/:id/conversations/origins', async (req) => convs.origins(params(req, P).id));
  app.post(onlyConv('/api/projects/:id/conversations/import-chat'), async (req) => {
    const turn = z.object({ speaker_kind: z.enum(['author', 'assistant']), speaker_name: z.string().max(120), text: z.string().max(5_000_000), said_at: z.string().datetime().nullable() });
    const b = body(req, z.object({ title: z.string().min(1).max(300), app: z.enum(['Claude', 'ChatGPT']), origin: z.string().min(1).max(300), turns: z.array(turn).min(1).max(20_000) }));
    return convs.importTurns(params(req, P).id, { title: b.title, turns: b.turns, format: `${b.app} export`, origin: b.origin });
  });

  app.get('/api/conversations/:id', async (req) => convs.full(params(req, P).id));
  app.post('/api/conversations/:id/turns', async (req) => convs.addTurn(params(req, P).id, body(req, z.object({ speaker_kind: z.enum(['author', 'assistant', 'source']), speaker_name: z.string().max(120).optional(), text: z.string().max(2_000_000), said_at: z.string().datetime().nullable().optional() }))));
  const range = { start: z.number().int().min(0), end: z.number().int().min(1) };
  app.post('/api/turns/:id/keep', async (req) => { const b = body(req, z.object({ ...range, linkTo: z.array(id).optional(), note: z.string().max(2000).optional() })); return convs.keep(params(req, P).id, b.start, b.end, b); });
  app.post('/api/turns/:id/possibility', async (req) => { const b = body(req, z.object({ ...range, elementId: id, field: z.string().max(64) })); return convs.possibility(params(req, P).id, b.start, b.end, b); });
  app.post('/api/turns/:id/capture', async (req) => { const b = body(req, z.object({ ...range, kind: z.enum(['question', 'idea']), linkTo: z.array(id).optional() })); return convs.capture(params(req, P).id, b.start, b.end, b.kind, b); });
  app.post('/api/turns/:id/not-canon', async (req) => { const b = body(req, z.object({ ...range, note: z.string().max(2000).optional() })); return convs.notCanon(params(req, P).id, b.start, b.end, b.note); });
  app.delete('/api/marks/:id', async (req) => { convs.removeMark(params(req, P).id); return { removed: true }; });
  app.get('/api/conversations/:id/harvest', async (req) => convs.harvest(params(req, P).id));
  app.post('/api/conversations/:id/harvested', async (req) => { convs.markHarvested(params(req, P).id); return { ok: true }; });
  app.get('/api/origin', async (req) => {
    const q = query(req, z.object({ statement: id.optional(), element: id.optional() }));
    const turn = convs.originOf({ statementId: q.statement, elementId: q.element });
    // A fact can also come from a document: the passage it was read from, and what was noted about it.
    const st = q.statement ? store.get('statements', q.statement) : undefined;
    const src = st?.source_id ? store.get('sources', st.source_id as string) : undefined;
    const ex = st?.excerpt_id ? store.get('excerpts', st.excerpt_id as string) : undefined;
    const document = src && src.kind !== 'conversation' ? { name: src.name, kind: src.kind, madeAt: src.made_at ?? null, locator: ex?.locator ?? null, text: ex?.text ?? null } : null;
    const note = (st?.note as string | undefined) || null;
    if (!turn && !document && !note) return { none: true };
    return { ...(turn ?? {}), hasTurn: !!turn, document, note };
  });

  // Reference codes from her planning documents ("CK-003", "SB L60", "T L16949"): what each points to, and the passage when it is here.
  app.get('/api/projects/:id/refs', async (req) => {
    const pid = params(req, P).id; brain.project(pid);
    const q = query(req, z.object({ codes: z.string().max(2000) }));
    const codes = [...new Set(q.codes.split('|').map((c) => c.trim()).filter(Boolean))].slice(0, 30);
    const row = store.db.prepare("SELECT x.locator, x.text, s.name FROM excerpts x JOIN sources s ON s.id=x.source_id WHERE s.project_id=? AND x.locator=? LIMIT 1");
    const para = store.db.prepare("SELECT x.locator, x.text, s.name FROM excerpts x JOIN sources s ON s.id=x.source_id WHERE s.project_id=? AND s.kind=? AND (x.locator LIKE ? OR x.locator = ?) LIMIT 1");
    return codes.map((code) => {
      const sb = code.match(/^SB L(\d+)/);
      if (sb) {
        const r = para.get(pid, 'story_bible', `%, paragraph ${sb[1]}`, `paragraph ${sb[1]}`) as { locator: string; text: string; name: string } | undefined;
        return { code, what: `Paragraph ${sb[1]} of your Story Bible`, ...(r ? { source: r.name, locator: r.locator, text: r.text } : {}) };
      }
      const t = code.match(/^T L(\d+)/);
      if (t) return { code, what: `Line ${t[1]} of the transcript of your planning conversation. The whole conversation is in Conversations` };
      const r = row.get(pid, code) as { locator: string; text: string; name: string } | undefined;
      if (r) return { code, what: `Row ${code} of ${r.name}`, source: r.name, locator: r.locator, text: r.text };
      return { code, what: 'A reference number from your planning documents. The item it names is not among the documents brought in' };
    });
  });

  // ----- history -----
  app.get('/api/projects/:id/history', async (req) => {
    const pid = params(req, P).id; brain.project(pid);
    const rows = store.history(pid);
    // Each change in her words, what its Undo would do, and which change an undo undid (the record itself is untouched).
    const kindOf = new Map((store.db.prepare('SELECT title, kind FROM elements WHERE project_id=?').all(pid) as { title: string; kind: string }[]).map((e) => [e.title, e.kind]));
    const label = brain.fieldLabeler(pid);
    const st = brain.settings(pid);
    const look = { fieldLabel: (t: string, f: string) => { const k = kindOf.get(t); return k ? label(k, f) : null; }, statusWord: (s: string) => (st.statusLabels as Record<string, string>)[s] || (DEFAULT_STATUS_LABELS as Record<string, string>)[s] || s };
    return rows.map((b) => ({ ...b, said: describeChange(b.reason as string, look), undoMeaning: undoMeaning(b.reason as string), undoes: rows.find((x) => x.reverted_by === b.id)?.id ?? null }));
  });
  app.get('/api/history/:table/:id', async (req) => {
    const p = params(req, z.object({ table: z.enum(['elements', 'statements', 'links', 'chapters', 'scenes', 'projects']), id }));
    return store.recordHistory(p.table, p.id);
  });
  app.post('/api/batches/:id/undo', async (req) => {
    const b = body(req, z.object({ force: z.boolean().optional() }));
    return store.revert(params(req, P).id, 'author', { force: b.force });
  });

  // ----- import: files come in, she reviews, then applies (R-B-068 to R-B-075) -----
  const fileBody = z.object({ name: z.string().min(1).max(260), data: z.string().max(80_000_000) });
  const decode = (b64: string) => { const buf = Buffer.from(b64, 'base64'); if (!buf.length) throw new AppError('invalid', 'The file is empty.'); return buf; };
  app.get('/api/projects/:id/imports', async (req) => svc.importer.list(params(req, P).id));
  app.post('/api/projects/:id/imports', async (req) => {
    const pid = params(req, P).id;
    const b = body(req, fileBody.extend({ kind: z.enum(['manuscript', 'document', 'sheet', 'roundtrip']), docKind: z.enum(['story_bible', 'archive', 'document']).optional(), madeAt: z.string().datetime().nullable().optional() }));
    const file = { name: b.name, data: decode(b.data) };
    if (b.kind === 'manuscript') return svc.importer.startManuscript(pid, file);
    if (b.kind === 'sheet') return svc.importer.startSheet(pid, file);
    if (b.kind === 'roundtrip') return svc.importer.startRoundtrip(pid, file);
    return svc.importer.startDocument(pid, { ...file, kind: b.docKind, madeAt: b.madeAt ?? null });
  });
  app.get('/api/imports/:id', async (req) => svc.importer.get(params(req, P).id));
  const flag = z.object({ title: z.string().max(200).optional(), include: z.boolean().optional(), joinPrevious: z.boolean().optional() });
  app.patch('/api/imports/:id', async (req) => {
    const b = body(req, z.object({
      version: z.number().int().optional(),
      chapters: z.record(z.string(), flag).optional(), scenes: z.record(z.string(), flag).optional(),
      docDate: z.string().datetime().nullable().optional(),
      items: z.record(z.string(), z.object({ include: z.boolean().optional(), elementId: id.nullable().optional(), field: z.string().max(64).nullable().optional(), status: z.enum(['established', 'developing', 'unanswered', 'illustrative', 'proposed', 'set_aside', 'unlabeled']).optional(), arc: z.boolean().optional() })).optional(),
      newElements: z.record(z.string(), z.object({ title: z.string().max(200).optional(), kind: z.string().max(40).optional() })).optional(),
      density: z.number().int().optional(), useCorrections: z.boolean().optional(), profileName: z.string().max(120).optional(), keepGuidance: z.boolean().optional(),
      keepComments: z.boolean().optional(), asMethod: z.boolean().optional(),
      roundtrip: z.record(z.string().max(60), z.object({ useEditor: z.boolean().optional(), all: z.enum(['accept', 'reject', 'clear']).optional(), decisions: z.record(z.string().max(200), z.enum(['accept', 'reject']).nullable()).optional() })).optional(),
    }).strict());
    const { version, ...edits } = b;
    return svc.importer.edit(params(req, P).id, edits, version);
  });
  app.post('/api/imports/:id/apply', async (req) => svc.importer.apply(params(req, P).id));
  app.post('/api/imports/:id/discard', async (req) => svc.importer.discard(params(req, P).id));
  app.get('/api/projects/:id/documents', async (req) => svc.importer.sources(params(req, P).id));
  app.get('/api/sources/:id', async (req) => svc.importer.source(params(req, P).id));

  // ----- export: choose, see what a format cannot keep, then a checked file (R-B-076 to R-B-081) -----
  const exportReq = z.object({
    format: z.enum(['docx', 'rtf', 'txt', 'md', 'pdf', 'epub', 'odt', 'html', 'email', 'json']),
    draftId: id.nullable().optional(),
    manuscript: z.boolean(),
    chapterIds: z.array(id).max(2000).nullable().optional(),
    sections: z.array(z.enum(['characters', 'beats', 'places', 'set_pieces', 'open_decisions', 'setups_payoffs', 'timeline', 'soundtrack', 'all_records', 'proposal'])).max(10),
    includePrivate: z.boolean().default(false),
    includeExamples: z.boolean().default(true),
    chapterHeading: z.enum(['number_title', 'number', 'title']).default('number_title'),
    options: z.object({ sceneBreak: z.string().min(1).max(20).optional(), sceneTitles: z.boolean().optional(), titlePage: z.boolean().optional(), manuscriptFormat: z.boolean().optional(), chapterOnNewPage: z.boolean().optional() }).default({}),
    newVersion: z.boolean().optional(),
  });
  app.get('/api/projects/:id/export/presets', async (req) => svc.exporter.presets(params(req, P).id));
  app.post('/api/projects/:id/export/presets', async (req) => { const b = body(req, z.object({ name: z.string().min(1).max(80), description: z.string().max(300).optional(), request: exportReq.partial() })); return svc.exporter.savePreset(params(req, P).id, b); });
  app.delete('/api/projects/:id/export/presets/:key', async (req) => { const q = z.object({ id: id, key: z.string().max(60) }).parse(req.params); return svc.exporter.deletePreset(q.id, q.key); });
  app.post('/api/projects/:id/export/preview', async (req) => {
    const pid = params(req, P).id;
    const r = body(req, exportReq);
    const book = svc.exporter.book(pid, r);
    const { lossesFor, FORMAT_INFO } = await import('../core/io/writers.js');
    // The name the file will get, both ways: as the version it is on, and as a new version.
    const ext = r.format === 'json' ? 'json' : FORMAT_INFO[r.format].ext;
    const now = svc.exporter.version(pid, { ...r, newVersion: false });
    const asNew = svc.exporter.version(pid, { ...r, newVersion: true });
    const name = { key: now.key, whole: !!now.state, n: now.n, isNew: now.isNew, next: asNew.n, filename: `${now.stem}.${ext}`, filenameNew: `${asNew.stem}.${ext}`, stamp: now.where, when: brain.settings(pid).versions.when };
    return { losses: r.format === 'json' ? [] : [...lossesFor(book, r.format), ...svc.exporter.partsNote(pid, r)], label: r.format === 'json' ? 'Data (.json)' : FORMAT_INFO[r.format].label, chapters: book.chapters.map((c) => ({ number: c.number, heading: c.heading, scenes: c.scenes.length })), sections: book.extras.map((e) => e.heading), name };
  });
  app.post('/api/projects/:id/export', async (req) => {
    const r = await svc.exporter.export(params(req, P).id, body(req, exportReq));
    return { filename: r.filename, version: r.version, mime: r.mime, data: r.data.toString('base64'), bytes: r.data.length, losses: r.losses, verification: r.verification };
  });
  app.get('/api/projects/:id/export/beat-sheet/name', async (req) => {
    const pid = params(req, P).id;
    const now = svc.exporter.beatSheetName(pid, false), asNew = svc.exporter.beatSheetName(pid, true);
    return { n: now.n, next: asNew.n, filename: `${now.stem}.xlsx`, filenameNew: `${asNew.stem}.xlsx`, when: brain.settings(pid).versions.when };
  });
  app.post('/api/projects/:id/export/beat-sheet', async (req) => {
    const b = body(req, z.object({ profile: z.string().max(60).default('brody'), newVersion: z.boolean().optional() }));
    const r = await svc.exporter.beatSheet(params(req, P).id, b.profile, b.newVersion);
    return { filename: r.filename, version: r.version, mime: r.mime, data: r.data.toString('base64'), bytes: r.data.length, losses: r.losses, verification: r.verification };
  });

  // ----- Book Design: the book as it will look in print and as an e-book. The manuscript is only read. -----
  const setCache = new Map<string, Promise<import('../core/io/bookdesign.js').Typeset>>();
  const designedBook = (pid: string) => svc.exporter.book(pid, { format: 'pdf', manuscript: true, sections: [], includePrivate: false, includeExamples: false, chapterHeading: 'number_title', options: {} });
  const typesetFor = async (pid: string, d: BookDesign) => {
    const book = designedBook(pid);
    const key = createHash('sha256').update(JSON.stringify([pid, d, book])).digest('hex');
    let ts = setCache.get(key);
    if (!ts) {
      const { typeset } = await import('../core/io/bookdesign.js');
      ts = typeset(book, d);
      setCache.set(key, ts); ts.catch(() => setCache.delete(key));
      while (setCache.size > 4) setCache.delete(setCache.keys().next().value!);
    }
    return { book, ts: await ts };
  };
  const designBody = z.object({ design: z.record(z.string(), z.unknown()).optional() });
  app.post('/api/projects/:id/book-design/pages', async (req) => {
    const pid = params(req, P).id;
    const b = body(req, designBody.extend({ from: z.number().int().min(0).max(100000).optional(), chapter: z.number().int().min(0).max(100000).optional(), count: z.number().int().min(1).max(8).default(2) }));
    const d = b.design ? bookDesignOf(b.design) : brain.settings(pid).bookDesign;
    const { ts } = await typesetFor(pid, d);
    // The spread to show first: a chapter opening facing a page of text, as the book will open.
    let feature = 1;
    for (const st of ts.chapterStarts) {
      if (ts.pages[st]!.side === 'verso') { feature = st; break; }
      if (ts.pages[st - 1]?.part === 'chapter') { feature = st - 1; break; }
    }
    if (feature >= ts.pages.length) feature = Math.max(0, ts.pages.length - 1);
    // A chapter asked for by number opens on the spread that holds its first page.
    const ch = b.chapter !== undefined ? ts.chapters.find((c) => c.number === b.chapter) : undefined;
    const want = ch ? (ts.pages[ch.page]!.side === 'verso' ? ch.page : ch.page - 1) : b.from ?? feature;
    const from = Math.min(Math.max(0, want), Math.max(0, ts.pages.length - 1));
    return { w: ts.w, h: ts.h, ink: ts.ink, total: ts.pages.length, chapterStarts: ts.chapterStarts, chapters: ts.chapters, feature, from, pages: ts.pages.slice(from, from + b.count) };
  });
  app.post('/api/projects/:id/book-design/make', async (req) => {
    const pid = params(req, P).id;
    const b = body(req, designBody.extend({ format: z.enum(['pdf', 'epub']) }));
    const d = b.design ? bookDesignOf(b.design) : brain.settings(pid).bookDesign;
    const p = brain.project(pid);
    const now = new Date(); const pad = (n: number) => String(n).padStart(2, '0');
    const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}${pad(now.getMinutes())}`;
    const safe = String(p.title || 'My Novel').replace(/[\\/:*?"<>|]+/g, '').trim() || 'My Novel';
    if (b.format === 'pdf') {
      const { ts, book } = await typesetFor(pid, d);
      const { toBookPdf } = await import('../core/io/bookdesign.js');
      const data = await toBookPdf(ts, d, { title: book.title, author: book.author });
      return { filename: `${safe} - Print, ${TRIMS[d.trim].name.replace(' inches', '')} - ${stamp}.pdf`, mime: 'application/pdf', data: data.toString('base64'), bytes: data.length, pages: ts.pages.length };
    }
    const { toBookEpub } = await import('../core/io/bookdesign.js');
    const data = await toBookEpub(designedBook(pid), d, pid);
    return { filename: `${safe} - E-book - ${stamp}.epub`, mime: 'application/epub+zip', data: data.toString('base64'), bytes: data.length };
  });

  // ----- backups and archives -----
  app.get('/api/projects/:id/archive', async (req) => exportArchive(store, params(req, P).id));
  app.post('/api/archive/plan', async (req) => {
    const b = body(req, z.object({ archive: z.unknown(), asCopy: z.boolean().optional() }));
    return planImport(store, b.archive, { asCopy: b.asCopy });
  });
  app.post('/api/archive/import', async (req) => {
    const b = body(req, z.object({ archive: z.unknown(), asCopy: z.boolean().optional() }));
    return importArchive(store, b.archive, { asCopy: b.asCopy });
  });
  // ----- nonfiction and publications: the article card, the issue card, the chapter card, lists, views -----
  const anyObj = z.record(z.string(), z.unknown());
  app.get('/api/scenes/:id/piece', async (req) => press.piece(params(req, P).id));
  app.patch('/api/scenes/:id/piece', async (req) => press.setPiece(params(req, P).id, body(req, anyObj) as never));
  app.post('/api/scenes/:id/piece/keep', async (req) => press.keepVersion(params(req, P).id, body(req, z.object({ name: z.string().max(120).optional() })).name));
  app.get('/api/chapters/:id/issue', async (req) => press.issue(params(req, P).id));
  app.patch('/api/chapters/:id/issue', async (req) => press.setIssue(params(req, P).id, body(req, anyObj) as never));
  app.get('/api/chapters/:id/card', async (req) => press.chapter(params(req, P).id));
  app.patch('/api/chapters/:id/card', async (req) => press.setChapter(params(req, P).id, body(req, anyObj) as never));
  app.get('/api/projects/:id/press/:key', async (req) => { const k = String((req.params as Record<string, string>).key); if (!LIST_KEYS.includes(k)) throw new ValidationError('That is not a list this program keeps.'); return press.list(params(req, P).id, k); });
  app.put('/api/projects/:id/press/:key', async (req) => { const k = String((req.params as Record<string, string>).key); if (!LIST_KEYS.includes(k)) throw new ValidationError('That is not a list this program keeps.'); return press.setList(params(req, P).id, k, (body(req, z.object({ value: z.unknown() })) as { value: unknown }).value); });
  app.get('/api/projects/:id/calendar', async (req) => press.calendar(params(req, P).id));
  app.get('/api/projects/:id/covered', async (req) => press.covered(params(req, P).id, (req.query as Record<string, string>).sceneId || undefined));
  app.get('/api/scenes/:id/fact-check', async (req) => press.factCheck({ sceneId: params(req, P).id }));
  app.post('/api/projects/:id/new-issue', async (req) => { const pid = params(req, P).id; brain.project(pid); return press.newIssue(pid); });
  app.get('/api/projects/:id/issue-desk', async (req) => { const pid = params(req, P).id; brain.project(pid); return press.issueDesk(pid); });
  app.get('/api/projects/:id/book-desk', async (req) => { const pid = params(req, P).id; brain.project(pid); return press.bookDesk(pid); });
  // The first questions on a blank publication or nonfiction book. Every answer is optional.
  app.post('/api/projects/:id/press-seed', async (req) => {
    const pid = params(req, P).id; const p = brain.project(pid);
    const t = z.string().max(2000).optional();
    const r = press.plantSeed(pid, body(req, z.object({ audience: t, promise: t, lead: t, reader: t, takeaway: t, why: t, chapter: t, chapterPromise: t })));
    brain.updateProject(pid, { profile: { ...p.profile, seedStart: 'planted' } });
    return r;
  });
  app.get('/api/chapters/:id/fact-check', async (req) => press.factCheck({ chapterId: params(req, P).id }));
  // ----- the Practice Book: The Keeper of Gull Point, to try anything in -----
  const practiceId = () => (brain.listProjects().find((p) => (p as any).profile?.practice === true)?.id as string | undefined) ?? null;
  app.get('/api/practice', async () => ({ projectId: practiceId() }));
  app.post('/api/practice', async (req) => {
    const b = body(req, z.object({ fresh: z.boolean().optional() }));
    const have = practiceId();
    if (have && !b.fresh) return { projectId: have };
    if (have) brain.removeProject(have);
    return makePractice(brain, ms, structure);
  });
  // ----- starting novels that ship with the program (her own planning, already built) -----
  const seedFiles = () => {
    const dir = svc.opts.seedDir;
    if (!dir || !existsSync(dir)) return [] as string[];
    return readdirSync(dir).filter((f) => f.endsWith('.storycanon.json'));
  };
  const readSeed = (file: string) => {
    if (!seedFiles().includes(file)) throw new NotFoundError('starting novel');
    return JSON.parse(readFileSync(join(svc.opts.seedDir!, file), 'utf8')) as { project_id: string; title: string; counts: Record<string, number> };
  };
  const dismissedSeeds = () => { const r = store.db.prepare("SELECT value_json FROM settings WHERE key='seeds_dismissed'").get() as { value_json: string } | undefined; return r ? JSON.parse(r.value_json) as string[] : []; };
  app.get('/api/seeds', async () => seedFiles().filter((f) => !dismissedSeeds().includes(f)).map((file) => {
    const a = readSeed(file);
    // Also hidden when the other computer has already shared this novel: it comes from there instead, so both stay one book.
    const present = !!store.db.prepare('SELECT 1 FROM projects WHERE id=?').get(a.project_id) || svc.sync.elsewhere().some((x) => x.projectId === a.project_id);
    return { file, title: a.title, present, counts: { records: a.counts.elements ?? 0, statements: a.counts.statements ?? 0, turns: a.counts.turns ?? 0, passages: a.counts.excerpts ?? 0 } };
  }).filter((x) => !x.present));
  app.post('/api/seeds/open', async (req) => {
    const b = body(req, z.object({ file: z.string().min(1).max(200) }));
    return importArchive(store, readSeed(b.file));
  });
  // "Not now" is never final: the Library offers the novels set aside this way.
  app.get('/api/seeds/dismissed', async () => dismissedSeeds().filter((f) => seedFiles().includes(f)).map((file) => ({ file, title: file.replace(/\.storycanon\.json$/i, '') })));
  app.post('/api/seeds/undismiss', async (req) => {
    const b = body(req, z.object({ file: z.string().max(300) }));
    store.db.prepare("INSERT INTO settings(key,value_json) VALUES ('seeds_dismissed',?) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json").run(JSON.stringify(dismissedSeeds().filter((f) => f !== b.file)));
    return { ok: true };
  });
  app.post('/api/seeds/dismiss', async (req) => {
    const b = body(req, z.object({ file: z.string().min(1).max(200) }));
    store.db.prepare("INSERT INTO settings(key,value_json) VALUES ('seeds_dismissed',?) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json").run(JSON.stringify([...new Set([...dismissedSeeds(), b.file])]));
    return { dismissed: true };
  });
  // ----- sharing between her computers -----
  app.get('/api/sync', async (req) => svc.sync.status(query(req, z.object({ project: id.optional() })).project ?? null));
  app.put('/api/sync', async (req) => {
    const b = body(req, z.object({ dir: z.string().min(1).max(1000), name: z.string().max(60).optional() }));
    if (!isAbsolute(b.dir.trim())) throw new AppError('invalid', 'Choose a whole folder path, such as C:\\Users\\you\\OneDrive.');
    const cfg = svc.sync.configure(b);
    await svc.sync.pass({ shareChanged: true, take: false });
    return cfg;
  });
  app.delete('/api/sync', async () => { svc.sync.turnOff(); return { off: true }; });
  app.put('/api/sync/ask', async (req) => { svc.sync.setAsking(body(req, z.object({ ask: z.boolean() })).ask); return { ask: svc.sync.asking() }; });
  app.post('/api/sync/here', async (req) => {
    const b = body(req, z.object({ projectId: id.nullable() }));
    svc.hereNow(b.projectId);
    if (svc.sync.config()) await svc.sync.presenceFromWindow(b.projectId);
    const st = await svc.sync.status(b.projectId) as Record<string, any>;
    // Notes from the road come in only when this computer has the latest version: adding them on
    // top of an older one would make the two computers disagree.
    let notesIn = 0;
    if (b.projectId && st.on && !st.incoming && !st.diverged && svc.sync.notesTurn(b.projectId)) {
      try { notesIn = (await svc.roadNotes.check(b.projectId)).added; } catch { /* the folder may be offline; try next time */ }
      // Share at once, so the other computer learns these notes are in within seconds, not minutes.
      if (notesIn) void svc.sync.share(b.projectId).catch(() => {});
    }
    return { ...st, notesIn };
  });
  app.get('/api/projects/:id/road-notes', async (req) => { const pid = params(req, P).id; brain.project(pid); return (await svc.roadNotes.ensure(pid)) ?? { path: null }; });
  app.post('/api/sync/share', async () => svc.sync.pass({ shareChanged: true, take: false }));
  app.post('/api/projects/:id/sync/take', async (req) => svc.sync.takeIncoming(params(req, P).id));
  app.post('/api/projects/:id/sync/resolve', async (req) => { const b = body(req, z.object({ keep: z.enum(['mine', 'theirs']), file: z.string().max(200).optional() })); return svc.sync.resolve(params(req, P).id, b.keep, b.file); });
  app.get('/api/sync/elsewhere', async () => svc.sync.elsewhere());
  app.post('/api/sync/bring', async (req) => svc.sync.bring(body(req, z.object({ projectId: id })).projectId));
  app.post('/api/backups/snapshot', async () => snapshot(store, svc.backupDir(), 'manual', 50));
  app.get('/api/backups', async () => listSnapshots(svc.backupDir()));
  // Where backups go. She can choose any folder she can write to (a second drive, OneDrive, a USB stick).
  app.get('/api/backups/location', async () => ({ dir: svc.backupDir(), default: svc.opts.backupDir, chosen: svc.backupDir() !== svc.opts.backupDir, desktop: !!svc.opts.desktop }));
  app.put('/api/backups/location', async (req) => {
    const b = body(req, z.object({ dir: z.string().max(1000).nullable() }));
    const dir = b.dir?.trim() || '';
    if (dir) {
      if (!isAbsolute(dir)) throw new AppError('invalid', `Choose a whole folder path, such as D:\\Backups\\${BRAND.name}.`);
      try { mkdirSync(dir, { recursive: true }); accessSync(dir, fsConstants.W_OK); }
      catch { throw new AppError('invalid', 'That folder cannot be written to. Choose another, or check that the drive is connected.'); }
    }
    store.db.prepare("INSERT INTO settings(key,value_json) VALUES ('backup_dir',?) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json").run(JSON.stringify(dir));
    const first = await snapshot(store, svc.backupDir(), 'manual', 50);
    return { dir: svc.backupDir(), first };
  });

  app.all('/api/*', async () => { throw new NotFoundError('endpoint'); });
}
