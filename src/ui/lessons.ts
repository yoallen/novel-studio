// Common Things You Can Do Here: jobs in a writer's words, room by room, each a short lesson in the How To view.
// Show Me (a button label) is the real button's label in the room, so the coach's pen can point at it.
export type Room = 'write' | 'home' | 'brain' | 'zoom';
export interface Lesson { key: string; room: Room; job: string; why: string; steps: string[]; showMe?: string }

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
  { key: 'mosaic', room: 'home', job: 'See My Story Taking Shape', why: 'Every decision takes its place in your mosaic.', showMe: 'See Your Story Taking Shape',
    steps: ['Click See Your Story Taking Shape, near the top of the page.'] },
  { key: 'add-character', room: 'brain', job: 'Add a Character', why: 'A name is enough to start; the rest can come later.', showMe: 'Characters',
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
];

export const lessonsFor = (room: Room) => LESSONS.filter((l) => l.room === room);
