// Mosaic & Ink's build. Swapped in for edition.ts by the bundlers. The Sounding Board is built in and
// starts switched off; the writer turns it on in Settings.
export const EDITION_ID: 'canon' | 'mosaic' = 'mosaic';
export const SOUNDING_BOARD_SWITCH: boolean = true;
export let HAS_AI: boolean = false;
export let HAS_CONVERSATIONS: boolean = false;
export function setSoundingBoard(on: boolean): void { HAS_AI = on; HAS_CONVERSATIONS = on; }
