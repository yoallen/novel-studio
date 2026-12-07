// Common Things You Can Do Here: jobs in a writer's words, room by room, each a short lesson in the How To view.
// Show Me (a button label) is the real button's label in the room, so the coach's pen can point at it.
import { KIND_WORDS } from '../kinds';
export type Room = 'write' | 'home' | 'brain' | 'zoom';
export interface Lesson { key: string; room: Room; job: string; why: string; steps: string[]; showMe?: string; /** Only for these kinds of project; every kind when left out. */ kinds?: ('novel' | 'nonfiction' | 'publication')[] }

export const ROOM_NAMES: Record<Room, string> = { write: 'The Writing Room', home: 'Where Was I?', brain: 'Story Brain', zoom: 'Narrative Zoom' };

export const LESSONS: Lesson[] = [
  { key: 'new-chapter', room: 'write', job: 'Start a New Chapter', why: 'A new chapter starts after the one you are in, with its first scene ready.', showMe: 'New Chapter',
    steps: ['In the Binder on the left, click New Chapter.', 'Or press Ctrl+Shift+Enter from the page.', 'To begin a chapter in the middle of one, open the scene where it should start and click Split the Chapter Here.'] },
  { key: 'move-scene', room: 'write', job: 'Move a Scene', why: 'Scenes can change places, inside a chapter or into another one. Page numbers follow.',
    steps: ['In the Binder, press on the scene and drag it where it belongs. A pink line shows where it will land.', 'Drop it on a chapter\'s name to make it that chapter\'s first scene.', 'Or open the scene and click Up or Down under its name.'] },
  { key: 'rename', room: 'write', job: 'Rename a Scene or a Chapter', why: 'Names change as the story does.', showMe: 'Rename Chapter',
    steps: ['For a scene, click its name above the page and type, or click Rename under it in the Binder.', 'For a chapter, click Rename Chapter in the Binder.'] },
  { key: 'new-page', room: 'write', job: 'Start a New Page', why: 'A page break inside a chapter, kept by every export and by Book Design.',
    steps: ['Put your cursor where the new page should start.', 'Press Ctrl+Enter, or right-click and choose Start a New Page Here.', 'To take it out, click Remove beside the line.'] },
  { key: 'look-up', room: 'write', job: 'Look Up a Word', why: 'A meaning, or a better word, without leaving the page.', showMe: 'Dictionary and Thesaurus',
    steps: ['Right-click the word on the page and choose Look Up, or select it and press Shift+F7.', 'Or click Dictionary and Thesaurus above the page and type the word.', 'Reaching for a word you cannot name? Choose Tip of My Tongue and describe it.'] },
  { key: 'research', room: 'write', job: 'Look Something Up on the Web', why: 'A walled-off browser that forgets every sign-in, and clips that keep their source.', showMe: 'Research',
    steps: ['Click Research above the page, or The Research Room in Views.', 'Type a search or an address and click Go. The first time, choose your search engine.', 'Select words on a page and click Clip the Words I Selected; choose where the clip goes, or let it go to Research in the Story Brain.', 'Back to The Writing Room returns you to your page.'] },
  { key: 'hear-it', room: 'write', job: 'Hear My Scene Read Aloud', why: 'Your ear catches what your eye skims.', showMe: 'Read It Back',
    steps: ['Click Read It Back above the page.', 'Click Read the Scene, or From the Cursor.', 'To read it as a book instead, click As a Book.'] },
  { key: 'bring-back', room: 'write', job: 'Bring Back Something I Deleted', why: 'Nothing you delete is gone.',
    steps: ['Open Story Trail, in Views on the right.', 'Click Deleted Things at the top.', 'Find it and click Restore.'] },
  { key: 'pick-up', room: 'home', job: 'Pick Up Where I Left Off', why: 'One step stands out every time you come back.', showMe: 'Write',
    steps: ['Under Next is the one step that comes next.', 'Click Write, and the page opens where you stopped.'] },
  { key: 'wall', room: 'home', job: 'Put My Book on the Wall', why: 'A few big numbers to read from across the room.', showMe: 'The Wall Display',
    steps: ['Click The Wall Display, near the top of the page.', 'Pages turn on their own; click or press the arrow keys to turn them yourself.', 'Press Esc to come back.'] },
  { key: 'mosaic', room: 'home', kinds: ['novel'], job: 'See My Story Taking Shape', why: 'Every decision takes its place in your mosaic.', showMe: 'See Your Story Taking Shape',
    steps: ['Click See Your Story Taking Shape, near the top of the page.'] },
  { key: 'add-character', room: 'brain', kinds: ['novel', 'nonfiction'], job: 'Add a Character', why: 'A name is enough to start; the rest can come later.', showMe: 'Characters',
    steps: ['In the list on the left, click Characters.', 'Type the name in the box at the foot of the list and click Add Character.', 'Open the record to fill in more, any time.'] },
  { key: 'nickname', room: 'brain', job: 'Keep Track of a Nickname', why: 'Who calls whom what, so it never slips.',
    steps: ['Open the character\'s record.', 'Under Also Called, click Add a Name.', 'Type the name, who uses it and how, then Keep This Name.'] },
  { key: 'style-rule', room: 'brain', job: 'Decide How the Book Spells a Word', why: 'Decide once, and Self-Editing finds every slip.', showMe: 'Style Sheet',
    steps: ['Click Style Sheet in the list on the left.', 'Under Add a Word, type the word as the book writes it, the rule, and any forms it is never written as.', 'Click Add to the Style Sheet.'] },
  { key: 'picture', room: 'brain', job: 'Pin a Picture to a Character or Place', why: 'A face you can see is easier to write.', showMe: 'Mood Board',
    steps: ['Click Mood Board in the list on the left.', 'Drop a picture on the dashed box, or click choose pictures from your computer.', 'Under the picture, choose the record in Tied To. It shows on that record\'s page.'] },
  { key: 'braid', room: 'zoom', job: 'See How My Storylines Braid', why: 'Where the threads meet, and where one goes quiet.', showMe: 'Storylines',
    steps: ['Click Storylines, under Continuity Checks.', 'See It As: The Braid. A gold knot is a scene that moves two storylines.', 'Click a knot to open that scene\'s card.'] },
  { key: 'square', room: 'zoom', job: 'See How Far Down My Story Goes', why: 'The Value Square places each scene at the corner of its value it reaches.', showMe: 'Storylines',
    steps: ['Click Storylines, under Continuity Checks.', 'Under Each Storyline\'s Value Square, click a storyline.', 'A scene with no depth chosen waits under Not Placed Yet.'] },
  { key: 'board', room: 'zoom', job: 'Put a Scene on a Beat', why: 'The Board turns beats into scenes.', showMe: 'Board',
    steps: ['Click Board, at the top.', 'Drag a scene card onto the beat it belongs to.', 'Or open the scene\'s card and choose its Beat, at the top of the card.'] },
  { key: 'knows', room: 'zoom', job: 'Check Who Knows What', why: 'Who learns each secret, and when.', showMe: 'Who Knows What',
    steps: ['Click Who Knows What, under Continuity Checks.'] },
  { key: 'article-card', room: 'write', kinds: ['publication'], job: 'Plan a Piece: Headline, Dek and Angle', why: 'A clear angle decides what goes in and what stays out.', showMe: 'Show the Article Card',
    steps: ['Open the piece in the Binder.', 'Click Show the Article Card above the page.', 'On The Piece, write the Headline, the Dek and The Angle. How to Write It, under each one, teaches it.'] },
  { key: 'think-piece', room: 'write', kinds: ['publication'], job: 'Work Out What a Piece Is For', why: 'Not every piece starts with something to say. Some start with something to understand.', showMe: 'Show the Article Card',
    steps: ['Click Show the Article Card above the page.', 'On What Kind of Piece, choose a kind, or stay on Still Discovering and try Other Ways In.', 'On Thinking It Through, write where it came from and its heart: a thesis, a question, or what the reader needs.', 'Set Where I Am in the Writing; each stage brings its own questions.'] },
  { key: 'fact-check', room: 'write', kinds: ['publication'], job: 'Check the Facts in a Piece', why: 'One wrong date and a reader stops trusting the rest.', showMe: 'Show the Article Card',
    steps: ['Click Show the Article Card above the page.', 'Open Sources and Facts.', 'Add each fact and quote, and tick it when you have checked it. The Fact-Check List shows what is left.'] },
  { key: 'email-issue', room: 'write', kinds: ['publication'], job: 'Send an Issue to My Email Service', why: 'The words are written here; your email service sends them.',
    steps: ['Open Import and Export, in Views on the right, then Export.', 'Choose the issue, and the format Email Newsletter (.html).', 'Export it, then paste it into your email service as HTML.'] },
  { key: 'calendar', room: 'home', kinds: ['publication'], job: 'See What Is Due', why: 'Every issue by date, and every piece that is late.', showMe: 'Editorial Calendar',
    steps: ['Click Editorial Calendar in Views on the right.', 'A late piece is marked in pink. Click it to write it.'] },
  { key: 'chapter-card', room: 'write', kinds: ['nonfiction'], job: 'Give a Chapter Its Promise and Questions', why: 'A nonfiction reader keeps reading for what each chapter gives them.', showMe: 'Chapter Card',
    steps: ['Open any section of the chapter.', 'Click Chapter Card above the page.', 'Write The Chapter\'s Promise and The Takeaway, then add Reflection Questions and Notes.'] },
  { key: 'mosaic-book', room: 'home', kinds: ['nonfiction'], job: 'See My Book Taking Shape', why: 'Every decision and every section takes its place in your mosaic.', showMe: 'See Your Book Taking Shape',
    steps: ['Click See Your Book Taking Shape, near the top of the page.'] },
  { key: 'mosaic-pub', room: 'home', kinds: ['publication'], job: 'See My Publication Taking Shape', why: 'Every piece you write and every issue you send takes its place in your mosaic.', showMe: 'See Your Publication Taking Shape',
    steps: ['Click See Your Publication Taking Shape, near the top of the page.', 'An issue you mark Sent becomes a gold piece.'] },
  { key: 'next-issue', room: 'home', kinds: ['publication'], job: 'Get the Next Issue Ready', why: 'What the next issue still needs, before it goes out.', showMe: 'Add a Piece to This Issue',
    steps: ['Find The Next Issue, on the Today page.', 'Read Before It Goes Out: what is still to draft, edit or check.', 'Click a piece in The Lineup to write it, or Add a Piece to This Issue.', 'When it has gone out, set its Status to Sent.'] },
  { key: 'media-kit', room: 'home', kinds: ['publication'], job: 'Tell Sponsors and New Readers About My Publication', why: 'One place for your pitch, your About page, your numbers and your rates.',
    steps: ['Open The Media Kit, in Views on the right.', 'Fill in For Readers, then For Sponsors and Partners.', 'Under each field, How to Write It teaches it.'] },
  { key: 'add-person', room: 'brain', kinds: ['publication'], job: 'Keep a Record of a Person I Write About', why: 'Names, titles and how to reach them, the same in every piece.', showMe: 'People',
    steps: ['In the list on the left, click People.', 'Type the name in the box at the foot of the list and click Add Person.', 'Open the record to fill in more, any time.'] },
  { key: 'proposal', room: 'home', kinds: ['nonfiction'], job: 'Write My Book Proposal', why: 'Nonfiction usually sells on a proposal before it is written.',
    steps: ['Open The Pitch Kit, in Views on the right.', 'Fill in The Book Proposal, under the blurb.', 'To send it, export with The Book Proposal ticked.'] },
];

