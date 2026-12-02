// Which program this build is. One codebase makes two:
//   canon     Story Canon, Yolanda's own, with the Sounding Board and Conversations.
//   writeous  Writeous, with no AI in it at all: no collaborator, no Ask about this, no Conversations.
// This file is what tests and the dev server use: it reads STORY_EDITION. Real builds swap it for
// edition.canon.ts or edition.writeous.ts, which hold plain true and false, so the bundlers drop the
// other edition's code entirely (see vite.config.ts and scripts/build-electron.mjs).

const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
const writeous = env?.STORY_EDITION === 'writeous';

/** The Sounding Board, Ask about this, the API key and everything that talks to an AI. */
export const HAS_AI: boolean = !writeous;
/** The Conversations view and bringing in chats from Claude or ChatGPT. */
export const HAS_CONVERSATIONS: boolean = !writeous;
export const EDITION_ID: 'canon' | 'writeous' = writeous ? 'writeous' : 'canon';
