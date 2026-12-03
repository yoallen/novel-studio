// Clean text (Yolanda, 2026-12-03): what comes onto her pages carries nothing invisible.
// Text copied from a chat, a web page or another program can bring characters no one can see: zero-width
// spaces and joiners, byte-order marks, and unusual spaces. Some people and checkers read those as signs of
// machine-made text. They are removed on the way in and on the way out. Her own letters, punctuation and
// ordinary non-breaking spaces are left exactly as she wrote them.

/** Zero-width and invisible characters, removed. */
const INVISIBLE = /[​‌‍⁠⁡⁢⁣⁤﻿᠎­]/g;
/** Unusual spaces, made ordinary. (A plain non-breaking space, U+00A0, is a writer's tool and is kept.) */
const ODD_SPACES = /[ -   　]/g;

export function cleanText(s: string): string {
  return s.replace(INVISIBLE, '').replace(ODD_SPACES, ' ');
}