/** A lesson in the words of the project it is shown in: chapter and scene, chapter and section, or issue and piece. */
export function inWords(l: Lesson, kind: 'novel' | 'nonfiction' | 'publication'): Lesson {
  if (kind === 'novel') return l;
  const w = KIND_WORDS[kind];
  const sw = (t: string) => t
    .replace(/\bChapters\b/g, w.Chapters).replace(/\bChapter\b/g, w.Chapter).replace(/\bchapters\b/g, w.chapters).replace(/\bchapter\b/g, w.chapter)
    .replace(/\bScenes\b/g, w.Scenes).replace(/\bScene\b/g, w.Scene).replace(/\bscenes\b/g, w.scenes).replace(/\bscene\b/g, w.scene)
    .replace(/\bMy Book\b/g, `My ${w.Project}`).replace(/\bthe book\b/g, `the ${w.project}`);
  return { ...l, job: sw(l.job), why: sw(l.why), steps: l.steps.map(sw), ...(l.showMe ? { showMe: sw(l.showMe) } : {}) };
}

export const lessonsFor = (room: Room, kind: 'novel' | 'nonfiction' | 'publication' = 'novel') => LESSONS.filter((l) => l.room === room && (!l.kinds || l.kinds.includes(kind))).map((l) => inWords(l, kind));
