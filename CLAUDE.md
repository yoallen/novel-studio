# Story Canon: working notes

## Before any installer is built or anything is shown to Yolanda

Standing rule (hers): check the build against Story Canon's aesthetic requirements first, fix what falls short, and say what was checked. She should never have to ask.

The aesthetic: a writer's study. Paper ground, purple cloth, Caslon (body and display), Just Another Hand for the coach's pen only (hers, 2026-12-05: the pen is the coach's writing, used when the coach is showing her something; never a label, heading or button), ink and pencil and her pink for status. Breathing room. No boardroom charts. Nothing crowds anything else. No em dashes, no AI-speak in any text. Visual changes get a mockup and her approval before they are built.

Names and labels (hers): anything with an official name in Story Canon, a name the guide uses for it, shows that name on screen, labeled where it is. The guide and the screen always use the same words.

The design system is docs/design/system (tokens.json, README.md, components), mirrored from her Mosaic & Ink Design System artifact (approved by her 2026-12-05, 10:15 a.m.; docs/design/style-guide.html is the earlier draft): screens use only its colors, sizes, spacing, lift and controls, and nothing on its Never list. Her bar: as good as Ollie Pro or a premium Elementor theme, never the generic AI default. Her condition on approval: the mosaic (The Living Mosaic and every mosaic of tiles) is never flat, odd or off in color; it keeps the rich jewel colors of the original tiles, checked by eye against them. Both editions move to the five jewels (amethyst, emerald, ruby, sapphire, gold) on pearl, replacing the For the Joy of It palette and the orange (hers, 2026-12-05: Story Canon is Mosaic & Ink's predecessor, so it changes too).

Check by looking at real screenshots (SHOT_DIR with the e2e specs), including hard cases, not only by tests.

## Two editions, one codebase (since 2026-12-01)

Story Canon (hers; the Sounding Board always on) and Mosaic & Ink (the product; she plans The Death of Sabrina Sawyer in it). Mosaic & Ink has the Sounding Board built in and switched off until the writer turns it on (Settings page 4; the setting `sounding_board` in the library; GET/PUT /api/sounding-board). HAS_AI / HAS_CONVERSATIONS are live: the window reads the switch before App loads (src/ui/main.tsx) and reloads when it turns. STORY_EDITION=mosaic picks Mosaic & Ink for the window build, the desktop shell and tests; nothing set means Story Canon. Use HAS_AI / HAS_CONVERSATIONS from src/edition.ts, never a copy of the program. Guide and teaching text that differs is marked in place: <!--ai-->...<!--/ai-->, <!--noai ...-->, <!--ai-line-->, <!--noai-line--> for the switch, and <!--canon-->...<!--/canon-->, <!--mosaic ...-->, <!--canon-line-->, <!--mosaic-line--> for the program (src/editionText.ts). tests/edition.test.ts proves Mosaic & Ink's guide, switched off, mentions the Sounding Board only on its Settings page, and has no dead links either way; tests/e2e/mosaic.spec.ts runs against a Mosaic & Ink build. Mosaic & Ink's installer: build/mosaic.builder.cjs.

## The Developer Guide (hers, 2026-12-07)

docs/developer-guide holds the Developer Guide, one file named Story-Canon-Developer-Guide-v<version>-<yyyy-mm-dd>-<hhmm>.md (24-hour time). With every code change: add a change log entry (Part 10: date, time with a.m. or p.m., the installer version, what changed in plain words, any effect on data or rollback), update the sections it touches, keep each changed or new file's top comment true (the file map is built from them), run `npx tsx scripts/file-map.ts`, raise the version (1.0 to 1.1; a reorganization 2.0) and `git mv` the file to the new name and stamp. tests/file-map.test.ts fails when the map falls behind. Plain language, written for her, never talking down.

## Shipping

Unit: `npx vitest run`. E2E: `npx vite build` then `PW_PORT=47561 PW_CHROMIUM=<the chromium under /opt/pw-browsers> npx playwright test --reporter=line --timeout=30000`. Mosaic & Ink: `STORY_EDITION=mosaic npx vite build`, then the same command with STORY_EDITION=mosaic and tests/e2e/mosaic.spec.ts.
Never create files whose names differ only by case (Windows): `git ls-files | tr 'A-Z' 'a-z' | sort | uniq -d`.
Pushing main builds both Windows installers, Story Canon and Mosaic & Ink (0.1.<run number>). Update the guide in src/ui/guide with every user-facing change.
