// Story Canon's build. Swapped in for edition.ts by the bundlers. The Sounding Board is always on.
export const EDITION_ID: 'canon' | 'mosaic' = 'canon';
export const SOUNDING_BOARD_SWITCH: boolean = false;
export const HAS_AI: boolean = true;
export const HAS_CONVERSATIONS: boolean = true;
export function setSoundingBoard(_on: boolean): void { /* always on here */ }
