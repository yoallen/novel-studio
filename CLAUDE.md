# Story Canon: working notes

## Before any installer is built or anything is shown to Yolanda

Standing rule (hers): check the build against Story Canon's aesthetic requirements first, fix what falls short, and say what was checked. She should never have to ask.

The aesthetic: a writer's study. Cream paper, purple cloth, Caslon (body and display), Just Another Hand for the pen, ink and pencil and her pink for status. Breathing room. No boardroom charts. Nothing crowds anything else. No em dashes, no AI-speak in any text. Visual changes get a mockup and her approval before they are built.

Names and labels (hers): anything with an official name in Story Canon, a name the guide uses for it, shows that name on screen, labeled where it is. The guide and the screen always use the same words.

Check by looking at real screenshots (SHOT_DIR with the e2e specs), including hard cases, not only by tests.

## Two editions, one codebase (since 2026-12-01)

Story Canon (hers, with the collaborator) and Mosaic & Ink (no AI at all; she plans The Death of Sabrina Sawyer in it). STORY_EDITION=mosaic picks Mosaic & Ink for the window build, the desktop shell and tests; nothing set means Story Canon. Use HAS_AI / HAS_CONVERSATIONS from src/edition.ts, never a copy of the program. Guide and teaching text that differs is marked in place: <!--ai-->...<!--/ai-->, <!--noai ...-->, and whole lines with <!--ai-line--> or <!--noai-line--> (src/editionText.ts). tests/edition.test.ts proves Mosaic & Ink's guide never mentions an AI and has no dead links; tests/e2e/mosaic.spec.ts runs against a Mosaic & Ink build. Mosaic & Ink's installer: build/mosaic.builder.cjs.

## Shipping

Unit: `npx vitest run`. E2E: `npx vite build` then `PW_PORT=47561 PW_CHROMIUM=<the chromium under /opt/pw-browsers> npx playwright test --reporter=line --timeout=30000`. Mosaic & Ink: `STORY_EDITION=mosaic npx vite build`, then the same command with STORY_EDITION=mosaic and tests/e2e/mosaic.spec.ts.
Never create files whose names differ only by case (Windows): `git ls-files | tr 'A-Z' 'a-z' | sort | uniq -d`.
Pushing main builds both Windows installers, Story Canon and Mosaic & Ink (0.1.<run number>). Update the guide in src/ui/guide with every user-facing change.
