import { KIND_WORDS, kindOf, type KindWords, type ProjectKind } from '../kinds';

// The words on screen for the open project. Set when a project opens, read anywhere: V().chapter, V().Scene.
let current: ProjectKind = 'novel';
export function setKindFrom(profile: Record<string, unknown> | null | undefined) { current = kindOf(profile); }
export function V(): KindWords { return KIND_WORDS[current]; }
