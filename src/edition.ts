// Which program this build is. One codebase makes two:
//   canon     Story Canon, Yolanda's own, with the Sounding Board and Conversations.
//   mosaic  Mosaic & Ink, with no AI in it at all: no collaborator, no Ask about this, no Conversations.
// This file is what tests and the dev server use: it reads STORY_EDITION. Real builds swap it for
// edition.canon.ts or edition.mosaic.ts, which hold plain true and false, so the bundlers drop the
// other edition's code entirely (see vite.config.ts and scripts/build-electron.mjs).

const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
const mosaic = env?.STORY_EDITION === 'mosaic';

/** The Sounding Board, Ask about this, the API key and everything that talks to an AI. */
export const HAS_AI: boolean = !mosaic;
/** The Conversations view and bringing in chats from Claude or ChatGPT. */
export const HAS_CONVERSATIONS: boolean = !mosaic;
export const EDITION_ID: 'canon' | 'mosaic' = mosaic ? 'mosaic' : 'canon';
