// What kind of writing a project holds. One program, one library: a novel, a nonfiction book, or a publication
// (a newsletter, magazine or paper that comes out again and again). The kind decides the words on screen.

export type ProjectKind = 'novel' | 'nonfiction' | 'publication';

export interface KindWords {
  kind: ProjectKind;
  /** What the project is: "novel", "book", "publication". */
  project: string; Project: string;
  /** The big unit and the small one: chapter and scene, chapter and section, issue and piece. */
  chapter: string; Chapter: string; chapters: string; Chapters: string;
  scene: string; Scene: string; scenes: string; Scenes: string;
}

const W = (kind: ProjectKind, project: string, chapter: string, chapters: string, scene: string, scenes: string): KindWords => {
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  return { kind, project, Project: cap(project), chapter, Chapter: cap(chapter), chapters, Chapters: cap(chapters), scene, Scene: cap(scene), scenes, Scenes: cap(scenes) };
};

export const KIND_WORDS: Record<ProjectKind, KindWords> = {
  novel: W('novel', 'novel', 'chapter', 'chapters', 'scene', 'scenes'),
  nonfiction: W('nonfiction', 'book', 'chapter', 'chapters', 'section', 'sections'),
  publication: W('publication', 'publication', 'issue', 'issues', 'piece', 'pieces'),
};

export const KINDS: { key: ProjectKind; name: string; what: string }[] = [
  { key: 'novel', name: 'A Novel', what: 'Fiction, in chapters and scenes, with every story tool.' },
  { key: 'nonfiction', name: 'A Nonfiction Book', what: 'Memoir, narrative nonfiction, a how-to or a devotional, in chapters and sections. The story tools stay, for real people, places and time.' },
  { key: 'publication', name: 'A Publication', what: 'A newsletter, magazine or paper, in issues and pieces. Plot tools such as beats and storylines step aside.' },
];

export function kindOf(profile: Record<string, unknown> | null | undefined): ProjectKind {
  const k = profile?.kind;
  return k === 'nonfiction' || k === 'publication' ? k : 'novel';
}
