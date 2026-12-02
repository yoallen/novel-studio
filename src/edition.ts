// Which program this build is. One codebase makes two:
//   canon   Story Canon, Yolanda's own. The Sounding Board and Conversations are always there.
//   mosaic  Mosaic & Ink. The Sounding Board is built in but switched off until the writer turns it on
//           (Settings, page 4 The Sounding Board). While it is off, the program shows no trace of it.
// This file is what tests and the dev server use: it reads STORY_EDITION. Real builds swap it for
// edition.canon.ts or edition.mosaic.ts (see vite.config.ts and scripts/build-electron.mjs).
// HAS_AI and HAS_CONVERSATIONS are live: read them where they are used. The window reads the switch
// before the program's screens load, and reloads when it is turned (src/ui/main.tsx).

const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
const mosaic = env?.STORY_EDITION === 'mosaic';

export const EDITION_ID: 'canon' | 'mosaic' = mosaic ? 'mosaic' : 'canon';
/** This program has an on and off switch for the Sounding Board. Story Canon's is always on. */
export const SOUNDING_BOARD_SWITCH: boolean = mosaic;
/** The Sounding Board, Ask about this, the API key and everything that talks to an AI. */
export let HAS_AI: boolean = !mosaic;
/** The Conversations view and bringing in chats from Claude or ChatGPT. */
export let HAS_CONVERSATIONS: boolean = !mosaic;
/** Turns the Sounding Board on or off, where this program has the switch. */
export function setSoundingBoard(on: boolean): void {
  if (!SOUNDING_BOARD_SWITCH) return;
  HAS_AI = on;
  HAS_CONVERSATIONS = on;
}
