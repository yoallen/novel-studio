# Story Canon and Mosaic & Ink: The Developer Guide

**Version 1.0, December 7, 2026, 8:44 a.m.**

This guide explains how the program is built and how to keep it running: what each part does, why it was built that way, where your books are kept, how to make an installer, and what to do when something breaks. It is written for you, the program's designer and its only support team, and for anyone you bring in to help.

The guide and the code are kept together. Every code file starts with a short comment saying what it does, in the same words this guide uses, and the file map in Part 3 is built from those comments. Each time the code changes, this guide gets a new version number, date and time, and a new line in the change log at the end.

## Contents

- Part 1: Understanding the Program
  - How to Use This Guide
  - The Overview
  - Words You Will Meet
  - Reading Code Without Being a Programmer
  - Following One Sentence From Your Keyboard to Your Disk
- Part 2: The Program, Section by Section
- Part 3: Every File and Folder
- Part 4: Your Data
- Part 5: Building and Running It
- Part 6: When Something Breaks
- Part 7: Going Back to a Version That Worked
- Part 8: Keeping This Guide Current
- Part 9: Learning Path
- Part 10: The Change Log

# Part 1: Understanding the Program

## How to Use This Guide

Read Part 1 first, straight through. It gives you the whole picture and the vocabulary, and everything after it assumes you have them.

After that, use the guide the way you would use a repair manual: go to the part you need. When something breaks, start at Part 6. When an update breaks something and you need to get back fast, go straight to Part 7.

**Difficulty marks.** Sections that ask you to do something carry a difficulty level: **Easy** (anyone careful can do it), **Moderate** (needs the command line and a little patience), or **Advanced** (best done with Claude or a developer beside you). Where a section is Advanced, it points to an easier thing to practice first.

**A promise about the language.** Technical words are defined the first time they appear and gathered in Words You Will Meet. Where a technical word is the right word, it is used, because you will meet it in error messages and in conversations with anyone helping you.

## The Overview

### What the Program Does

One codebase makes two programs:

- **Story Canon** is yours. It is a writer's study for planning, writing and finishing a novel, with the Sounding Board (the AI collaborator) always on and the Conversations view for planning chats.
- **Mosaic & Ink** is the product. It is the same program with the Sounding Board built in but switched off until the writer turns it on in Settings, and with no Conversations view.

Both hold three kinds of project: a **novel**, a **nonfiction book**, and a **publication** (a newsletter, magazine, newspaper or blog). The kind decides the words on screen (chapters and scenes, chapters and sections, or issues and pieces) and which tools appear.

Underneath every screen sit four promises from the original architecture, and they explain most of the decisions in this guide:

1. **Nothing is lost.** Typing is saved within a second, every change is recorded, deleted work can be restored, and backups are made and checked automatically.
2. **Nothing is decided for the author.** Suggestions wait for her. Examples never become decisions. Ink is hers to set.
3. **Everything is connected.** One store of the story feeds the page, the Story Brain, Narrative Zoom, the checks, the Sounding Board and every export.
4. **Writing is always one action away.** Planning is never required before drafting.

### The Main Technologies

| Technology | What it is | What it does here |
| --- | --- | --- |
| **TypeScript** | A programming language: JavaScript with labels on every piece of data, so mistakes are caught before the program runs | Almost all the code is written in it |
| **Electron** | A kit for making desktop programs out of web technology; it bundles a copy of the Chrome browser engine and Node | Makes the program a real Windows program with its own window, Start menu entry and installer |
| **Node** | The engine that runs JavaScript outside a browser | Runs the local service inside the program |
| **Fastify** | A small, fast web server library for Node | The local service that the window talks to |
| **SQLite** (through **better-sqlite3**) | A complete database in a single file | Keeps every book, record, scene and change in your library file |
| **React** | A library for building screens out of small reusable parts called components | Draws every screen in the window |
| **Vite** | A build tool | Turns the window's code into the plain files the program serves |
| **TipTap** (built on **ProseMirror**) | A rich-text editor kit | The page you write on |
| **zod** | A checking library | Checks every piece of data sent to the service before it touches your books |
| **Anthropic's Claude API** | Claude, reached over the internet with an API key | The Sounding Board, only when it is on |
| **Vitest** and **Playwright** | Test runners | Vitest runs the unit tests; Playwright drives a real browser through the real window for the end-to-end tests |
| **electron-builder** | An installer maker | Makes the Windows installers |
| **GitHub Actions** | GitHub's build machines | Run every test and build both installers each time main changes |

### How the Pieces Fit Together

The program has three layers, and it helps to picture them as a house:

```
 ┌──────────────────────────────────────────────────────────────┐
 │  THE DESKTOP SHELL (electron/)                               │
 │  The house itself: the Windows program, its window,          │
 │  the file dialogs, the secure key storage.                   │
 │                                                              │
 │   ┌───────────────────────┐        ┌──────────────────────┐  │
 │   │ THE WINDOW (src/ui)   │  asks  │ THE LOCAL SERVICE    │  │
 │   │ Every screen you see. │ ─────► │ (src/server)         │  │
 │   │ React, TipTap.        │ ◄───── │ A private web server │  │
 │   │ Holds nothing for     │ answers│ on 127.0.0.1 only.   │  │
 │   │ long; asks for        │        │ Checks every request.│  │
 │   │ everything.           │        └──────────┬───────────┘  │
 │   └───────────────────────┘                   │              │
 │                                    ┌──────────▼───────────┐  │
 │                                    │ THE CORE (src/core)  │  │
 │                                    │ Every rule about     │  │
 │                                    │ your books. No       │  │
 │                                    │ screens in it.       │  │
 │                                    └──────────┬───────────┘  │
 │                                    ┌──────────▼───────────┐  │
 │                                    │ YOUR LIBRARY         │  │
 │                                    │ library.sqlite3      │  │
 │                                    └──────────────────────┘  │
 └──────────────────────────────────────────────────────────────┘
```

When you click something, the **window** sends a small request to the **local service**, the way a web page talks to a website, except the "website" lives inside the program and nothing leaves your computer. The service checks the request, hands it to the **core**, the core reads or changes your **library** file, and the answer comes back to the window, which redraws what changed.

**Why it is built in layers.** The core has no screens in it, so the same rules run in the program and in the tests, and a bug in a screen cannot damage your data by going around the rules. The service sits between them as a gatekeeper. The window can be rebuilt or restyled without touching how your books are kept.

## Words You Will Meet

| Word | What it means |
| --- | --- |
| **API** | A set of requests one part of a program accepts from another. The local service's API is its list of routes. |
| **API key** | A secret password-like string that lets the program use Claude. Yours is kept in Windows' secure storage. |
| **Archive** | One book saved as a single file with its whole history, which you can keep anywhere and bring back in from the Library. |
| **Artifact** (GitHub) | A file a GitHub build keeps for download, such as an installer. |
| **Backup** (snapshot) | A complete, checked copy of your whole library file. |
| **Batch** | A group of changes made together, kept as one step in the Story Trail and undone together. |
| **Branch** | A separate line of work in git. `main` is the line that builds the installers; `guide-rebuild` is the line work happens on first. |
| **Build** | Turning the source code into something that runs: the window's files, the desktop shell, the installer. |
| **Commit** | One saved step in the project's history, with a message saying what changed. |
| **Component** | A reusable piece of a screen in React, such as a button or the Article Card. |
| **Core** | The part of the program that holds the rules about your books (`src/core`). |
| **Edition** | Which program a build is: Story Canon or Mosaic & Ink. |
| **End-to-end test** (e2e) | A test that drives the real window the way you would, clicking and typing. |
| **git** | The tool that keeps every version of the code and lets you go back to any of them. |
| **GitHub** | The website where the code lives (`github.com/yoallen/novel-studio`) and where the installers are built. |
| **Installer** | The Setup .exe file that puts the program on a computer. |
| **Journal** | The record of every change to your library: what changed, from what, to what, when, and by whom. The Story Trail reads it. |
| **Library** | Your file of books: `library.sqlite3`. |
| **Local service** | The private web server inside the program (`src/server`). |
| **Localhost / 127.0.0.1** | The address that means "this computer". Nothing outside your computer can reach it. |
| **Migration** | A one-time change to the shape of the library (a new table or column), run when a newer version opens an older library. |
| **npm** | Node's tool for downloading the outside libraries a project uses and running its commands. |
| **Port** | A numbered door on a computer that a service listens at. Story Canon uses 47321 and Mosaic & Ink 47331. |
| **Push** | Sending commits from your copy of the code up to GitHub. Pushing to `main` builds new installers. |
| **Repository** (repo) | The project's folder of code and its whole history, on GitHub. |
| **Route** | One kind of request the service accepts, such as "give me this scene" or "save this card". |
| **Schema** | The shape of the database: its tables and their columns. Each schema has a version number. |
| **Soft delete** | Marking something deleted instead of erasing it, so it can come back. Almost everything in the program is soft-deleted. |
| **Table** | One list inside the database, such as `scenes` or `chapters`, made of rows and columns. |
| **Token** | A random secret made fresh every time the program starts. The window must show it with every request, so no other program can talk to the service. |
| **TypeScript check** (typecheck) | A pass over all the code that catches mistakes before anything runs. |
| **Unit test** | A small, fast check of one part of the core or the service, with no window. |
| **WAL** | "Write-ahead log": SQLite's crash-safe way of saving. While the program is open you will see `library.sqlite3-wal` and `-shm` files beside the library; they are part of it. |

## Reading Code Without Being a Programmer

**Difficulty: Easy.** You do not need to write code to read it well enough to find your way. Here is what you will see in almost every file, using a real piece of `src/core/press.ts`:

```ts
// Keep this piece exactly as it stands now, word for word, under a name. Nothing on the page changes.
keepVersion(sceneId: string, name?: string) {
  const p = this.piece(sceneId);
  ...
  return this.setPiece(sceneId, { kept: [...p.kept, v] });
}
```

- **Lines starting with `//`**, and text between `/*` and `*/`, are **comments**: notes for people. The program ignores them. Every file starts with one that says what the file is for. They are the best place to start reading.
- **`import ... from '...'`** at the top of a file says which other files this one uses. It is how you trace what depends on what.
- **A function** (here `keepVersion`) is a named job: it takes some inputs in parentheses and gives back an answer. Most of the work happens inside functions.
- **`sceneId: string`** is TypeScript's label: `sceneId` must be text. `name?:` with a question mark means it is optional. These labels are what the typecheck uses to catch mistakes.
- **`const`** introduces a named value, here `p`, the piece's card.
- **`return`** is the answer the function gives back.

**Files ending in `.tsx`** are screens: they mix TypeScript with something that looks like HTML (`<button>`, `<p>`), which is what React draws. **Files ending in `.ts`** are logic with no screen. **`.css`** files are styles: colors, fonts, spacing. **`.md`** files are writing (this guide, the User's Guide). **`.json`** files are data.

**A good first exercise.** Open `src/brand.ts`. It is short, it holds every word that speaks for the product, and the comment at its top says so. Then open `src/ui/clock.ts`, where your rule about a.m. and p.m. lives as code.

## Following One Sentence From Your Keyboard to Your Disk

**Difficulty: Easy.** The best way to understand the program is to follow one action all the way through. Here is what happens when you type a sentence on the page:

1. **You type** in the Writing Room. The page is a TipTap editor in `src/ui/Editor.tsx`.
2. **Under a second after you pause**, the editor sends the whole scene's text to the service: a request to the autosave route. The indicator says **Saved**.
3. **The service** (`src/server/app.ts`) checks the request: it came from this computer, it carries the token, it is properly formed. Then `src/server/routes.ts` checks the data itself with zod.
4. **The core** (`src/core/manuscript.ts`) writes the text into the **autosave journal**, a table that holds keystroke-level drafts so a crash never loses more than a moment.
5. **After a longer pause**, when you leave the scene, or when you close the window, the editor asks for a **commit**: the core saves the scene's text for real, keeps the previous text as a **revision** (Earlier Versions), counts the words, and writes the change into the **journal** as one batch, which the Story Trail can show and undo.
6. **SQLite** writes it to `library.sqlite3` with `synchronous = FULL`, which means the write is on the disk before the program carries on.
7. **Every thirty minutes** while there are changes, and again when you close, a **backup** of the whole library is made, checked for damage, and kept in your Backups folder.
8. **If you share between computers**, a few quiet minutes later the book is copied, compressed and checksummed, to the shared folder.

If two windows ever try to save the same scene, the second save is refused with both texts kept, because every scene carries a version number and a save based on an older one is never allowed to overwrite a newer one.

# Part 2: The Program, Section by Section

Each section below covers one part of the program the way a writer would name it. For each one:

- **What it does**, in plain words.
- **Where it lives**, the files.
- **What it depends on, and what depends on it.** This is what tells you how far a change or a break can reach.
- **Why it was built this way**, including the decisions made and the alternatives passed on, so nobody undoes a choice without knowing why it was made.

The sections run from the outside of the house inward, then through the rooms.

## 1. The Two Editions

**What it does.** Makes two programs, Story Canon and Mosaic & Ink, from one codebase.

**Where it lives.** `src/edition.ts` (used by the tests and the development server), `src/edition.canon.ts` and `src/edition.mosaic.ts` (the two real choices), `src/brand.ts` (every word that names the product), `src/editionText.ts` (text that differs between them), `vite.config.ts` and `scripts/build-electron.mjs` (where the build picks one), `build/mosaic.builder.cjs` (the Mosaic & Ink installer's settings).

**How it works.** Every screen that needs to know which program it is reads two switches from `edition.ts`: `HAS_AI` (is the Sounding Board available right now) and `HAS_CONVERSATIONS`. When the window or the desktop shell is built, the build tool quietly swaps `edition.ts` for one of the two real files, according to `STORY_EDITION` (`mosaic` for Mosaic & Ink, anything else for Story Canon). In Mosaic & Ink the switches start off and turn on when the writer turns the Sounding Board on in Settings; the window then reloads so every screen is drawn for the new setting.

Text that differs, mostly in the User's Guide, is marked in place with hidden comments: `<!--ai-->...<!--/ai-->` for words that only appear when the Sounding Board is on, `<!--canon-->...<!--/canon-->` for words only in Story Canon, and their opposites. `editionText.ts` reads those marks.

**Depends on.** Nothing; it is the first thing everything else asks.

**Depended on by.** Almost every screen, the Sounding Board code, the guide, and the installers. `tests/edition.test.ts` proves that Mosaic & Ink's guide, with the switch off, mentions the Sounding Board only on its own Settings page, and that no link in either guide is dead.

**Why it was built this way.**

- **One codebase, not two copies.** Two copies would drift apart; every fix would have to be made twice, and one day one of them would be forgotten. One codebase means a fix lands in both programs at once.
- **The edition is chosen when the program is built, not by a setting the user can change.** A setting could be flipped by accident or by a determined user, and Mosaic & Ink must never show a trace of Story Canon's own book or wording. The build itself checks it: on GitHub, a build whose window still mentions `STORY_EDITION` is stopped, because that would mean the swap did not happen and the wrong program would ship.
- **Mosaic & Ink keeps the Sounding Board inside, switched off,** rather than having it removed. Decided December 1, 2026: a writer who wants it turns it on, and nothing has to be reinstalled.
- **`brand.ts` holds every product word.** Mosaic & Ink was called Writeous until December 2, 2026. Because every name lives in one file, the rename touched one file, and the desktop shell moved the old library folder to the new name on first open.

## 2. The Desktop Shell

**What it does.** Makes the program a Windows program: starts the local service, opens the window onto it, shows file dialogs, keeps your API keys in Windows' secure storage, and runs the Research Room's walled-off browser.

**Where it lives.** `electron/main.ts` (the shell), `electron/preload.cjs` (the only bridge between the window and the computer), `electron/research.ts` (the Research Room's browser).

**How it works.** When you open the program, `main.ts`:

1. Names the program and its folder (`%APPDATA%\Story Canon` or `%APPDATA%\Mosaic & Ink`).
2. Refuses to open a second copy; a second launch just brings the first window forward.
3. Picks a port, the same one every time when it can (47321 or 47331), so the window's memory of your last open book carries over.
4. Makes a fresh random token, starts the local service with your library file, backup folder and keys, and opens one window at `http://127.0.0.1:<port>/#t=<token>`.
5. Keeps the window to its own pages: any link to the web opens in your own browser instead.
6. On close, asks the window first if How Did Today Feel? is listening, then waits for the last backup and a clean close of your library.

If it cannot start, it writes the reason to the log file and shows "could not start. Your work is safe."

**Depends on.** The local service (`src/server/app.ts`), `brand.ts` and `edition.ts`.

**Depended on by.** The installer, and every feature that needs the computer itself: choosing a folder, saving an export, the spelling check, the Research Room, and the Sounding Board and online voices (for their keys).

**Why it was built this way.**

- **Electron over a web app.** A web app would put your books on someone else's server. You wanted a real Windows program that works offline, with an installer, and your books on your own computer.
- **Electron over lighter kits (such as Tauri).** Electron ships the same browser engine everywhere, so what the tests see is what you see, and it has mature, free tools for building Windows installers automatically.
- **Keys in Windows Data Protection,** never in the library or in a plain file. A backup or an archive you email to yourself can never carry your API key.
- **The window is locked down** (no direct access to the computer; `preload.cjs` offers exactly four things: choose a folder, save a file, the spelling words, show a file). If a page inside the window were ever compromised, it still could not reach your files.

## 3. The Local Service and Its Security

**What it does.** The private web server inside the program. It answers every request from the window, checks that each one is genuine and well formed, and hands it to the core.

**Where it lives.** `src/server/app.ts` (starting the service, the security checks, automatic backups and sharing), `src/server/routes.ts` (every route, about 340 of them, grouped by area with a comment over each group), `src/server/dev.ts` (starting it for development and tests), `src/server/fake-ai.ts` (a pretend Claude for the end-to-end tests).

**How it works.** Every request must pass these checks before anything is read or written:

- It comes to `127.0.0.1` or `localhost` at the right port. The service listens only on 127.0.0.1, so no other computer can reach it at all.
- It carries this launch's token. The token is given to the window once, in the part of the address after `#`, which is never sent anywhere or saved.
- A request that changes something must be JSON and come from the program's own page. This blocks a web page you visit from quietly sending requests to the program.
- Its data passes the route's zod check: the right fields, the right types, nothing too long.
- Errors never show the program's insides; they say what went wrong in plain words.

`app.ts` also runs the **automatic backups** (every thirty minutes while there are changes, and on close) and **sharing between computers** (a look every minute, a share after five quiet minutes, and on close).

**Depends on.** The core, every part of it.

**Depended on by.** The window, and the end-to-end tests.

**Why it was built this way.**

- **A local web service instead of the window calling the core directly.** It means the exact same code runs in the program, in the unit tests (which call the routes) and in the end-to-end tests (which drive the window against the real service). It also puts one gate, with one set of checks, in front of your data.
- **"Local-first is not automatically secure."** A service on your own computer can still be reached by other programs or by web pages you visit, which is why it has the token, the Host check and the Origin check. These were part of the first day's work in October 2026 and have tests of their own (`tests/api.test.ts`).

## 4. The Store: The Database, the Journal and Migrations

**What it does.** Keeps everything in one SQLite file, records every change in the journal so any change can be inspected and undone, and upgrades the library's shape when a newer version opens it.

**Where it lives.** `src/core/store.ts` (the database, batches and the journal), `src/core/schema.ts` (the tables and every migration, in order), `src/core/backup.ts` (backups, archives, and the copy kept before an upgrade).

**How it works.**

- **One file.** `library.sqlite3` holds every book. SQLite runs in WAL mode with full syncing, so a power cut cannot corrupt it.
- **Batches and the journal.** Every change happens inside a batch: one transaction (all of it is saved or none of it is), one entry in the history. The journal records the table, the record, the field, the value before and after, who made it and why. The Story Trail reads the journal, and Undo applies a batch in reverse.
- **Soft deletes.** Deleting a record or a scene sets a `deleted_at` mark instead of erasing it, so it can come back.
- **Versions on records.** Editable rows carry a `version` number. A save based on an older version is refused, so two windows can never silently overwrite each other.
- **Migrations.** `schema.ts` holds a numbered list of changes to the library's shape (version 1 is the first day's tables; version 14 added the `press` table for nonfiction and publications). When the program opens a library, it runs, in order, every migration the library has not had yet, each inside its own transaction. If one fails, that one is rolled back and nothing is half-changed. A library made by a *newer* version is refused by an older one with the message "This data was created by a newer version of the app."
- **The copy before an upgrade.** Since December 7, 2026: before any migration runs on an existing library, a copy of it, exactly as the older version left it, is saved beside your backups with "before-upgrade" in its name. The five most recent are kept. This is what makes going back to an older version possible (Part 7).

**Depends on.** better-sqlite3.

**Depended on by.** Every part of the core.

**Why it was built this way.**

- **SQLite over loose files.** A folder of documents can be half-written when the power goes; SQLite saves all of a change or none of it, and one file is easy to back up and move.
- **SQLite over a database server.** A server would need installing and running, and would be one more thing to break. SQLite is a file and needs nothing.
- **A journal of every change** instead of just keeping the latest values. It is what makes the Story Trail, Undo at the level of one field, and "where did this come from?" possible, and it fulfills "Nothing is lost."
- **Never edit a shipped migration; add a new one.** Libraries on your computers have already run the old ones. Changing an old one would leave different computers with differently shaped libraries.

## 5. The Story Brain, and Ink and Pencil

**What it does.** Keeps everything the story knows (characters, places, events, research, themes and every kind she adds) as records made of **statements**, each with where it came from and when, so decisions have a history and competing ideas can stand side by side.

**Where it lives.** `src/core/brain.ts` (projects, records, statements, links, capture), `src/core/templates.ts` (the built-in fields for each kind), `src/core/relations.ts` (how each kind of connection reads both ways), `src/core/labels.ts` (the on-screen words for statuses), `src/core/trailwords.ts` (the Story Trail in a writer's words), `src/ui/StoryBrain.tsx`, `src/ui/ElementPage.tsx`, `src/ui/NotesView.tsx`, `src/ui/CaptureDialog.tsx`, `src/ui/AddToBrain.tsx`, `src/ui/status.tsx`.

**How it works.** A record's content is a set of statements, one per fact: "Marisol / what she wants / to be left alone". Each statement has a status:

- **Decided** (stored as Established): set in ink. Only the author can make one.
- **Developing** and **Still Open**: pencil. Several Developing statements can stand side by side as competing possibilities.
- **Example**: an illustration, never promoted to a decision by any import or summary.
- **Suggestion** (Proposed): from the Sounding Board or an import, waiting for her.
- **Set Aside**: kept, never deleted.

The current value of a field is the newest statement not replaced by another; older ones form its timeline. Mosaic & Ink shows these in the writer's own voice ("I've got it" for ink, "I'll think about it" for pencil).

**Depends on.** The store, the settings (for her chosen status words), the catalog and the methods (for fields that switch on).

**Depended on by.** Almost everything: the page's Remind Me, continuity, Narrative Zoom, the Ripple Effect, the Sounding Board, the mosaic, exports, and the tests.

**Why it was built this way.**

- **Statements with history, not a form with boxes.** A form overwrites; you lose what you thought before. Your planning works by trying possibilities and deciding later, sometimes changing your mind, and the program had to keep that whole history, the same way you keep a decision history in The Story Bible.
- **Only the author sets ink.** Principle from the start: "Story Canon remembers. The author decides."

## 6. The Manuscript and How Saving Works

**What it does.** Keeps the book's chapters and scenes (issues and pieces, or chapters and sections), the prose itself, every earlier version of each scene, and the crash-safe journal of what you are typing right now.

**Where it lives.** `src/core/manuscript.ts`, `src/ui/Editor.tsx` (the page), `src/ui/Desk.tsx` (the Writing Room around it), `src/ui/flush.ts`, `src/ui/pageSheets.ts`, `src/ui/pageBreak.ts`, `src/ui/laterMarks.ts`, `src/ui/RevisionsDialog.tsx`, `src/core/later.ts`, `src/core/pages.ts`, `src/core/replace.ts`, `src/core/cleantext.ts`.

**How it works.** See Following One Sentence, in Part 1. In short: a pause of under a second saves to the autosave journal; a longer pause, leaving the scene or closing commits a revision. Prose is kept twice: as a structured document (so italics and paragraphs survive) and as plain text (for search and counts). Pages are drawn every 250 words but are never part of the text. Notes left `[[like this]]` stay in the text but never count as words.

**Depends on.** The store, the settings.

**Depended on by.** Progress, the coach, continuity, Narrative Zoom, exports, Read It Back, the mosaic, the Authorship Record, sharing.

**Why it was built this way.**

- **TipTap over a plain text box.** A plain box cannot keep italics, headings and page breaks reliably; TipTap keeps a proper document underneath, which is also what exports read.
- **Two levels of saving.** Saving a full revision on every keystroke would bury Earlier Versions in thousands of tiny steps; saving only on leaving would risk your typing. The journal gives both: nothing lost, and versions that mean something.
- **Pages drawn, never stored.** If page breaks were part of the text, every edit would shuffle them and every export would carry them. Drawing them keeps the text clean.

## 7. Structure, Narrative Zoom, the Ripple Effect and Continuity

**What it does.** Beat sheets as lenses on the book (never forced on it); placement of beats for any length; moving between the whole story and a single page; showing what a move would affect before it happens; and the continuity checks (viewpoint, the two timelines, who knows what, clues and payoffs, storylines).

**Where it lives.** `src/core/structure.ts`, `src/core/structures.ts`, `src/core/methods.ts`, `src/core/zoom.ts`, `src/core/ripple.ts`, `src/core/continuity.ts`, `src/core/cast.ts`, `src/core/lenses.ts`, `src/core/turn.ts`, `src/core/storytime.ts`, the beat data in `src/core/data/`, and on screen `src/ui/NarrativeZoom.tsx`, `src/ui/ContinuityViews.tsx`, `src/ui/ValueSquare.tsx`, `src/ui/EditorsDesk.tsx`.

**Depends on.** The Story Brain, the manuscript, the settings.

**Depended on by.** Where Was I? (the book map), Remind Me, the coach, the Sounding Board, the Pitch Kit.

**Why it was built this way.**

- **Beat sheets are data, not code.** Save the Cat, the Hero's Journey and the rest are lists the program reads, so a new one (including one of your own, in My Methods) needs no programming.
- **Lenses, never requirements.** You removed Your Book Map because it forced Save the Cat beats on every writer ("release the mile markers"). The structure tools point and offer; nothing is required before writing.
- **The Ripple Effect only reports.** Its findings are review items. It never edits the story itself, because a program that changes your story on its own breaks "Nothing is decided for the author."

## 8. The Writing Helps

**What it does.** Everything around the page that helps you write: Where Was I? and the Next Writing Action, progress and pushes, the coach, Remind Me and High Beam, New on Your Pages, the Scratch Pad, Read It Back and Read Aloud, the Dictionary and Thesaurus, The Café, Self-Editing, Find and Replace, Door Closed, sprints.

**Where it lives.** In the core: `writing.ts`, `progress.ts`, `goals.ts`, `coach.ts`, `remind.ts`, `found.ts`, `pad.ts`, `readaloud.ts`, `voices.ts`, `words.ts`, `cafe.ts`, `selfedit.ts`, `revise.ts`, `checkin.ts`. On screen: `Home.tsx`, `Progress.tsx`, `Coach.tsx`, `RemindMe.tsx`, `FoundPanel.tsx`, `ScratchPad.tsx`, `ReadBack.tsx`, `BookReader.tsx`, `WordsPanel.tsx`, `Cafe.tsx`, `Sprint.tsx`, `Door.tsx`, `CheckIn.tsx`, `LaterList.tsx`, `Ink.tsx`.

**Depends on.** The manuscript, the Story Brain, structure, settings.

**Depended on by.** Mostly nothing else; these are the leaves of the tree. A break here rarely spreads.

**Why it was built this way.**

- **Rules, not AI, wherever a rule will do.** The coach, Self-Editing, New on Your Pages, Read It Back's echoes and Remind Me all work with no Sounding Board and nothing sent anywhere. That is what makes Mosaic & Ink complete with the Sounding Board off, and it means they work offline.
- **They point; they never change a word.** Every revision lens finds places to look. Your rule that no critique appears while drafting is built in: Self-Editing is never shown while you draft, and Door Closed silences judgment for a day.
- **The dictionary is built in** (Princeton's WordNet, offline, no ads) because a dictionary website would send your words away and show you advertising.

## 9. Projects, Kinds, Setup and Settings

**What it does.** The Library and its shelf; the three kinds of project and the words each one uses; Novel Setup, Book Setup and Publication Setup with their kits; and each book's Settings.

**Where it lives.** `src/kinds.ts` and `src/ui/vocab.ts` (the kinds and their words: `V().chapter`, `V().Scene` and so on), `src/core/catalog.ts`, `src/core/setup.ts`, `src/core/settings.ts`, `src/core/kits.ts`, `src/core/descriptions.ts`, `src/core/books.ts`, and on screen `Library.tsx`, `NovelSetup.tsx`, `StarterKit.tsx`, `BookPlan.tsx`, `PublicationSetup.tsx`, `SettingsView.tsx`, `VersionSettings.tsx`, `SeedStart.tsx`.

**How it works.** A project's kind is stored in its profile. When a project opens, the window sets the vocabulary, and every screen asks `V()` for its words, so a publication says "issue" and "piece" wherever a novel says "chapter" and "scene". Every setting has a default, so a new book of any kind works at once.

**Depends on.** The store, the Story Brain.

**Depended on by.** Every screen (through the words) and every tool that switches on or off.

**Why it was built this way.**

- **One program for all three kinds.** You decided on December 6, 2026 that nonfiction and publications belong in Mosaic & Ink, not a separate program: you write all three, and one library, one guide and one set of habits serve them.
- **Words from one place.** If every screen chose its own words, a publication would say "scene" somewhere forever. One vocabulary means a kind's words change everywhere at once.
- **Kits fill in choices; they never add or remove anything you wrote.** A kit is a starting point, and every part of it stays yours to change.

## 10. Nonfiction and Publications

**What it does.** The Article Card beside a piece (with the writer's side: What Kind of Piece, Thinking It Through, The Outline, Reading My Own Draft, Does It Hold Together?), the issue's card, the Chapter Card for nonfiction, the Editorial Calendar, The Back of the Book, The Media Kit, the book proposal, Fact-Check, and the desks on Where Was I?.

**Where it lives.** `src/core/press.ts` (all the data and rules), `src/ui/Press.tsx` (the cards, the calendar, the Back of the Book, the Media Kit), `src/ui/pressTeach.ts` (all the teaching, with examples from The Port Ellery Packet and Keeping the Light), `src/ui/HomeDesks.tsx`, `src/ui/PublicationSetup.tsx`, `src/ui/BookPlan.tsx`, and the publication parts of `src/core/io/exporter.ts` (headline and dek, the email newsletter format).

**How it works.** Everything lives in one table, `press`. Each row is either a **card** for one unit (a piece's Article Card, an issue's card, a nonfiction chapter's card, tied to its scene or chapter) or a **list** the project keeps (the masthead, departments, corrections, bibliography, permissions, real people, index terms, the proposal, the media kit). The contents of each row are stored as one block of JSON, and `press.ts` cleans every block on the way in, so a bad value can never be stored.

**Depends on.** The manuscript and the store.

**Depended on by.** Where Was I?, Remind Me, the mosaic (an issue set to Sent is a gold piece), exports, the Sounding Board's context.

**Why it was built this way.**

- **One table of JSON blocks rather than a table for every card and list.** These cards changed many times in a few days as your thinking grew (the writer's side came from your ChatGPT coaching conversations on December 6). A new field in a JSON block needs no migration; a new column in a table does. The cost: the database cannot search inside the blocks easily, which these cards never need.
- **Not every piece needs a thesis.** The card asks what kind of piece it is first, and shapes the thinking to that kind, from your principle: "Not every writer begins with something to say. Sometimes a writer begins with something to understand."

## 11. Import and Export

**What it does.** Brings work in (Word, RTF, Markdown and text manuscripts; planning documents; your plotting spreadsheets; Claude and ChatGPT chat exports) and sends it out (Word, RTF, text, Markdown, PDF, EPUB, OpenDocument, a web page, an email newsletter), with Book Design for print and e-book.

**Where it lives.** `src/core/io/` (one file per job; `blocks.ts` is the shared text model every importer reads into and every exporter writes from), `src/ui/FilesView.tsx`, `src/ui/BookDesign.tsx`.

**Depends on.** The manuscript, the Story Brain, settings.

**Depended on by.** Nothing; nothing else in the program needs import or export.

**Why it was built this way.**

- **Proposals first, checking after.** An import proposes chapters, scenes and records, and nothing lands until you approve. After any import or export, the program reads the result back and checks every word is there.
- **Every format says up front what it cannot keep.** A plain text file cannot keep italics; you are told before, not discovered after.
- **One shared text model** means a new format needs one reader or one writer, not one for every pairing.
- **Book Design's preview and the PDF come from the same typesetter,** so what you see is what prints.

## 12. The Sounding Board and Conversations

**What it does.** The AI collaborator: a thinking partner, never a ghostwriter. Ask About This, reading new pages, how-did-today-feel replies and what-ifs, and in Story Canon the Conversations view where planning chats are kept word for word.

**Where it lives.** `src/core/ai.ts` (the collaborator: what it reads, what it may do, how its suggestions arrive), `src/core/keepswriting.ts` (the rules that keep the writing the writer's), `src/core/boardreads.ts`, `src/core/pagereader.ts`, `src/core/conversations.ts`, `src/core/io/chat-exports.ts`, and on screen `ConversationsView.tsx`, `PageOffers.tsx`, `askAbout.ts`.

**How it works.** When you ask, the program gathers your latest decisions, guardrails and open questions (and your pages only if you have chosen to share them), sends them to Claude with your key, and turns anything Claude suggests into a **Suggestion** that waits for you. The model is set in `ai.ts` (`claude-opus-5-5` by default; each book can choose another in Settings).

**Depends on.** Nearly the whole core (it reads widely), the edition switches, and your key from the desktop shell.

**Depended on by.** Nothing essential; with it off, everything else works.

**Why it was built this way.**

- **It proposes; it never decides.** Everything it offers enters as a suggestion. Decided in the first requirements, and checked by tests.
- **It does not draft your book.** `keepswriting.ts` holds the rules that keep it coaching rather than writing.
- **Off until turned on in Mosaic & Ink,** and your words leave the computer only when you invoke it, and the screen says so.

## 13. Backups, Archives and Sharing Between Computers

**What it does.** Automatic and manual backups; archives of one book; sharing books between your computers through OneDrive; notes from the road.

**Where it lives.** `src/core/backup.ts`, `src/core/sync.ts`, `src/core/roadnotes.ts`, `src/ui/SyncViews.tsx`, the Backups section of `SettingsView.tsx`.

**How it works.** Backups: see Part 4. Sharing: each computer keeps its own library; when a book changes, it adds a compressed, checksummed copy of that book to the shared folder. It never writes into a file another computer made, so OneDrive can never corrupt anything. When only one computer changed the book, the newer copy comes in on its own, after a backup. When both changed it, the program stops and asks which stays the main one, and keeps the other beside it on both computers.

**Depends on.** The store.

**Depended on by.** The desktop shell's close (it waits for the last backup and the last share).

**Why it was built this way.**

- **A shared folder, not a cloud server.** A server would mean an account, a monthly cost, and your books on someone else's computer. Your own OneDrive is already there.
- **Whole-book hand-off, not merging line by line.** Merging two sets of changes to the same book can go wrong in ways that are hard to see. Handing off whole books, and asking when both changed, can never silently mix two versions.
- **Counts, never clocks.** Two computers' clocks can disagree; counting how many times each has shared cannot.

## 14. The Window

**What it does.** The frame around every screen: the header, the Views list, the Story Strip, the book cloth and bindings, the notebook pages pattern, the pen drawings, The Living Mosaic, the Wall Display, Search, the Story Trail, the Research Room and the Mood Board.

**Where it lives.** `src/ui/main.tsx` (where the window starts), `src/ui/App.tsx` (the frame and which screen is showing), `src/ui/api.ts` (how the window talks to the service), `src/ui/theme.css` (every style), `src/ui/Pages.tsx`, `src/ui/bindings.ts`, `src/ui/Ink.tsx`, `src/ui/penGeometry.ts`, `src/ui/bookShape.ts`, `src/ui/LivingMosaic.tsx` with `src/core/mosaic.ts`, `src/ui/Wall.tsx`, `src/ui/SearchView.tsx`, `src/ui/Records.tsx`, `src/ui/ResearchRoom.tsx`, `src/ui/MoodBoard.tsx`.

**How it works.** `App.tsx` keeps what every screen shares (the open project, its settings, how to open a scene or another view) and hands it to each screen as `ctx`. Every screen asks the service for what it shows and redraws when it changes.

**The aesthetic, in code.** `theme.css` defines the writer's study: paper ground, purple cloth, Caslon for body and display, Just Another Hand for the coach's pen only, ink and pencil and pink for status, the five jewels for the mosaic. The design system (`docs/design/system`) is the rulebook every screen follows; `CLAUDE.md` holds your standing rule to check every build against it, from real screenshots, before it reaches you.

**Depends on.** The service (through `api.ts`), `vocab.ts`, `edition.ts`.

**Depended on by.** You.

**Why it was built this way.**

- **React over hand-written pages.** The program has many screens that share parts (fields, teaching folds, page tabs); React builds them from shared components, so a fix to one part fixes it everywhere.
- **No progress bars or boardroom charts.** Progress is drawn in one pen line, a shelf of books and the mosaic, by your rule.
- **Nothing fetched from the internet.** Fonts and everything else ship inside the program, so it looks the same offline and leaks nothing.

## 15. Teaching and the Guide

**What it does.** The User's Guide inside Help, the teaching beside every field (what it is, why it matters, the common mistake, an example), Common Things You Can Do Here and the How To lessons, and the first-visit welcome in each room.

**Where it lives.** `src/ui/guide/` (the guide, one chapter per file), `src/ui/fieldteach/` (field teaching), `src/ui/pressTeach.ts` (publication and nonfiction teaching), `src/ui/Help.tsx`, `src/ui/Teach.tsx`, `src/ui/lessons.ts`, `src/ui/HowTo.tsx`, `scripts/guide-reference.mts` (builds the guide's Every Kind and Every Field chapter from the field teaching).

**Depends on.** `editionText.ts` for the edition marks; `vocab.ts` for the kind's words.

**Depended on by.** Every screen with a Learn More or How to Write It.

**Why it was built this way.**

- **The guide is part of the program, not a website.** It works offline and always matches the version you have. Your rule: the guide and the screen always use the same words, and every user-facing change updates the guide.
- **Teaching follows your standard:** name the move, define the term, why it works, the common mistake, then an example. Every example follows the canon of The Keeper of Gull Point, the guide's own novel, never your real books.

## 16. Many Books: The Shelf, Series, Companions and the Practice Book

**What it does.** Several books at their own stages; Series Memory (what the books before this one know); companion novels that share events; Bring From Another Novel; and the Practice Book (The Keeper of Gull Point, made real so a writer can try anything without touching her own books).

**Where it lives.** `src/core/books.ts`, `src/core/series.ts`, `src/core/companions.ts`, `src/core/practice.ts`, `src/ui/CompanionNovels.tsx`, and the Library.

**Depends on.** The Story Brain, the manuscript.

**Why it was built this way.** A writer's shelf holds more than one book, and some of them belong together. Keeping each shared event once, with each book saying how it tells it, means companion books can never disagree by accident.

## 17. The Tests

**What it does.** Proves the program works, every time it changes.

**Where it lives.** `tests/` (about 80 files of unit tests, nearly 480 checks, run in about a minute) and `tests/e2e/` (about 70 end-to-end tests that drive the real window, run in about six minutes).

**How it works.** The unit tests make a fresh, throwaway library for each test and check the core and the service. The end-to-end tests build the window, start the real service with a throwaway library and the pretend Claude, and click and type through the program the way you would. On GitHub, the typecheck and the unit tests run before any installer is built; if they fail, no installer is made.

**Why it was built this way.** "Nothing is reported as working unless a test that exercises the running service proves it." Your standing rule adds the screenshots: tests prove it works, and looking at real screenshots proves it looks right.

# Part 3: Every File and Folder

Every file the project keeps, folder by folder, with what it is for. A code file's description is the comment at its top, so this map and the code always say the same thing. This part is written by a script: after a file is added, moved or removed, run `npx tsx scripts/file-map.ts` and it rewrites the map below. A test (`tests/file-map.test.ts`) fails if the map falls behind the files, so it cannot quietly go stale.

Files the build makes, and folders like `node_modules`, are not saved in the project; they are listed under The Folders so you know what they are when you see them.

<!-- file-map:start -->
### The Folders

| Folder | What it holds |
| --- | --- |
| `.github/workflows` | The instructions GitHub follows every time main changes: run the tests, then build and smoke-test both Windows installers. |
| `build` | What the installer builder needs besides the code: the program icon and the Mosaic & Ink installer settings. |
| `docs` | Everything written about the program that is not the program: this guide, the architecture, the requirements, the design system and the plans for later. |
| `docs/competitors` | Screenshots and notes of a competing program, kept for comparison. |
| `docs/design` | The design system, the earlier style guide and the mockups made before screens were built. |
| `docs/design/mockups` | Mockups shown for approval before building, mostly the rounds of The Living Mosaic. |
| `docs/design/mockups/living-mosaic-motifs` | Eight curved tile shapes drawn for a Living Mosaic round, with a page that previews them. |
| `docs/design/system` | The Mosaic & Ink Design System, mirrored from the approved artifact: colors, sizes, spacing, controls and what never to do. |
| `docs/design/system/assets/Logos` | The mosaic tile logos, for day and night. |
| `docs/design/system/components` | One folder per control (button, field, tabs and the rest), each with how to use it and a preview page. |
| `docs/developer-guide` | This Developer Guide. The newest file is the current one; its name carries its version, date and time. |
| `docs/requirements` | The requirements register: every feature traced to your own words, with the sources it came from. |
| `docs/requirements/sources` | The design conversation and story documents, read line by line and registered in sections. |
| `electron` | The desktop shell: the part that makes the program a real Windows program with its own window. |
| `scripts` | Small programs run by hand or by the build: making the desktop bundle, the dictionary, the starter book, the guide reference and this file map. |
| `scripts/wordnet-exc` | WordNet's lists of irregular word forms (ran for run, mice for mouse), used to build the dictionary. |
| `seed` | The starter book that ships inside Story Canon: I Declare War, built from your planning material. |
| `seed/idw/sources` | Your planning documents for I Declare War, kept as the source of the starter book. |
| `src` | The program itself. Everything the window shows and everything the service does. |
| `src/core` | The heart: every rule about your books, with no screens in it. The service and the tests both use it. |
| `src/core/data` | Ready-made data the core reads: the dictionary, beat sheets, the coach's notes. |
| `src/core/io` | Bringing work in and sending it out: Word, RTF, PDF, EPUB, spreadsheets, chat exports and Book Design. |
| `src/server` | The local service: the small private web server inside the program that the window talks to. |
| `src/ui` | The window: every screen, the styles, and how the window talks to the service. |
| `src/ui/fieldteach` | The teaching shown beside every field: what it is, why it matters, the common mistake and an example. |
| `src/ui/guide` | The User's Guide, one chapter per file, shown inside the program under Help. |
| `tests` | The unit tests: checks of the core and the service that run in seconds without a window. |
| `tests/e2e` | The end-to-end tests: a real browser drives the real window against the real service, the way you would. |
| `tests/fixtures` | Sample files the tests read, such as chat exports. |
| `node_modules (not saved in the project)` | The outside libraries the program is built from, downloaded by npm install. Safe to delete; npm install brings them back. |
| `dist (not saved in the project)` | The built window, made by vite build. Safe to delete; the build makes it again. |
| `dist-electron (not saved in the project)` | The built desktop shell, made by npm run build:electron. |
| `release (not saved in the project)` | Where a locally built installer lands. The installers you download come from GitHub instead. |
| `test-results (not saved in the project)` | What a failed end-to-end test leaves behind: a screenshot and a snapshot of the page, for working out what went wrong. |

### Every File, Folder by Folder

#### The Top Folder

| File | What it is for |
| --- | --- |
| `.gitignore` | The list of things git never saves: libraries, builds, test leftovers and every library file, so your books never end up in the project. |
| `CLAUDE.md` | Standing instructions for Claude when working on the program: your aesthetic rules, the two editions, how to test and ship. |
| `package-lock.json` | The exact version of every outside library, so every build uses the same ones. Written by npm; never edited by hand. |
| `package.json` | The program's name, its outside libraries, the commands (npm run ...), and the Story Canon installer settings. |
| `playwright.config.ts` | End-to-end tests drive the real interface against the real local service with a fresh library. |
| `tsconfig.json` | TypeScript's settings: how strictly the code is checked. |
| `vite.config.ts` | The window's build settings. The window is built to plain files that the local service serves, with nothing fetched from the internet, and STORY_EDITION=mosaic builds it as Mosaic & Ink. |
| `vitest.config.ts` | The unit tests' settings: every file in tests/ ending .test.ts, each file in its own process, 20 seconds a test. |

#### `.github/workflows/`

| File | What it is for |
| --- | --- |
| `windows-installer.yml` | The build on GitHub: on every push to main it runs the checks and unit tests, then builds, installs and starts both Windows installers (Story Canon and Mosaic & Ink), and keeps them for download. |

#### `build/`

| File | What it is for |
| --- | --- |
| `icon.png` | The program icon, used for the window, the installer and the Start menu. |
| `mosaic.builder.cjs` | The installer for Mosaic & Ink. Built from the same code as Story Canon, with STORY_EDITION=mosaic set for the window and the desktop shell. The Sounding Board is in it, switched off until she turns it on. |

#### `docs/`

| File | What it is for |
| --- | --- |
| `ARCHITECTURE.md` | The original architecture: the four promises, the stack, the security model and the data model, as agreed in October 2026. |
| `FUTURE.md` | Plans, decisions and what was built when, with your words; the long memory of the project. |

#### `docs/competitors/`

| File | What it is for |
| --- | --- |
| `README.md` | What the competitor says and claims, one entry per sighting. |
| `novelium-book-design-2026-12-04.jpg` | A screenshot of the competitor, kept for comparison. |
| `novelium-facebook-ad-2026-12-04.jpg` | A screenshot of the competitor, kept for comparison. |
| `novelium-site-01.jpg` | A screenshot of the competitor, kept for comparison. |
| `novelium-site-02.jpg` | A screenshot of the competitor, kept for comparison. |
| `novelium-site-03.jpg` | A screenshot of the competitor, kept for comparison. |
| `novelium-site-04.jpg` | A screenshot of the competitor, kept for comparison. |
| `novelium-site-05.jpg` | A screenshot of the competitor, kept for comparison. |
| `novelium-site-06.jpg` | A screenshot of the competitor, kept for comparison. |
| `novelium-site-07.jpg` | A screenshot of the competitor, kept for comparison. |
| `novelium-site-08.jpg` | A screenshot of the competitor, kept for comparison. |
| `novelium-site-09.jpg` | A screenshot of the competitor, kept for comparison. |
| `novelium-site-10.jpg` | A screenshot of the competitor, kept for comparison. |
| `novelium-site-11.jpg` | A screenshot of the competitor, kept for comparison. |
| `novelium-site-12.jpg` | A screenshot of the competitor, kept for comparison. |
| `novelium-site-13.jpg` | A screenshot of the competitor, kept for comparison. |
| `novelium-site-14.jpg` | A screenshot of the competitor, kept for comparison. |
| `novelium-site-15.jpg` | A screenshot of the competitor, kept for comparison. |
| `novelium-site-16.jpg` | A screenshot of the competitor, kept for comparison. |
| `novelium-site-17.jpg` | A screenshot of the competitor, kept for comparison. |
| `novelium-site-18.jpg` | A screenshot of the competitor, kept for comparison. |
| `novelium-site-19.jpg` | A screenshot of the competitor, kept for comparison. |
| `novelium-site-20.jpg` | A screenshot of the competitor, kept for comparison. |

#### `docs/design/`

| File | What it is for |
| --- | --- |
| `style-guide.html` | The earlier style guide draft, before the design system was approved. |

#### `docs/design/mockups/`

| File | What it is for |
| --- | --- |
| `living-mosaic-book.html` | One round of The Living Mosaic mockups, shown for approval. |
| `living-mosaic-circle.html` | One round of The Living Mosaic mockups, shown for approval. |
| `living-mosaic-composition.html` | One round of The Living Mosaic mockups, shown for approval. |
| `living-mosaic-final.html` | One round of The Living Mosaic mockups, shown for approval. |
| `living-mosaic-flowing.html` | One round of The Living Mosaic mockups, shown for approval. |
| `living-mosaic-glass.html` | One round of The Living Mosaic mockups, shown for approval. |
| `living-mosaic-head.html` | One round of The Living Mosaic mockups, shown for approval. |
| `living-mosaic-icon.html` | One round of The Living Mosaic mockups, shown for approval. |
| `living-mosaic-open-ink.html` | One round of The Living Mosaic mockups, shown for approval. |
| `living-mosaic.html` | One round of The Living Mosaic mockups, shown for approval. |
| `scene-card.html` | The scene card mockup. |

#### `docs/design/mockups/living-mosaic-motifs/`

| File | What it is for |
| --- | --- |
| `README.txt` | What the motif shapes are and how they were drawn. |
| `broad-wave.svg` | One motif shape. |
| `double-curl.svg` | One motif shape. |
| `engine.html` | A page that previews the motif shapes fitted as tiles. |
| `long-sweep.svg` | One motif shape. |
| `motif-paths.json` | The eight motif shapes as path data. |
| `motif-sheet.svg` | All eight motif shapes on one sheet. |
| `s-curve.svg` | One motif shape. |
| `short-curl.svg` | One motif shape. |
| `slender-feather.svg` | One motif shape. |
| `tight-spiral.svg` | One motif shape. |
| `wide-fan.svg` | One motif shape. |

#### `docs/design/system/`

| File | What it is for |
| --- | --- |
| `README.md` | The design system's rules in words: the brand, the jewels, type, spacing, lift, and the Never list. |
| `design-system.json` | The design system's description as data, as exported from the artifact. |
| `tokens.json` | The design system's colors, sizes and spacing as data. |

#### `docs/design/system/assets/Logos/`

| File | What it is for |
| --- | --- |
| `README.md` | Which logo to use where. |
| `mosaic-tiles-night.svg` | The mosaic tiles logo, for dark grounds. |
| `mosaic-tiles.svg` | The mosaic tiles logo. |

#### `docs/design/system/components/Button/`

| File | What it is for |
| --- | --- |
| `README.md` | How to use this control, and how not to. |
| `preview.html` | A preview page of this control. |

#### `docs/design/system/components/CoachNote/`

| File | What it is for |
| --- | --- |
| `README.md` | How to use this control, and how not to. |
| `preview.html` | A preview page of this control. |

#### `docs/design/system/components/Cover/`

| File | What it is for |
| --- | --- |
| `preview.html` | A preview page of this control. |

#### `docs/design/system/components/Field/`

| File | What it is for |
| --- | --- |
| `README.md` | How to use this control, and how not to. |
| `preview.html` | A preview page of this control. |

#### `docs/design/system/components/LitList/`

| File | What it is for |
| --- | --- |
| `README.md` | How to use this control, and how not to. |
| `preview.html` | A preview page of this control. |

#### `docs/design/system/components/Sheet/`

| File | What it is for |
| --- | --- |
| `README.md` | How to use this control, and how not to. |
| `preview.html` | A preview page of this control. |

#### `docs/design/system/components/StatusMark/`

| File | What it is for |
| --- | --- |
| `README.md` | How to use this control, and how not to. |
| `preview.html` | A preview page of this control. |

#### `docs/design/system/components/Tabs/`

| File | What it is for |
| --- | --- |
| `README.md` | How to use this control, and how not to. |
| `preview.html` | A preview page of this control. |

#### `docs/requirements/`

| File | What it is for |
| --- | --- |
| `00-decisions-with-claude.md` | Decisions you made while the program was built (D-1, D-2 and on), in your words. |
| `A-principles-brain-characters-ai.md` | Requirements, part A: the principles, the Story Brain, characters and the AI collaborator. |
| `B-writing-ux-platform-io-scope.md` | Requirements, part B: writing, the window, the platform, import and export. |
| `C-architecture-zoom-ripple.md` | Requirements, part C: story architecture, Narrative Zoom and the Ripple Effect. |
| `IDW-story-data.md` | The I Declare War story data register the starter book is built from. |
| `README.md` | How the requirements register was made and how to read it. |
| `verification.md` | How each requirement was checked. |

#### `docs/requirements/sources/`

| File | What it is for |
| --- | --- |
| `section-1.md` | One section of the design conversation, read line by line and registered. |
| `section-2.md` | One section of the design conversation, read line by line and registered. |
| `section-3.md` | One section of the design conversation, read line by line and registered. |
| `section-4.md` | One section of the design conversation, read line by line and registered. |
| `section-5.md` | One section of the design conversation, read line by line and registered. |
| `section-6.md` | One section of the design conversation, read line by line and registered. |
| `section-7.md` | One section of the design conversation, read line by line and registered. |
| `section-8.md` | One section of the design conversation, read line by line and registered. |
| `section-docs-spec.md` | ChatGPT's specification and briefs, registered as its restatements, not your words. |
| `section-docs-story.md` | Your story documents, registered with their own labels. |

#### `electron/`

| File | What it is for |
| --- | --- |
| `main.ts` | The desktop shell. It starts the local service inside the app, on 127.0.0.1 with a fresh token, and opens one window onto it. Her library lives in her user folder; her API key lives in the operating system's secure storage (Windows Data Protection), never in a plain file. |
| `preload.cjs` | The only bridge between the window and the computer: the system's folder picker, saving an exported file, and the computer's spelling check. |
| `research.ts` | The Research Room's browser: a walled-off web view inside the window. Its own in-memory session, so nothing she signs into is kept, and all of it is cleared the moment the room closes. It cannot reach her books, her files or the program's own service. Ads and trackers are blocked unless she allows a site. |

#### `scripts/`

| File | What it is for |
| --- | --- |
| `build-electron.mjs` | Bundles the desktop shell. STORY_EDITION=mosaic builds Mosaic & Ink; anything else builds Story Canon. |
| `build-idw.ts` | Builds the I Declare War starting archive from her real planning material. |
| `build-wordnet.mjs` | Builds the offline Dictionary and Thesaurus from Princeton's WordNet 3.1 (the wordnet-db package): every meaning, its words, its definition and examples, and its links (similar, opposite, broader), packed small into src/core/data/wordnet.json.gz. WordNet license: see node_modules/wordnet-db/LICENSE. |
| `e2e-server.mjs` | Starts the service for end-to-end tests with a throwaway library and a known token. |
| `file-map.ts` | Writes the Developer Guide's file and folder map: every file the project keeps, each with what it is for. A code file's description is the comment at its top, so the code and the guide always say the same thing; other files are described below. |
| `guide-reference.mts` | Builds the guide's reference chapter, "Every kind and every field", from the teaching the program shows beside each field, so the guide and the screens always say the same thing. Run: npx tsx scripts/guide-reference.mts |

#### `scripts/wordnet-exc/`

| File | What it is for |
| --- | --- |
| `adj.exc` | Irregular word forms for one part of speech. |
| `adv.exc` | Irregular word forms for one part of speech. |
| `noun.exc` | Irregular word forms for one part of speech. |
| `verb.exc` | Irregular word forms for one part of speech. |

#### `seed/`

| File | What it is for |
| --- | --- |
| `I Declare War.storycanon.json` | The I Declare War starter book, ready to open. Shipped with Story Canon only. |

#### `seed/idw/sources/`

| File | What it is for |
| --- | --- |
| `I_Declare_War_Character_Breakthrough_Archive_2026-10-14.docx` | One of your I Declare War planning documents, the source of the starter book. |
| `I_Declare_War_Character_Breakthrough_Archive_2026-10-15.docx` | One of your I Declare War planning documents, the source of the starter book. |
| `I_Declare_War_Story_Bible_v5_10-13-26.docx` | One of your I Declare War planning documents, the source of the starter book. |
| `Story_Map_Planning_FULL.md` | One of your I Declare War planning documents, the source of the starter book. |
| `Story_Map_Planning_edited_versions.md` | One of your I Declare War planning documents, the source of the starter book. |

#### `src/`

| File | What it is for |
| --- | --- |
| `brand.ts` | Every word that speaks for the product, in one place. Change them here and the whole program follows. Nothing else needs to be touched: the window title, the Library's title page, the colophon on every page, file metadata, error messages and the Sounding Board all read from this file. |
| `edition.canon.ts` | Story Canon's build. Swapped in for edition.ts by the bundlers. The Sounding Board is always on. |
| `edition.mosaic.ts` | Mosaic & Ink's build. Swapped in for edition.ts by the bundlers. The Sounding Board is built in and starts switched off; the writer turns it on in Settings. |
| `edition.ts` | Which program this build is. One codebase makes two: canon Story Canon, Yolanda's own. The Sounding Board and Conversations are always there. mosaic Mosaic & Ink. The Sounding Board is built in but switched off until the writer turns it on (Settings, page 4 The Sounding Board). |
| `editionText.ts` | Words that differ live side by side in the same text, marked with HTML comments, so the guide reads correctly in either program, with the Sounding Board on or off, and in Markdown viewers. |
| `kinds.ts` | What kind of writing a project holds. One program, one library: a novel, a nonfiction book, or a publication (a newsletter, magazine or paper that comes out again and again). The kind decides the words on screen. |

#### `src/core/`

| File | What it is for |
| --- | --- |
| `ai.ts` | The AI collaborator: a thinking partner, never a ghostwriter. - It reads her latest decisions, guardrails and the open questions before it answers. - Everything it suggests arrives as a suggestion that waits for her. - It never writes into the manuscript, and on anything marked as hers it declines to draft. - It writes sample lines only when she asks, always labeled as an example. - Nothing leaves her computer unless she has turned the Sounding Board on for this novel. |
| `archetypes.ts` | Three lenses on a character, side by side, all optional and all in our own words: the job they do in the plot (the Hero's Journey roles, as Christopher Vogler names them after Joseph Campbell), who they are at heart (the twelve archetypes, after Carl Jung and Carol S. |
| `authorship.ts` | The Authorship Record: how a book was written, read from the program's own saved versions of each scene. Words she typed, words she pasted or brought in (marked as such, and hers to claim), the days she wrote, how each scene grew version by version, and what the Sounding Board did. |
| `backup.ts` | Backups and portable archives. - Snapshot: a consistent copy of the whole database file, verified, with rotation. - Archive: one novel as documented JSON, including history, with checksums. |
| `boardreads.ts` | Two small readings by the Sounding Board, each offered only when it is on: a reply to what she said about today's session (How Did Today Feel?), and what-if questions for a scene whose turn stands still. Each falls back to the rules-based answer when the Sounding Board cannot be reached. Questions, never verdicts. |
| `books.ts` | Many books at once, each at its own stage: the stage of a whole book, completed drafts kept whole so any scene can be compared across drafts, and one view across every book on her shelf. |
| `brain.ts` | The Story Brain: projects, story elements, statements with provenance and a decision timeline, links, and capture (thoughts, questions, ideas). |
| `cafe.ts` | The Café (Yolanda, 2026-12-03): music for the mood of the scene you are writing. The music comes from the program itself, from the writer's own music, or from her streaming playlists, one for each mood. Each scene can carry a mood; a scene without one keeps the mood of the scene before it. |
| `cast.ts` | The cast across the story: where each character is (by your records, viewpoint, and the names on the page), who shares scenes with whom, who has gone quiet, and checks such as the Bechdel test. Everything here points; nothing is decided for her. |
| `castlens.ts` | The Archetypes page: each character seen through the three lenses, an arc question from the Enneagram, and questions for characters who meet, from what each wants and fears. |
| `catalog.ts` | What a novel can be set up with. Every list is optional and every list accepts her own entries. Selections are never decoration: each one switches on fields, views, questions or guidance somewhere in the program. |
| `checkin.ts` | How Did Today Feel?: the coach's answer to what she said about the session she just finished. No stock line: the answer is built from her own choice, her own words and what the session held. No AI needed. (With the Sounding Board on, it can read her words more closely; that comes later.) |
| `cleantext.ts` | Clean text (Yolanda, 2026-12-03): what comes onto her pages carries nothing invisible. Text copied from a chat, a web page or another program can bring characters no one can see: zero-width spaces and joiners, byte-order marks, and unusual spaces. Some people and checkers read those as signs of machine-made text. |
| `coach.ts` | The push coach: during a writing push (any length, such as November and 50,000 words), Where was I?'s Today page carries a short note for the day, a line about a writer, about writing or just for fun, the milestones that mean something, plain help with pace, a line about where the next scene sits in the book, and the next unwritten scene when she's stuck. |
| `companions.ts` | Companion novels: two or more books on her shelf that tell one story from different sides. Each shared event lives once, and each book says whether it tells it, hides it, or was not there, and where. |
| `continuity.ts` | Continuity: viewpoint, the two timelines, who knows what and when, clues and payoffs, storylines, secret operations, motifs, and one review of every question the program can ask, where her "intentional" note quiets a question for good. |
| `conversations.ts` | Conversations are kept whole, word for word. What comes out of them is linked back to the exact message, caught in one click while she talks, and gathered at the end in a harvest where nothing becomes a decision without her. |
| `descriptions.ts` | One plain line for every genre and narrative choice on the setup page, written for any writer, so no choice depends on knowing the vocabulary already. |
| `found.ts` | New on your pages (Yolanda, 2026-12-02): what is on her pages that is nowhere in her Story Brain yet. It works for plotters and pantsers alike: "new" means on the page and in no record, whatever she planned. No AI. |
| `genres.ts` | Music genres for The Café's song suggestions (Yolanda, 2026-12-03): wide and deep, not generic. Grouped into families so a writer can find what she loves; she can add her own too. |
| `goals.ts` | Daily word goals, shared by the service and the screens. No other imports, so the UI can use it directly. |
| `groupnames.ts` | Some groups of fields are named after the teacher they come from. On screen they get a plain name first, with the teacher in small type, so a writer who has never met the method still knows what it is for. The stored group name never changes; only how it is shown. |
| `grow.ts` | Grow Your Story: Randy Ingermanson's Snowflake Method as its own way in, taught in our own words. Each step is real writing about the story, and what she writes lands where it belongs: the Story World, the characters, the scene ideas and cards. |
| `ideas.ts` | Scene Ideas: as many as she wants, before they are plans. Each carries its plan: Becoming a Scene, Brainstorming, Undecided or Set Aside. An idea becomes a scene card when she is ready, and the card remembers the idea it grew from. A card made any other way grows from an idea of its own words. |
| `keepswriting.ts` | The writing stays the writer's (Yolanda, 2026-12-03). The Sounding Board coaches freely: what-ifs, "have you thought about this", "that's working", "twist this line" with a reworded version, examples of any length to show a technique, and talk about a whole chapter. |
| `kits.ts` | Genre Starter Kits: what books like hers usually need, set up in one choice. Every part is an ordinary Novel Setup choice she can change or undo afterward; a kit never adds or removes anything she wrote. Lengths are the ranges literary agents commonly ask for (Writer's Digest's guide to word counts). |
| `labels.ts` | On-screen words for statuses and markers. Chosen by the author (decision D-21, 2026-10-16), then made one set of words everywhere, matching the guide: Decided, Developing, Still Open, Example, Suggestion. Mosaic & Ink speaks in the writer's own voice (Yolanda, 2026-12-02): Thinking about it, I'm not sure. |
| `later.ts` | Notes left in the page for later: anything typed inside double brackets, [[like this]]. She keeps writing; the note waits in a list until December. Notes are not story words, so they never count toward a scene, a day or a push. No other imports, so the screens can use it too. |
| `lenses.ts` | Whole-book lenses: the names the book uses (and their near-miss spellings), and the shape of the book's pacing. |
| `manuscript.ts` | Manuscript: chapters contain ordered scenes. Prose is stored as a ProseMirror document plus plain text. Every committed save makes a revision; keystroke drafts go to an autosave journal so a crash never loses more than a moment of typing. |
| `methods.ts` | Her own methods and her craft shelf, kept at the author level so every novel can use them. A method of her own can be as deep as a built-in one: its own beats with placement, the moments they share with other beat sheets, its own fields on any kind of record, and its own questions. |
| `mood.ts` | The Mood Board: pictures and links for places, faces and atmosphere. A picture is kept inside the novel (made small enough first by the window), so it travels with the book and its backups. Each item can be tied to one record, and then shows on that record's page. |
| `mosaic.ts` | The Living Mosaic: every piece of the story she has made, in the order she made it. A decision set in ink is a piece set in the mosaic; a decision still in pencil rests loose beside it. Characters are ruby, scenes sapphire, places emerald, everything else she thinks up amethyst, and a finished chapter is gold. |
| `pad.ts` | The Scratch Pad: a page to think on beside the manuscript. Long, messy and unsorted; dated so it doubles as a writing journal; never manuscript words, never given a status, never counted. The end-of-session check-in (How Did Today Feel?) is kept here too, as its own kind of entry. |
| `pagereader.ts` | The Sounding Board's part of New on Your Pages (Yolanda, 2026-12-02 and 12-03). When the Sounding Board is on and she has chosen to share her pages, it reads the pages she just wrote and offers what is new for her Story Brain: new people, places and things, other names for people she has, facts, beliefs, threads, places where her pages answered her plan, and places where her pages went another way. |
| `pages.ts` | Manuscript pages. A page is the standard manuscript page: about 250 words, which is what 12-point type, double-spaced, with one-inch margins comes to. Pages run across the whole book, every chapter starts on a fresh page, and scenes inside a chapter flow on from one another. |
| `pitch.ts` | The Pitch Kit: the logline, the synopsis and the blurb, the words that sell the book. She writes them; the program keeps them in step, pointing out what has changed in the story since each was written. It never writes them for her. Each lives in the Story World, so the same words show there and here. |
| `practice.ts` | The Practice Book: The Keeper of Gull Point, the guide's own example novel, made into a real book the writer can open and try anything in (move scenes, ink and pencil, the Braid, Book Design) without touching her own books. Everything in it follows the guide's canon. Start It Over throws it away and makes a fresh one. |
| `press.ts` | Nonfiction and publications. One table, `press`, keeps: - a card for each unit: the article card for a piece, the issue card for an issue, the chapter card for a nonfiction chapter (unit_id = the scene or chapter); - the lists a project keeps (list_key): departments, corrections, bibliography, permissions, real people, index terms, and the book proposal. |
| `progress.ts` | Drafting progress: words written each day against the daily goal, the running total for a writing push (such as November) or the current month, and how many days in a row she has written. |
| `questionsets.ts` | Question sets, kept apart so the window can read them too. |
| `readaloud.ts` | Read Aloud: her page split into narration and dialogue, with each line of dialogue given to the character who says it, so each character can be read in a voice of their own. Rules only; it reads, it never changes a word. |
| `readers.ts` | The Beta Reader Inbox: a beta reader's Word comments come back and land on the scene they are about, so revision can show where readers got lost, laughed or stopped. Notes are hers to keep or clear; nothing in them ever changes a word of the manuscript. |
| `relations.ts` | How each kind of connection reads, in both directions, with a one-line explanation. A connection is stored once, from one record to another. On the "from" record it reads with `forward`, on the "to" record with `back`. {x} marks where the other record's name goes; without it, the name follows. |
| `remind.ts` | Remind me: the story's memory and the craft, answered beside the page so she never has to leave the scene. Every answer is gathered from what is already kept elsewhere (the Story Brain, the plan, the continuity checks); nothing here is stored or changed. Each answer says where its full page lives. |
| `replace.ts` | Find and replace across her pages. Works on the scene's document itself, one text node at a time, so bold, italics, paragraphs and line breaks stay exactly where they were. Notes left for later, [[like this]], keep their brackets: a match never reaches into the brackets themselves. |
| `research.ts` | The Research Room's keeping: her search engine, sites she allows ads on, Trusted Sources (one vault for the whole library, each book pinning the ones it uses), and clips with their attribution. |
| `revise.ts` | Revision lenses that run on the page itself, with no AI and nothing sent anywhere. They point; they never change a word. Every finding is a place to look, not a rule. |
| `ripple.ts` | The Ripple Effect: before anything moves, show what the move would affect, and why. Findings are review items and never edit the story. |
| `roadnotes.ts` | Notes from the road: one file per novel in the shared folder, beside the novels themselves. She writes or dictates into it on her phone (Word's microphone works well), and every new paragraph arrives in Capture on whichever computer has the novel open. |
| `schema.ts` | Database schema and migrations. Each migration runs once, in order, inside a transaction. Never edit a shipped migration; add a new one. |
| `selfedit.ts` | The self-editing pass: her own words, counted, for revision. Rules only, no AI, nothing sent anywhere. It points; it never changes a word, and it is never shown while she drafts. |
| `series.ts` | Series Memory: books on her shelf that belong to one series, and what the books before this one know, so the next book starts knowing the last: its people and places, and the threads it left open for later. |
| `settings.ts` | Per-novel settings live in the project's profile. Every value has a default, so a new novel in any genre starts working immediately, and the author can change any of them. |
| `setup.ts` | Setting up a novel: genres and Snyder story types in separate lists with roles, narrative characteristics, the storytelling toolkit with "how I use it", and an author profile that new novels inherit. |
| `store.ts` | The store: one SQLite database, every write journaled in batches so any change can be inspected and reverted at field level. Nothing is hard-deleted by normal operations. |
| `storytime.ts` | What a book holds across time and feeling: how old everyone is in each scene, one person's several selves, the reader response she is aiming for chapter by chapter, and the songs the story is built on. |
| `structure.ts` | Story architecture: beat sheets as lenses (never forced), placement computed for any length under either of her two placement models, and scenes placed on beats with candidate placements that wait for her. Requirements: R-C-001 to R-C-025. |
| `structures.ts` | Beat sheets other than Save the Cat. Descriptions are teaching in plain words. `at` is the usual placement as fractions of the book; `moment` ties equivalent beats across frameworks (her Master Translation: Break into Two is Crossing the Threshold is the First Plot Point). |
| `sync.ts` | Sharing novels between her computers through a folder both can see (her OneDrive). |
| `templates.ts` | Built-in field templates for story elements. Every field is optional: fields are offered as places to put what she knows, and lens questions are prompts, never requirements. The author can add her own kinds and fields per novel; they merge with these. |
| `titlecase.ts` | Titles and labels in Chicago title case, with Yolanda's small words (2026-12-02): a, an, the, and, but, or, nor, of, on, in, to, for, at, by, as, up, via stay lowercase unless first or last. Sentences stay in sentence case. |
| `trailwords.ts` | The Story Trail in a writer's words. Older changes were recorded with the program's own names for things ("located_at", "arc_type", "Add location"); this turns them into plain words when they are shown. The record itself is never rewritten. |
| `turn.ts` | Does a scene turn? A rule anyone can check, with or without the Sounding Board: the Opening Value and the Ending Value are compared by their charge (+ or -) and, when no charge is given, by their words. |
| `voices.ts` | Online voices for Read Aloud: Microsoft Azure and ElevenLabs, each with the writer's own key, so the cost is hers and goes to her own account. Her words are sent to the service she chose only when she presses Read, and only the passage being read. Keys are kept by the desktop shell in the computer's secure storage. |
| `words.ts` | The Dictionary and Thesaurus. Built in: Princeton's WordNet 3.1, offline, no ads, nothing sent anywhere. Online, if she chooses it: Wiktionary, read by the program and shown in its own pages (no ads), credited. |
| `writing.ts` | The writing desk: what the author needs around the page. Scene plans, Drafting Readiness (informational only, never a gate), quiet resurfacing of linked questions and ideas, the "Where was I?" view, the Next Writing Action, and this week's accomplishments. Requirements: R-B-013 to R-B-022, R-B-028, R-B-030, R-B-034. |
| `zoom.ts` | Narrative Zoom: move between the whole story, acts, beats, scenes and the page without losing your place (vertical), and follow a character, object, storyline or cause across the story (horizontal). Requirements: R-C-066 to R-C-073. |

#### `src/core/data/`

| File | What it is for |
| --- | --- |
| `WORDNET-LICENSE.txt` | WordNet's license, which allows its use with credit. |
| `beat-depth.json` | How much room each beat takes and how deep it goes, after Jessica Brody, in our own words. |
| `brody-beats.json` | Jessica Brody's Save the Cat Writes a Novel beats, in our own words. |
| `coach-notes.json` | The push coach's daily notes: lines about writers, writing and fun, none repeated in a hundred days. |
| `coach-spotlights.json` | The push coach's spotlights on writers. |
| `save-the-cat-yolanda.json` | Your own Save the Cat beat sheet, as you use it. |
| `wordnet.json.gz` | The offline dictionary and thesaurus, packed small. Built by scripts/build-wordnet.mjs. |

#### `src/core/io/`

| File | What it is for |
| --- | --- |
| `authorshipReport.ts` | The Authorship Record as a PDF she can choose to send: the summary, the timeline, pasted and brought-in words with where they came from, how each scene grew, and what the Sounding Board did. Never her words. |
| `blocks.ts` | One small, lossless-enough text model that every importer reads into and every exporter writes from. Paragraphs keep their runs of italic, bold and underline; headings keep their level; scene breaks are their own block. |
| `bookChoices.ts` | Book Design: the choices for how her book looks in print and as an e-book. Pure data, shared by the window and the typesetter. Her manuscript is never changed by any of this. |
| `bookdesign.ts` | Book Design's typesetter. The whole book is set once into pages of placed words and ornaments; the print PDF draws those pages, and the window draws the very same pages for the preview, so what she sees is what prints. Her manuscript is read, never written. |
| `chat-exports.ts` | Reads the data exports that Claude and ChatGPT give you, so a planning chat comes into Story Canon whole and word for word. Pure functions with no runtime imports: the window reads the export file on her own computer and sends only the chats she picks. |
| `document-import.ts` | Planning documents in (a story bible, character profiles, an archive of decisions): R-B-069, R-B-070, R-B-075. - Her labels are read exactly: "Decided." stays decided, "One way I could play it" stays an example, "Over to me" stays hers. - Every passage is kept word for word as part of the source, with its place in the document, so "where did this come from" always works. - Where a passage belongs (which character, which field) is the program's guess, so it waits in a review list she approves. - Importing the same document again adds nothing twice and never promotes anything. |
| `exporter.ts` | Export: choose what goes out, in which format, with presets. Before: say what the format cannot keep. After: read the file back and check every chapter and every word is there. Exporting never changes the novel. Private writing aids stay out unless she ticks them in. |
| `importer.ts` | The import desk: files come in, the program proposes where things go, she approves, and the result is checked. |
| `manuscript-import.ts` | Bringing a manuscript in from Word, RTF, Markdown or text. The program proposes chapters and scenes; nothing reaches the outline until she accepts the plan. The words are never changed: the import is checked character for character after it is applied. |
| `readers.ts` | Reading files into blocks. Word through mammoth (italics, bold, underline, headings kept), RTF, Markdown, plain text. |
| `roundtrip.ts` | Round trip with an outside editor: export chapters to Word, the editor revises with Track Changes, she brings the file back, and decides each change. Nothing is overwritten automatically, and prose changes are never confused with structure: chapters and scenes stay as they are. |
| `spreadsheet.ts` | Her plotting spreadsheets in and out. Her method is kept, not replaced: beats, the Thesis / Antithesis / Synthesis worlds, descriptions, where each beat goes, word ranges at 250 and 300 words per page, page numbers and scene type. Numbers that disagree with their own page column are flagged, never silently imported. |
| `versions.ts` | Versions and file names (Yolanda, 2026-12-03): each book chooses how its exported files are named, when a version number goes up, and where the stamp goes inside the file. Every document keeps its own number: the manuscript (in all its forms), the Planning Binder, Character Profiles and the Beat Sheet. |
| `writers.ts` | Writing a book out: Word, RTF, plain text, Markdown, PDF, EPUB, OpenDocument and a web page. Each writer says up front what its format cannot carry. |

#### `src/server/`

| File | What it is for |
| --- | --- |
| `app.ts` | The local service. Bound to 127.0.0.1, guarded by a per-launch token, Host and Origin checks. Every route validates its input; errors never expose internals. |
| `dev.ts` | Development launcher: binds to 127.0.0.1 only, with a fresh random token each launch. |
| `fake-ai.ts` | A scripted stand-in for the Claude API, used only by end-to-end tests (STUDIO_AI_FAKE=1). |
| `routes.ts` | HTTP routes for the core services. Each handler validates input with zod before touching data. |

#### `src/ui/`

| File | What it is for |
| --- | --- |
| `About.tsx` | About: the program's name, version, when this copy was built, which edition it is, and what is new. |
| `AboutYou.tsx` | About You: who the author is, in the author's own words. Asked once in the Library; always editable in Settings. |
| `AddToBrain.tsx` | Add to Story Brain from the page (Ctrl+Shift+A or right-click on selected words): the box that files words from her pages as a new record or onto an existing one, in pencil. Developer Guide: "The Story Brain". |
| `AlsoCalled.tsx` | Also Called (Yolanda, 2026-12-02): every other name a character goes by, who uses it, and how. A nickname, a title, a name only one person uses, how a group says it, or something one character says about them. The name finder, the Cast, Read It Back and the Sounding Board all know each name means this character. |
| `App.tsx` | The window's frame: the header, the Views list, the Story Strip, and which screen is showing. It holds what every screen shares (the open project, its settings, how to open a scene or another view) and hands it to each screen as `ctx`. Developer Guide: "The Window: App and Its Views". |
| `Authorship.tsx` | The Authorship Record: how this book was written, kept on her computer and shared only if she chooses. |
| `BookDesign.tsx` | Book Design: how her book looks in print and as an e-book. The left column holds her choices; the right shows the book as it will print, set by the same typesetter that makes the PDF. Her manuscript is never changed. |
| `BookPlan.tsx` | Book Setup, for a nonfiction book: a kit for the kind of book it is, and the four answers every nonfiction author settles before the first chapter. They take the place of the novel's starter kit, genres and story types. |
| `BookReader.tsx` | Read It Back, reading As a Book: the chapter's pages side by side, turned like a book. The same 250-word pages and numbers as the Writing Room. It only reads; nothing here changes a word. |
| `Cafe.tsx` | The Café on screen (Yolanda, 2026-12-03): a small card at the foot of the Binder, a pen note in Focus, and songs suggested for the mood beside the page. |
| `CafeSettings.tsx` | The Café's page in Settings: kept for all the writer's novels, and in effect the moment she changes it. |
| `CaptureDialog.tsx` | Capture (Ctrl+Shift+N): a thought, question or idea caught in one box without leaving the page, filed where she chooses. Developer Guide: "The Story Brain". |
| `CheckIn.tsx` | How Did Today Feel?: when the coach or the Sounding Board is on, closing the program after a real session asks how it felt, answers what she said, and keeps both in the Scratch Pad as a journal. |
| `Coach.tsx` | The push coach on the Today page of Where was I?: during a writing push, a note for the day, a milestone when one is crossed, what being behind or ahead takes, and, when she's stuck, the next scene to write with one question to start on. It speaks only during a push, and Settings can turn it off. |
| `CompanionNovels.tsx` | Companion novels: one story told from different sides, in books that share events. Each event lives once; each book says whether it tells it, hides it, or was not there, and where. |
| `ContinuityViews.tsx` | Continuity inside Narrative Zoom: timelines, viewpoint, knowledge, clues, storylines, and the review. |
| `ConversationsView.tsx` | Conversations, kept word for word. Select words in any message to keep a line, add a possibility, raise a question or idea, or mark something not canon, in one action. The harvest gathers what came out of it, and nothing is decided for her. |
| `Desk.tsx` | The writing desk: binder, page, and the scene's plan beside it. Focus mode hides everything but the page: the binder and plan, and the tabs, the story strip and the header too. Esc or "Leave focus" brings them back, and Ctrl+Shift+N still captures a thought. |
| `Door.tsx` | Door closed: through a day she chooses, nothing in the program judges the draft. The phrase is Stephen King's: the first draft is written with the door closed, for the writer alone; the door opens for revision. Everything is still there, and any of it can be looked at on purpose. |
| `DraftsView.tsx` | Drafts: finishing a draft keeps the whole book exactly as it stands, and the next draft begins. Any scene can then be compared across drafts. The manuscript itself never changes here. |
| `Editor.tsx` | The page itself: the manuscript editor (TipTap), how it saves, page sheets, notes for later and the spelling check. Developer Guide: "The Manuscript and How Saving Works". |
| `EditorsDesk.tsx` | The Editor's Desk: the revising side of the program, beside The Writing Room. It is on the menu only when she opens it in Settings. Plot Holes is its first page: every place the story may not add up yet, as questions. |
| `ElementPage.tsx` | A record's page in the Story Brain: its fields in notebook pages, ink and pencil, competing possibilities, the decision history, connections, and the teaching beside each field. Developer Guide: "The Story Brain". |
| `FilesView.tsx` | Import and Export: bring work in (manuscripts, planning documents, plotting sheets, chat exports) and send it out in any format, read back and checked. Developer Guide: "Import and Export". |
| `FoundPanel.tsx` | New on Your Pages, beside the page: names that match no record, and a scene with no plan or beat. It only offers. |
| `GrowView.tsx` | Grow Your Story: the Snowflake Method, step by step. Each step is real writing about the story, and each lands where it belongs (the Story World, the characters, the scene ideas and cards), in pencil until she inks it. She can go back to any step at any time; a later step often changes an earlier one. |
| `Help.tsx` | Help: the whole User's Guide, inside the program. Every "Learn more" in Story Canon opens the right section here, so the answer to "what is this for?" is always one click away. |
| `Home.tsx` | Where Was I?, the home page of a book: the next thing to write, how the words are going, notes left for later, questions still open. Publications and nonfiction books add their own desks (HomeDesks.tsx). |
| `HomeDesks.tsx` | Where Was I? for a publication and a nonfiction book: what each one needs to see when she comes back. A publication: the next issue, its lineup and what it still needs, what is running late, what comes after. A nonfiction book: who it is for, what each chapter promises, and what The Back of the Book still needs. |
| `HowTo.tsx` | Common Things You Can Do Here: one quiet line in each room that folds open into jobs in a writer's words. A job opens the How To view, apart from the room so the room stays uncluttered. Show Me in the Room goes back, and the coach's pen points at the real button. |
| `Ink.tsx` | Pen drawings that keep the shape of the book company: the wingback chair for a rest day, a push's shelf of books, and the manuscript lying on the desk. One fine pen, ink and pencil, nothing filled in, and the words written on the drawing in the same hand. |
| `LaterList.tsx` | Notes left in the page for later, [[like this]], gathered in one list. Click one to open its scene with the note selected. A note leaves the list when its brackets leave the page. |
| `Library.tsx` | All novels. A new novel starts from a title and, if she likes, one sentence. No questionnaire. |
| `LivingMosaic.tsx` | The Living Mosaic: a mind filling with her story. Every decision set in ink takes its place in the head, from the crown outward, in the order she made it; decisions still in pencil rest loose at the growing edge; the rest of the head is room to grow. Pointing at a piece names it, and clicking opens it. |
| `MethodsView.tsx` | My Methods: methods of her own, from any teacher or book. They live with her, not with one novel, so any novel can use them. |
| `MoodBoard.tsx` | The Mood Board: pictures and links for places, faces and atmosphere. Drop a picture in or choose one, paste a link, and tie any of them to a record so it shows on that record's page. Pictures are made small enough to keep inside the novel, so they travel with it and its backups. |
| `NarrativeZoom.tsx` | Narrative Zoom: the whole story, an act, a beat, a scene, the page, and back, never losing your place; follow a character or object across the story; the board; beat placement under both of her models; the Ripple Effect before any move; alternate structures. |
| `NotesView.tsx` | Questions I Have, Things and Ideas I'm Thinking About, and the capture inbox. Set aside means kept, never deleted. Questions the assistant raised wait apart from hers until she adopts them, so nothing is filed under her name that she did not ask. |
| `NovelSetup.tsx` | Novel Setup (and Book Setup for a nonfiction book): genres and story types, how the story is told, the storytelling toolkit, and the starter kits. Every choice switches tools on or off. Developer Guide: "Setup". |
| `PageOffers.tsx` | The Sounding Board's part of New on Your Pages (Yolanda, 2026-12-02 and 12-03). In the panel beside the page: whose eyes a chapter is in (only when she has not said), where her pages went another way from her plan, what her pages answered, a count of everything else with Go Through Them, and the words mentioned in passing. |
| `Pages.tsx` | The notebook pattern for any long screen: numbered page tabs, one page at a time, All pages to see everything, and links to the page before and after. The page you were on is remembered for the session. Open a paged screen at a given page next time it shows (0 is page 1). |
| `PitchKit.tsx` | The Pitch Kit: the logline, the synopsis and the blurb, in her words. Each is kept in the Story World, and the kit points out what has changed in the story since she wrote it. It coaches; it never writes them for her. |
| `Press.tsx` | Nonfiction and publications: the article card beside a piece, the chapter card beside a nonfiction chapter, the Editorial Calendar, The Back of the Book, and the book proposal. Everything saves when you click away. |
| `Progress.tsx` | Drafting progress on Where was I?: the shape of the book, drawn in one pen line. Ink for what she has written, pencil for what is ahead, a tick where each day ended, a wingback chair for a rest day she set, the beats of her sheet written along it, and the figures underneath in plain numbers. |
| `PublicationSetup.tsx` | Publication Setup: what a newsletter, magazine, newspaper or blog needs decided, in place of the novel's genres and story types. A kit fills in the usual answers; every one stays hers to change. |
| `PushTrack.tsx` | The push, on its own: how far she is into the push's word goal, and nothing else. It never names a beat; where she is in the story is the book map's job, at the top of Where was I?. |
| `ReadBack.tsx` | Read it back: hear the page, and see echoes, watch words and long sentences. It points; it never changes a word. |
| `Records.tsx` | The Writing Trail: where she left, why, whether it was resolved, where she meant to return. |
| `RefText.tsx` | Her imported facts carry reference numbers from her planning documents: "CK-003", "SB-052", "(SB L60, L78)", "(T L16949)". Her words are never changed. The numbers are shown quietly, and a click says what each one points to, with the passage itself when it is among the documents brought in. |
| `RemindMe.tsx` | Remind me: the story's memory and the craft, beside the page. It only reads; nothing she writes is touched, and she never has to leave the scene. Each answer links to where its full page lives, for when she wants more. |
| `ReplacePanel.tsx` | Find and Replace, in her pages only: she sees every change first, ticks what should change, and the whole replace is one step in the Story Trail. |
| `ResearchRoom.tsx` | The Research Room: a full-width room with a walled-off browser, the writer's own search engine, ads and trackers blocked, clips that keep their attribution, and Trusted Sources. Nothing she signs into is kept. |
| `RevisionsDialog.tsx` | Earlier versions of a scene: compare with the current text and restore one. Restoring adds a new version; nothing newer is thrown away. |
| `SceneIdeas.tsx` | Scene Ideas: as many as she wants. Each says where it is headed: Becoming a Scene, Brainstorming, Undecided or Set Aside. When one is ready, Make a Scene Card turns it into a card that remembers it. |
| `ScenePanel.tsx` | The scene's plan beside the page: its card, readiness (information, never a gate), and the questions and ideas tied to this scene. |
| `ScratchPad.tsx` | The Scratch Pad: a lined page to think on, beside the manuscript and never in it. Dated entries, so it doubles as a writing journal. Select words to make them a task, give them a label, or send them to the Story Brain. Nothing here counts as manuscript words or takes a status. |
| `SearchView.tsx` | Search: one box that finds words anywhere in the open project (pages, records, conversations, documents), narrowed by where each result lives. Developer Guide: "Finding Things". |
| `SeedStart.tsx` | A blank novel's first page: six short questions, every one optional, kept in pencil. Shown once, until she plants it or says not now. |
| `SettingsView.tsx` | Settings: everything that belongs to the open book (its words, goals, statuses, the Sounding Board, appearance, sharing and backups), page by page. Developer Guide: "Settings and Setup". |
| `Sprint.tsx` | A sprint: a set stretch of focused writing. While it runs, the page is all there is: no binder, no tabs, no notices, no word counts, no red underlines. Only a small clock in the corner, and Capture (Ctrl+Shift+N) for a thought that will not wait. |
| `StarterKit.tsx` | Start From a Kit? What books like hers usually need, set up in one choice, at the top of Novel Setup. Every part is an ordinary setup choice she can change afterward. |
| `StoryBrain.tsx` | The Story Brain: one trusted place where the story lives. Kinds on the left, the chosen record in the middle; questions and ideas keep their own spaces. Developer Guide: "The Story Brain". |
| `StyleSheet.tsx` | The Style Sheet: how this book spells, capitalizes and names things. Its words join This Book's Words, so the spelling check never marks them, and Self-Editing on The Editor's Desk finds where the book breaks a rule. |
| `SyncViews.tsx` | Sharing between her computers: the settings, the notice above the page, and the Library's list of novels waiting on another computer. |
| `Teach.tsx` | The teaching shown beside fields and kinds: what it is, why it matters, the common mistake and an example, folded under How to Write It. Reads the teaching in src/ui/fieldteach. Developer Guide: "Teaching and the Guide". |
| `ValueSquare.tsx` | The Value Square (after Robert McKee) for one storyline, and the Braid: storylines drawn as threads through the book. Both only read; every change is made on the records and cards they point to. |
| `VersionSettings.tsx` | Versions and File Names, on page 1 of a book's Settings: each book keeps its own choices, and each document its own version number. Saved with Save Settings. |
| `Wall.tsx` | The Wall Display: a few big numbers, set to be read from across the room, in pages that turn on their own. Counts and titles only; none of her words are shown. |
| `WordsPanel.tsx` | The Dictionary and Thesaurus beside the page. Built in: WordNet, offline, with no ads. Online, if she turns it on: Wiktionary, shown in these same pages. Any other site she adds opens in her own browser. |
| `api.ts` | Talks to the local service. The per-launch token arrives once in the URL fragment and is kept for this window only; it is never written to disk or placed in a query string. |
| `askAbout.ts` | Kept apart from the Conversations view, so an edition without it (Mosaic & Ink) never loads that view. Start a conversation focused on one record or scene and open it (the "Ask about this" entry points). |
| `bindings.ts` | Bindings: the color of the book cloth around the page. A binding changes only the cloth (the frame, Views and the Story Strip); headings, ink and every status color keep their meaning. It belongs to this computer. |
| `bookShape.ts` | The shape of the book: the geometry behind the drawing on the Today page, kept free of the page so it can be tested. |
| `brainAdd.ts` | Adding what came to her on the page to the Story Brain, without leaving the page (Yolanda, 2026-12-02). Used by the box over the page (Ctrl+Shift+A, or right-click on selected words), by New on your pages beside the page, and by the same list on Where was I?. |
| `cafePlayer.ts` | The Café's music. One player for the whole window. Built in: soft piano over a warm pad, composed as it plays, in the key and pace of the mood, so it never repeats. My Music: the songs in the folder the writer chose for the mood, shuffled. |
| `clock.ts` | Clock times as Yolanda writes them (2026-12-03): always with a.m. or p.m., never a bare 8:00 or "PM". |
| `diff.ts` | Word-level comparison of two versions of a scene, for the revision view. |
| `env.d.ts` | Tells TypeScript about the build tool's extras. Nothing to change here. |
| `flush.ts` | Lets any part of the window make sure the open page is saved before doing something to the scene (deleting it, restoring an earlier version). Only one editor is open at a time. |
| `index.html` | The one web page the window loads; every screen is drawn inside it. |
| `laterMarks.ts` | Notes left for later look like pencil in the margin: [[check her mother's name]]. Ctrl+Shift+L starts one where the cursor is, so she never has to stop for the brackets. |
| `lessons.ts` | Common Things You Can Do Here: jobs in a writer's words, room by room, each a short lesson in the How To view. Show Me (a button label) is the real button's label in the room, so the coach's pen can point at it. |
| `main.tsx` | Where the window starts: loads the fonts and styles, reads Mosaic & Ink's Sounding Board switch, then draws App. |
| `pageBreak.ts` | Start a New Page Here: a page break inside a chapter, the way a word processor does it. On the page it is a ruby line with Remove beside it; the next words begin a fresh page. Exports and Book Design keep it. |
| `pageSheets.ts` | Pages in the Writing Room. Every 250 words a sheet ends and the next begins, exactly at the word where the page turns, often mid-sentence, the way a word processor shows it. The turn is drawn as a widget between two words: it is never part of the text, so nothing she types, saves or exports changes because of it. |
| `penGeometry.ts` | The pen drawings' geometry, kept free of the page so it can be tested: a hand-steady stroke, the books on a shelf, and how many pages a manuscript is. |
| `pressTeach.ts` | Teaching for the article card, the article shapes, the issue card and the chapter card. Each teaches the move, why it works, the common mistake, and an example. Examples come from The Port Ellery Packet, the weekly paper in The Keeper of Gull Point, and from Keeping the Light, the guide's example nonfiction book. |
| `recordPages.ts` | A record reads like a notebook: numbered pages, each holding things that belong together. A page lists field groups (by their stored name) and a few special sections (names starting "@"). Nothing is ever hidden: a group no page names lands on the last page, and "All pages" shows everything. |
| `spelling.ts` | Spelling: the computer's own spelling check (desktop only), with This Book's Words and My Dictionary. This Book's Words are taught to the spelling check while the book is open and untaught when another opens. |
| `status.tsx` | The words and marks for a statement's status (Decided, Developing, Still Open and the rest), in the writer's chosen words, shared by every screen. Developer Guide: "Ink and Pencil". |
| `theme.css` | Story Canon: a bound book. The program is a page set into purple book cloth. The views are thumb-index tabs cut into the fore-edge; a magenta ribbon marks the place you were writing; the book's shape runs across the top. |
| `vocab.ts` | The words on screen for the open project. Set when a project opens, read anywhere: V().chapter, V().Scene. |
| `voicePlayer.ts` | Read Aloud's player: one reading, part by part, in voices from this computer and from an online service, in order. |

#### `src/ui/fieldteach/`

| File | What it is for |
| --- | --- |
| `extra.json` | Teaching for every other field. |
| `index.ts` | Teaching for every kind of record and every field: what it is, why it matters, whether most books need it, the common mistake, and an example. Shown beside each field, and gathered in Help. |
| `people.json` | Teaching for the fields on characters and people. |
| `structure.json` | Teaching for the fields on beats, scenes and structure. |
| `world.json` | Teaching for the fields on places, the story world and worldbuilding. |

#### `src/ui/guide/`

| File | What it is for |
| --- | --- |
| `00-welcome.md` | User's Guide chapter: Welcome to Story Canon. |
| `01-words-and-help.md` | User's Guide chapter: The Words Story Canon Uses, and Getting Help. |
| `02-first-hour.md` | User's Guide chapter: Your First Hour: The Library and a New Novel. |
| `03-home.md` | User's Guide chapter: Where Was I? Your Novel's Home Page. |
| `04-writing-room.md` | User's Guide chapter: The Writing Room. |
| `05-goals-november.md` | User's Guide chapter: Goals, Sprints and November. |
| `06-story-brain.md` | User's Guide chapter: The Story Brain. |
| `07-narrative-zoom.md` | User's Guide chapter: Narrative Zoom. |
| `08-continuity.md` | User's Guide chapter: Catching Problems: The Continuity Checks. |
| `08b-editors-desk.md` | User's Guide chapter: The Editor's Desk. |
| `09-collaborator.md` | User's Guide chapter: Conversations and the Sounding Board. |
| `10-finding-things.md` | User's Guide chapter: Finding Things: Search and Story Trail. |
| `11-import-export.md` | User's Guide chapter: Bringing Things in and Sending Things Out. |
| `11b-book-design.md` | User's Guide chapter: Book Design. |
| `11c-pitch-kit.md` | User's Guide chapter: The Pitch Kit. |
| `11d-nonfiction-and-publications.md` | User's Guide chapter: Nonfiction Books and Publications. |
| `12-settings.md` | User's Guide chapter: Settings and Your Other Computers. |
| `13-questions.md` | User's Guide chapter: Common Questions. |
| `90-every-field.md` | User's Guide chapter: Every Kind and Every Field. |

#### `tests/`

| File | What it is for |
| --- | --- |
| `ai.test.ts` | Tests: the collaborator (R-A-089 to R-A-108). |
| `api.test.ts` | Tests: security (S1, S2, S3). |
| `archetypes.test.ts` | Tests: Archetypes and the Enneagram. |
| `authorship.test.ts` | Tests: the Authorship Record. |
| `backup.test.ts` | Tests: project archive (AC15, D7, D10 to D13). |
| `beat-room.test.ts` | Tests: how much room a beat takes (Jessica Brody). |
| `beatchoice.test.ts` | Tests: A beat on the scene card, from any method. |
| `board40.test.ts` | Tests: Snyder's Board: card numbers, row counts, the turn and the conflict. |
| `boardreads.test.ts` | Tests: The Sounding Board’s check-in reply and what-if questions. |
| `bookdesign.test.ts` | Tests: Book Design. |
| `bookmap-room.test.ts` | Tests: the book map has room for everything. |
| `books.test.ts` | Tests: many books at once, each at its own stage. |
| `bookshape.test.ts` | Tests: the shape of the book. |
| `bring.test.ts` | Tests: bring a record from another novel. |
| `cafe.test.ts` | Tests: The Café. |
| `cast.test.ts` | Tests: the cast across the story. |
| `chapters.test.ts` | Tests: New chapter. |
| `chat-exports.test.ts` | Tests: reading Claude and ChatGPT exports. |
| `checkin.test.ts` | Tests: How did today feel?. |
| `choices.test.ts` | Tests: Choices Ahead: what depends on a choice, and the evidence for each idea. |
| `coach-sim.test.ts` | Tests: a hundred-day push with the real library: no note or line repeats, and every phase is reached. |
| `coach.test.ts` | Tests: the push coach. |
| `companions.test.ts` | Tests: companion novels. |
| `continuity-plans.test.ts` | Tests: continuity sees the planned scene cards, marked apart from written scenes. |
| `continuity.test.ts` | Tests: viewpoint (R-C-041 to R-C-044). |
| `conversation-display.test.ts` | Tests: behind-the-scenes steps and citation markers are kept but never shown as conversation (finding 147). |
| `core.test.ts` | Tests: storage and migrations. |
| `descriptions.test.ts` | Tests: every setup choice has a plain description. |
| `edition.test.ts` | Tests: the two editions. |
| `export-clean.test.ts` | Tests: exports carry nothing that points to AI or the program. |
| `file-map.test.ts` | Tests: the Developer Guide file map. |
| `found.test.ts` | Tests: New on your pages. |
| `helpers.ts` | Shared steps for the unit tests: a fresh, throwaway library. |
| `holes.test.ts` | Tests: The Editor's Desk: Plot Holes. |
| `ideas.test.ts` | Tests: Scene Ideas. |
| `io.test.ts` | Tests: manuscript import (R-B-071, R-B-072). |
| `keepswriting.test.ts` | Tests: keeping the writing the writer\. |
| `kinds.test.ts` | Tests: project kinds. |
| `layers.test.ts` | Tests: parts, storyline story types and memory. |
| `lenses.test.ts` | Tests: revision lenses point, never change. |
| `mckee.test.ts` | Tests: McKee in the scene and the structure. |
| `mosaic.test.ts` | Tests: The Living Mosaic. |
| `november.test.ts` | Tests: notes left for later. |
| `organization.test.ts` | Tests: the Story Trail in a writer\. |
| `ownwords.test.ts` | Tests: borrowed ideas, our own words. |
| `padmarks.test.ts` | Tests: Scratch Pad tasks and labels. |
| `pagebreak.test.ts` | Tests: Start a New Page Here. |
| `pagereader.test.ts` | Tests: the Sounding Board reading new pages. |
| `pages.test.ts` | Tests: manuscript pages. |
| `parts-import.test.ts` | Tests: parts from imports. |
| `pitch.test.ts` | Tests: The Pitch Kit. |
| `practice.test.ts` | Tests: the Practice Book. |
| `press-desk.test.ts` | Tests: a publication's desk. |
| `press-export.test.ts` | Tests: exporting a publication and a nonfiction book. |
| `press.test.ts` | Tests: the article card, the issue card and the calendar. |
| `progress.test.ts` | Tests: drafting progress. |
| `push-pause.test.ts` | Tests: a push that is running is changed, paused or ended, never replaced. |
| `questionsets.test.ts` | Tests: Question sets and Ask Them All. |
| `readaloud.test.ts` | Tests: Read Aloud: who says each line. |
| `readers.test.ts` | Tests: The Beta Reader Inbox. |
| `record-pages.test.ts` | Tests: record pages. |
| `remind.test.ts` | Tests: Remind me. |
| `replace.test.ts` | Tests: find and replace in her pages. |
| `research.test.ts` | Tests: the Research Room. |
| `roundtrip.test.ts` | Tests: an editor's tracked changes come back for her decision (R-B-083). |
| `seed.test.ts` | Tests: I Declare War, built from her planning. |
| `selfedit.test.ts` | Tests: The Editor’s Desk: Self-Editing. |
| `series.test.ts` | Tests: Series Memory. |
| `setup.test.ts` | Tests: novel setup (R-B-088 to R-B-095). |
| `shelf-ink.test.ts` | Tests: the bookcase drawing. |
| `storybrain.test.ts` | Tests: conversations are kept whole (R-A-054). |
| `storytime.test.ts` | Tests: ages, selves, reader response and the soundtrack. |
| `structure.test.ts` | Tests: beat sheet as she uses it (R-C-007 to R-C-019). |
| `stylesheet.test.ts` | Tests: the style sheet in Self-Editing. |
| `sync.test.ts` | Tests: sharing a novel between her computers. |
| `turn.test.ts` | Tests: Does the scene turn?. |
| `upgrade-copy.test.ts` | Tests: a copy before an upgrade. |
| `valuesquare.test.ts` | Tests: the Value Square and the braid. |
| `versions.test.ts` | Tests: versions and file names. |
| `voices.test.ts` | Tests: online voices. |
| `words.test.ts` | Tests: the Dictionary and Thesaurus. |
| `world.test.ts` | Tests: the worldbuilding kit. |
| `writing-now.test.ts` | Tests: where she is writing, on the book map. |
| `writing.test.ts` | Tests: upgrading existing data. |
| `zoomfix.test.ts` | Tests: Narrative Zoom, as a novelist reads it. |

#### `tests/e2e/`

| File | What it is for |
| --- | --- |
| `about.spec.ts` | Tests: the author is asked once, in their own words, and can change it in Settings. |
| `aboutwall.spec.ts` | Tests: About shows the version and edition; the Wall Display shows big numbers and leaves with Escape. |
| `ai.spec.ts` | Tests: the collaborator stays off until she turns it on; its suggestions wait for her. |
| `archetypes.spec.ts` | Tests: Archetypes shows each character through three lenses and asks questions when they meet. |
| `authorship.spec.ts` | Tests: the Authorship Record keeps pasted words apart until she says they were hers, and makes a report. |
| `beat-room.spec.ts` | Tests: a beat names itself on every page, says how much room it takes, and teaches what Brody teaches. |
| `beatchoice.spec.ts` | Tests: a scene card can stand on a beat from any method, with no structure chosen. |
| `binder.spec.ts` | Tests: a scene and a whole chapter are deleted from the list, and a chapter comes back with its scenes. |
| `bindings.spec.ts` | Tests: a binding recolors the cloth at once and is remembered on this computer. |
| `board40.spec.ts` | Tests: the Board numbers cards, counts each row, and shows each card's turn and conflict. |
| `book-design.spec.ts` | Tests: Book Design shows the printed book, changes with a muse and an ink, and makes the PDF and the e-book. |
| `bookcase.spec.ts` | Tests: the shelf page: the manuscript so far, and a shelf for every push; a push that ends gets its recap. |
| `bookreader.spec.ts` | Tests: reads the chapter as a book, two pages at a time, and turns the page. |
| `books.spec.ts` | Tests: several books at different stages; switching keeps each one\. |
| `bookshape.spec.ts` | Tests: Where Was I? leads to The Living Mosaic, and the push stays on its own line. |
| `bring.spec.ts` | Tests: she brings two characters from an older novel into a clean one, chosen one by one, and one undo takes them back. |
| `cafe.spec.ts` | Tests: The Café: moods for scenes, music that follows them, and songs suggested for a mood. |
| `chapters.spec.ts` | Tests: Split the chapter here, and undo it. |
| `choices.spec.ts` | Tests: Choices Ahead opens a choice to what depends on it and the evidence for each idea. |
| `clean-paste.spec.ts` | Tests: pasted text comes onto the page without invisible characters. |
| `coach.spec.ts` | Tests: the push coach: the day and its note, the pace, and the next scene when stuck; it can be turned off. |
| `companions.spec.ts` | Tests: two books join as companions and each tells a shared event its own way. |
| `contact.spec.ts` | Tests: contact sheet. |
| `continuity.spec.ts` | Tests: viewpoint: a chapter viewpoint flows to its scenes; a second head is asked about; "intentional" quiets it with her reason (R-C-041, R-C-043, R-C-077). |
| `conversations.spec.ts` | Tests: a planning chat shows only the conversation; tool steps and citation markers stay out of sight but kept (finding 147). |
| `desk.spec.ts` | Tests: The Editor's Desk opens from Settings, asks about plot holes, and quiets a question she answers. |
| `dragscene.spec.ts` | Tests: a scene dragged in the Binder lands where she drops it. |
| `exports.spec.ts` | Tests: a chat is picked out of a Claude export zip and brought in whole. |
| `files.spec.ts` | Tests: a Word manuscript comes in after she looks it over, and goes out again as checked plain text (R-B-071, R-B-072, R-B-078). |
| `found.spec.ts` | Tests: words on the page go to the Story Brain, and what is new waits beside the page. |
| `helpers.ts` | Shared steps for the end-to-end tests: the test token and opening a fresh book. |
| `helprooms.spec.ts` | Tests: look up a word beside the page; Remind Me answers in the Story Brain; a How To lesson shows the real button. |
| `kinds.spec.ts` | Tests: Start a Project: a publication speaks in issues and pieces, and beats step aside. |
| `lenses.spec.ts` | Tests: Read it back shows echoes and watch words and selects them on the page; pacing and names read the whole book. |
| `library-sync.spec.ts` | Tests: a brand-new second computer can turn on sharing from the Library, with no novel open. |
| `mosaic.spec.ts` | Tests: Mosaic & Ink starts with the Sounding Board off, and no trace of it outside its Settings page. |
| `november.spec.ts` | Tests: notes for later: typed in the page, left out of the count, gathered on Where was I. |
| `organization.spec.ts` | Tests: Story Brain lists, answering a question, a readable connection, and the Story Trail. |
| `padtasks.spec.ts` | Tests: words on the pad become a task and a label, and a task due today shows on Where Was I?. |
| `pagebreak.spec.ts` | Tests: a page break starts a new page, is saved, and can be removed. |
| `pages-read.spec.ts` | Tests: the Sounding Board reads new pages and its offers wait for her. |
| `pages.spec.ts` | Tests: the Writing Room shows Word-style pages that never touch the text. |
| `pitch.spec.ts` | Tests: The Pitch Kit saves her logline into the Story World and says when the story has moved on. |
| `press.spec.ts` | Tests: a publication: the article card, the fact-check list, Editorial Calendar, and the email export. |
| `progress.spec.ts` | Tests: drafting progress: a push and a daily goal, tracked day by day on Where was I. |
| `pubhome.spec.ts` | Tests: a publication: Where Was I? shows the next issue, and every screen speaks of issues and pieces. |
| `push-pause.spec.ts` | Tests: a running push is changed, paused or ended early in Settings, never replaced; a pause shows as books on their sides. |
| `questions.spec.ts` | Tests: Ask Them All puts one question to several characters, and places have question sets. |
| `readaloud.spec.ts` | Tests: Read Aloud lets her choose a narrator and a voice per character, grouped by accent. |
| `remind.spec.ts` | Tests: Remind me answers beside the page and never leaves the scene. |
| `replace.spec.ts` | Tests: replace a name across her pages, see it first, and undo it in one step. |
| `research.spec.ts` | Tests: the Research Room: her search engine, trusted sources pinned to a book, and back to the page. |
| `search.spec.ts` | Tests: a search result opens its conversation at the very message. |
| `seed.spec.ts` | Tests: I Declare War comes in from her planning, statuses and sources intact. |
| `series.spec.ts` | Tests: Series Memory shows what the book before knows, and brings a character in. |
| `setup2.spec.ts` | Tests: plant the seed: a blank novel\. |
| `shelf.spec.ts` | Tests: a novel is removed from the shelf and put back. |
| `starterkit.spec.ts` | Tests: a starter kit sets up a mystery, and a romance mixes in as secondary. |
| `storybrain.spec.ts` | Tests: a character holds competing possibilities, decisions with history, and identity that is never assumed (R-A-023, R-A-027, R-A-071). |
| `storytime.spec.ts` | Tests: interview a character, then see the reader response map and soundtrack. |
| `stylemood.spec.ts` | Tests: the style sheet and the spelling menu teach the book its words; Self-Editing finds a broken rule; the mood board ties a picture to a record. |
| `sync.spec.ts` | Tests: work done on the other computer comes in with one click, and the Surface shows up by name. |
| `turndepth.spec.ts` | Tests: the scene card tells a scene that went deeper from one that held still, and the choice stays hers. |
| `units.spec.ts` | Tests: in the Practice Book: scene and sequel forming in The Living Mosaic, and a character at a glance. |
| `valuesquare.spec.ts` | Tests: storylines read as a braid, and each opens its Value Square. |
| `versions.spec.ts` | Tests: a book names and numbers its files the way the writer chose. |
| `welcome.spec.ts` | Tests: a first-visit welcome in each room, once, with Show Me the Welcome Again; Looking for This? in Help. |
| `window-scroll.spec.ts` | Tests: the window never scrolls past the page: no blank cream area under Where was I?. |
| `world.spec.ts` | Tests: fantasy opens the worldbuilding kit: kinds of beings, magic, world history and more. |
| `writing.spec.ts` | Tests: without the app key the window cannot reach any work. |
| `writingroom.spec.ts` | Tests: Start writing opens the page, and the one sentence becomes the book\. |
| `zoom.spec.ts` | Tests: zoom from the whole story to a scene and its page, and back, never losing the place (AC13, R-C-066, R-C-072). |

#### `tests/fixtures/`

| File | What it is for |
| --- | --- |
| `chatgpt-export.json` | A small sample ChatGPT export, for the import tests. |
| `claude-export.json` | A small sample Claude export, for the import tests. |

<!-- file-map:end -->

# Part 4: Your Data

## Where Everything Lives

Story Canon and Mosaic & Ink each keep their own folders, so they never touch each other's books. In the paths below, `%APPDATA%` is your roaming application folder (usually `C:\Users\<you>\AppData\Roaming`) and `Documents` is your Documents folder. Type `%APPDATA%` into the File Explorer address bar to go straight there.

| What | Story Canon | Mosaic & Ink |
| --- | --- | --- |
| **Your library** (every book, record, scene and change) | `%APPDATA%\Story Canon\library.sqlite3` | `%APPDATA%\Mosaic & Ink\library.sqlite3` |
| Its working files while the program is open | `library.sqlite3-wal` and `library.sqlite3-shm` beside it | the same |
| **The log** (what went wrong, when something does) | `%APPDATA%\Story Canon\story-canon.log` | `%APPDATA%\Mosaic & Ink\mosaic-and-ink.log` |
| The port it last used | `port.txt` in the same folder | the same |
| Your Claude API key, encrypted by Windows | `claude-key.bin` in the same folder | the same |
| Your online voice keys, encrypted by Windows | `voice-keys.bin` in the same folder | the same |
| The window's own memory (last open book, binding color, which tab) | The window's browser storage, inside the same folder | the same |
| **Backups** | `Documents\Story Canon\Backups`, or the folder you chose in Settings | `Documents\Mosaic & Ink\Backups`, or your chosen folder |
| **Exports** | `Documents\Story Canon\Exports` to start; you choose each time | `Documents\Mosaic & Ink\Exports` |
| **Shared books** (sharing between computers) | The shared folder you chose, such as OneDrive | the same |
| Notes from the road | One Word file per book in the shared folder | the same |

**Never move or edit `library.sqlite3` while the program is open.** Its `-wal` file holds changes not yet folded into the main file; copying one without the other gives a broken copy. To copy your library by hand, close the program first, or use Make a Backup Now.

## What Is Inside the Library

The library is one SQLite database with these tables. You never need to open them, but knowing what is where helps when reading an error or the code.

| Table | What it holds |
| --- | --- |
| `meta` | The library's schema version (which migrations it has had). |
| `projects` | Each book: title, kind, profile (genres, setup, settings), stage. |
| `settings` | Library-wide settings, such as your chosen backup folder and author profile. |
| `elements` | Story Brain records: characters, places, events, ideas, questions and every kind. |
| `statements` | The facts on each record, each with status, source and time: ink and pencil, and their history. |
| `links` | Connections between records. |
| `kinds`, `field_defs` | Kinds and fields you added yourself. |
| `sources`, `excerpts` | Where facts came from: a document, a conversation, your own entry, and the exact passage. |
| `chapters`, `scenes` | The manuscript: chapters (or issues) and scenes (or pieces or sections), in order, with their prose. |
| `scene_revisions` | Every earlier version of every scene (Earlier Versions). |
| `autosave_journal` | What you are typing right now, saved within a second, before it becomes a revision. |
| `drafts`, `draft_scenes` | Whole drafts you finished and kept (Drafts). |
| `arrangements`, `scenes_v` | Alternate orders and views of scenes. |
| `conversations`, `turns`, `marks` | Conversations kept word for word, and what you marked in them. |
| `proposals` | Suggestions waiting for you, from the Sounding Board or an import. |
| `imports` | Imports in progress and their review. |
| `finding_notes` | Your answers to continuity questions, such as "intentional". |
| `batches`, `journal` | The history of every change: the Story Trail and Undo. |
| `writing_state`, `trail`, `writing_sessions` | Where you left off, the Writing Trail, and each writing session. |
| `pad_entries`, `pad_marks` | The Scratch Pad, its tasks and labels. |
| `reader_notes` | Beta reader comments. |
| `mood_items` | The Mood Board's pictures and links. |
| `shared_events` | Events shared between companion novels. |
| `press` | Nonfiction and publications: every Article Card, issue card, Chapter Card and project list. |

## How It Is Saved and Loaded

- **Saving.** Every change goes through the store in a batch: one transaction (all or nothing), one journal entry. SQLite writes in crash-safe WAL mode and waits for the disk before carrying on.
- **Typing** is saved to the autosave journal within a second, and committed as a revision after a longer pause, on leaving the scene, or on closing.
- **Loading.** When the program starts, it opens the library, brings it up to date (migrations, below), and the window asks for what each screen shows. Nothing about your books is kept in the window itself except a few view choices.
- **Deleting** almost always marks rather than erases. Deleted books wait under Removed Novels (or Removed Projects); deleted scenes and chapters can be brought back from the Binder.

## Backups

| Kind | When | How many are kept | Name ends with |
| --- | --- | --- | --- |
| Automatic | Every 30 minutes while there are changes, and on close | 20 | `-auto.sqlite3` |
| Manual | When you click Make a Backup Now | 50 | `-manual.sqlite3` |
| Before sharing brings work in | Each time newer work comes in from your other computer | 30 | `-sync.sqlite3` |
| Before an upgrade | When a newer version is about to change the library's shape | 5 | `-before-upgrade.sqlite3` |

Every backup is a complete copy of the whole library (every book), checked for damage as it is made; a copy that fails the check is not kept. Each is named with the date and time it was made.

**An archive** is different: one book, as a single `.json` file with its whole history, made with Save an Archive of This Novel. Archives come back in through the Library, and never overwrite a book already there.

## What Happens to Your Data During an Update

1. **The installer replaces the program, never your data.** It writes only to the program's own folder. Your library, backups and keys are in other folders, and the uninstaller is set to leave them alone.
2. **The first time the new version opens,** it looks at the library's schema version.
   - If the new version has no new migrations, nothing changes.
   - If it has new migrations, it first saves a **before-upgrade copy** of the library exactly as it was (since December 7, 2026), then runs each new migration in its own transaction. A migration that fails is rolled back, the program says it could not start, and your library is exactly as it was.
3. **After an upgrade, an older version can no longer open the library.** It refuses with "This data was created by a newer version of the app." Nothing is damaged; it simply will not guess. Part 7 explains how to go back anyway, using the before-upgrade copy.

Of the program's fourteen schema versions so far, most updates have none; a new one arrives only when a feature needs a new table or column (the latest, version 14, added the `press` table for nonfiction and publications).

# Part 5: Building and Running It

## What You Need

**Difficulty: Moderate.** On the computer you build from:

- **git** (to get the code and send changes).
- **Node 22** (the same version GitHub uses).
- **The code**: `git clone https://github.com/yoallen/novel-studio`, then, inside the folder, `npm ci` to download the outside libraries exactly as recorded in `package-lock.json`.

Commands below are typed in a terminal (PowerShell on Windows) inside the project folder.

## The Normal Way to Make an Installer: Push to Main

**Difficulty: Easy** once the code is ready. This is how every installer you have used was made.

1. Changes are made and tested on the working branch, `guide-rebuild`, and pushed there: `git push origin guide-rebuild`.
2. When they are ready to become an installer, they are pushed to `main`: `git push origin guide-rebuild:main`.
3. GitHub Actions starts the **Windows installer** build. It:
   - runs the typecheck and the unit tests (if either fails, it stops and no installer is made);
   - builds Story Canon and Mosaic & Ink side by side, each numbered **0.1.<build number>**;
   - checks that each window was built as the right edition;
   - installs each one on a fresh Windows machine, starts it, and checks it opens its library and serves its page;
   - keeps both installers for download.
4. **To download them:** on GitHub, open the repository, click **Actions**, click **Windows installer**, click the run at the top of the list, and scroll to **Artifacts**. `Story-Canon-Setup` and `Mosaic-and-Ink-Setup` each download as a zip holding the Setup .exe.

A full build takes about five minutes. GitHub keeps each run's installers for 90 days.

## Running It on Your Own Computer, for Trying a Change

**Difficulty: Moderate.**

| To do this | Type this | What happens |
| --- | --- | --- |
| Run it in your browser | `npm run start` | Builds the window, starts the service, and prints an address with a token. Open `http://127.0.0.1:47321/#t=<the token>`. Its library is a throwaway one in `.studio-data`, so your real books are never touched. |
| Run it as the desktop program | `npm run desktop` | Builds and opens the real desktop program. **This uses your real library**, so be careful. |
| Run Mosaic & Ink instead | In PowerShell, first `$env:STORY_EDITION='mosaic'`, then either command above | The same, built as Mosaic & Ink. |
| Make an installer locally (Windows only) | `npm run dist:win` | The installer lands in the `release` folder, numbered 0.1.0. The GitHub way is better: it is numbered, tested and smoke-tested. |

## Running the Checks

**Difficulty: Moderate.** Run these before any push to `main`.

| Check | Command | How long |
| --- | --- | --- |
| The typecheck | `npx tsc --noEmit -p .` | Under a minute |
| The unit tests | `npx vitest run` | About a minute |
| The end-to-end tests (Story Canon) | `npx vite build`, then `npx playwright test` | About six minutes |
| The end-to-end tests (Mosaic & Ink) | With `STORY_EDITION=mosaic`: `npx vite build`, then `npx playwright test tests/e2e/mosaic.spec.ts tests/e2e/pubhome.spec.ts tests/e2e/press.spec.ts tests/e2e/kinds.spec.ts` | About a minute |
| No two files whose names differ only by capital letters (they collide on Windows) | `git ls-files \| tr 'A-Z' 'a-z' \| sort \| uniq -d` (prints nothing when all is well) | Seconds |
| The file map is current | Part of the unit tests | |

The first time on a new computer, `npx playwright install chromium` downloads the browser the end-to-end tests drive. The full Mosaic & Ink run of every end-to-end test fails on tests written for the Sounding Board; that is expected, which is why its list above is chosen.

## Where the Output Goes

| Output | Where |
| --- | --- |
| The built window | `dist/ui` |
| The built desktop shell | `dist-electron` |
| A locally built installer | `release` |
| Installers built on GitHub | The Actions run's Artifacts (90 days) |
| A tagged release (see Part 7) | The repository's Releases page, kept for good |
| What a failed end-to-end test leaves | `test-results`: a screenshot and a page snapshot |

# Part 6: When Something Breaks

## First Steps for Any Problem

**Difficulty: Easy.**

1. **Your work is almost certainly safe.** Typing is saved within a second, and the library cannot be half-written. Do not start deleting or moving files.
2. **Read the log.** `%APPDATA%\Story Canon\story-canon.log` (or `mosaic-and-ink.log`). The last lines usually name the problem.
3. **Note what you were doing**, the exact words of any message, and which version you have (Help, then About Story Canon, or the same link in the Library).
4. **Make a backup** if the program will open (Settings, page 8, Make a Backup Now).
5. **Bring it to Claude** with the report below.

### Reporting a Problem

Copy this, fill it in, and paste it into a conversation with Claude in the program's project:

```
Program and version: (Story Canon or Mosaic & Ink, version from About)
What I was doing:
What I expected:
What happened instead (exact words of any message):
Can I make it happen again? How:
Last lines of the log:
Does it happen in one book, or every book?
```

## Known Problems and Their Fixes

### "Story Canon could not start. Your work is safe."

**Likely causes, in order:**

- **Another copy is still closing.** Wait a minute and open it again.
- **The library was made by a newer version** ("This data was created by a newer version of the app"). You opened an older version after a newer one upgraded the library. Install the newer version again, or follow Part 7 to go back properly.
- **A migration failed** ("Upgrade N found broken references; nothing was changed"). The library is untouched. Reinstall the previous version (Part 7) and bring the log to Claude; this is a bug in the update.
- **The disk is full or the folder is not writable.** Free space, then open it again.

### The window opens blank, or says it cannot reach your work

The window lost its connection to the service, usually after the computer slept. Close the program fully and open it again; the service starts fresh with a new token.

### "Saved" does not appear, or a save is refused

- **Two windows on the same scene.** The second save is refused on purpose, and both texts are kept. Close one window, then choose which text stays.
- **The program was closed before the typing became a revision.** On reopening, the scene offers both: choose which to keep. Nothing is lost.

### Sharing between computers

- **"Newer work waiting"** notice: click Bring It In; a backup is made first.
- **Both computers changed the same book:** the program asks which stays the main one. The other is kept beside it on both computers, so choosing cannot lose work.
- **Nothing arrives:** check that OneDrive is running and the shared folder is available offline on both computers.

### Backups

- **A backup failed its check** and was not kept: usually a full disk or a folder that disappeared. Make a Backup Now, and if it fails, choose another folder.
- **Your chosen backup folder is a USB stick that is unplugged:** automatic backups need the folder to be there. A synced folder such as OneDrive is always connected.

### The Sounding Board

- **It says it cannot be reached:** check the internet connection, then the key in Settings (page 4). A key that stopped working needs replacing at console.anthropic.com.
- **"Secure storage is not available on this computer":** Windows could not encrypt the key. Signing out of Windows and back in usually clears it.

### Installing

- **"Windows protected your PC"** when running a Setup file: the installers are not signed with a paid certificate, so Windows does not recognize the publisher. Click **More info**, then **Run anyway**.

### The GitHub build failed

On the Actions page, click the failed run and look for the red step:

| Red step | What it means | What to do |
| --- | --- | --- |
| `tsc --noEmit` or `vitest run` | A code mistake the checks caught. No installer was made, which is the point. | Bring the failure text to Claude. |
| Check the window is ... | The window was built as the wrong edition. | A build setting broke; bring it to Claude. |
| Smoke test the installed app | The installer was made but the program did not start on a fresh machine. | Do not install this version. Bring the step's output to Claude. |
| Anything during `npm ci` | GitHub could not download a library. | Usually temporary: click Re-run jobs. |

### Tests that are known to be unreliable

| Test | What happens |
| --- | --- |
| `writing.spec.ts`, "writing survives a reload" | Fails on every run in the build environment; the behavior itself is covered elsewhere. Known since before December 2026. |
| `writing.spec.ts`, "two windows on one scene", `push-pause.spec.ts`, `storytime.spec.ts` | Sometimes fail late in a long full run and pass when run on their own. Rerun the one test before worrying. |

### Likely Failure Points

The places most likely to break when something changes, so you know where to look first:

- **A migration** (`src/core/schema.ts`): the only change that alters your library's shape. Covered by the before-upgrade copy.
- **The edition marks** in the guide: a missing closing mark shows Sounding Board words in Mosaic & Ink. `tests/edition.test.ts` catches it.
- **Windows-only differences**: file names that differ only by capitals, the ampersand in "Mosaic & Ink" in folder names, path separators. The installer build on a real Windows machine catches most.
- **Outside services**: Claude, Wiktionary, online voices. Each fails gracefully: the rest of the program works without them.

# Part 7: Going Back to a Version That Worked

## When to Use This

An update installed fine but something important is broken, and you need to keep writing while it is fixed.

## Path A: Reinstall the Previous Installer

**Difficulty: Easy** when the update did not change the library's shape; **Moderate** when it did.

1. **Get the previous installer.** From GitHub: Actions, Windows installer, the run before the bad one, Artifacts. (Or from your own saved copies; see Keep the Good Ones, below.)
2. **Close the program.**
3. **Run the older Setup file.** It installs over the newer one. Your library is not touched.
4. **Open the program.**
   - **If it opens, you are done.** The update had no migration.
   - **If it says "This data was created by a newer version of the app,"** the update changed the library's shape. Continue with step 5.
5. **Swap in the before-upgrade copy:**
   1. Close the program.
   2. In `%APPDATA%\Story Canon`, rename `library.sqlite3` to `library-newer.sqlite3`. If `library.sqlite3-wal` and `library.sqlite3-shm` are there, rename them the same way (`library-newer.sqlite3-wal`, `library-newer.sqlite3-shm`). **Do not delete them.**
   3. In your Backups folder, find the newest file ending `-before-upgrade.sqlite3`. Copy it into `%APPDATA%\Story Canon` and rename the copy `library.sqlite3`.
   4. Open the program. You are back at the moment before the update.
6. **Anything you wrote after the update** is in `library-newer.sqlite3`, not lost. Once the bug is fixed and you update again, bring that work back with Claude's help (the simplest way: open the fixed version on `library-newer.sqlite3`, save an archive of each changed book, and bring the archives in).

## Path B: Undo the Change in the Code

**Difficulty: Advanced.** Practice first: read the change log entry for the bad version, and find its commit on GitHub (the repository's Commits page).

Undoing a change makes a new commit that reverses it, so history is never lost and the next installer has the old behavior:

1. `git revert <the commit>` on the working branch (Claude can find the commit and do this).
2. Run the checks (Part 5).
3. Push to `guide-rebuild`, then to `main`. A new installer is built, with a higher number, without the bad change.

**Never rewrite `main`'s history** (no force pushes): your other computers, the change log and the builds all count on it.

## Keep the Good Ones

GitHub keeps each build's installers for 90 days. For versions you rely on:

- **Save the Setup files** in a folder of your own, such as `OneDrive\Installers\Story Canon`, named by version. **Easy.**
- **Or tag the version as a release**, so GitHub keeps it for good on the Releases page. **Moderate**: tags build with the version written in `package.json`, so the tag and that number should be set together. Ask Claude to do it the first time.

# Part 8: Keeping This Guide Current

**The standing rule** (yours, December 7, 2026): each time the code changes, this guide and its change log change with it. Concretely, every change to the program:

1. **Adds a line to the change log** (Part 10): the date and time, the version of the program it shipped in, what changed in plain words, and anything it changes about the data or the rollback.
2. **Updates the sections it touches** in Part 2, 4, 5, 6 or 7.
3. **Keeps the top comment of every file it adds or changes** true, and reruns `npx tsx scripts/file-map.ts`.
4. **Raises the guide's version** and renames the file with the new date and time: `Story-Canon-Developer-Guide-v<version>-<yyyy-mm-dd>-<hhmm>.md`, 24-hour time so files sort in order. A small change raises the second number (1.0 to 1.1); a reorganization of the guide raises the first (1.x to 2.0). The old file is renamed in git, not copied, so the folder holds only the current guide and git keeps every earlier one.

`CLAUDE.md` carries the same rule, so every session that works on the code knows it.

# Part 9: Learning Path

If you would like to learn the code a little at a time, here is an order that builds on itself. Each step names its difficulty; the earlier steps make the later ones easier.

| Step | Difficulty | Read or do |
| --- | --- | --- |
| 1 | Easy | Read `src/brand.ts` and `src/ui/clock.ts`: short files where your own rules are code. |
| 2 | Easy | Read `src/kinds.ts` and `src/ui/vocab.ts`: how a publication's words differ from a novel's. |
| 3 | Easy | Open `src/ui/guide/03-home.md` beside `src/ui/Home.tsx`, and find the same words in both. |
| 4 | Easy | Read the top comment of every file in `src/core`, using Part 3 as the list. |
| 5 | Moderate | Run the unit tests (`npx vitest run`) and watch them pass. Then open `tests/press-desk.test.ts` and read one test: it reads like a short story of what should happen. |
| 6 | Moderate | Follow one route: in `src/server/routes.ts`, find `/api/scenes/:id/piece/keep` (Keep This Version), then find `keepVersion` in `src/core/press.ts`. |
| 7 | Moderate | On the working branch, change one word in `src/ui/pressTeach.ts`, run the checks, and see the change with `npm run start`. Then undo it with `git checkout -- src/ui/pressTeach.ts`. |
| 8 | Advanced | Read `src/core/store.ts` and `src/core/schema.ts` together: how a batch is saved and how a migration runs. |

# Part 10: The Change Log

Newest first. Times are Eastern. Program versions are the installer numbers (0.1.<build>).

## 2026-12-07, 8:44 a.m., Developer Guide 1.0, installer 0.1.85

- **New:** this Developer Guide, in `docs/developer-guide`.
- **New safety net for going back:** before an update changes the library's shape, a copy of the library exactly as it was is saved in the Backups folder (`-before-upgrade.sqlite3`, the five most recent kept). Code: `copyBeforeUpgrade` in `src/core/backup.ts`, called from `src/server/app.ts` before the library opens. Test: `tests/upgrade-copy.test.ts`. Data: no change to the library itself.
- **New:** `scripts/file-map.ts` writes Part 3 from each file's top comment, and `tests/file-map.test.ts` fails when the map falls behind.
- **Changed:** a top comment added or rewritten on the files that lacked a plain one (`App.tsx`, `Editor.tsx`, `Home.tsx`, `ElementPage.tsx`, `NovelSetup.tsx`, `SettingsView.tsx`, `StoryBrain.tsx`, `FilesView.tsx`, and others), so every file says what it does.
- **Rollback:** nothing in this change needs one; the program behaves as before.

## Before This Guide: The Most Recent Installers

For reference, the versions just before the guide began, all built on December 6, 2026:

| Version | What came in |
| --- | --- |
| 0.1.84 | Reading My Own Draft on the Article Card (Keep This Version, As a Reader First, Ideas in My Draft, Craft Moves); The Open Letter and The Devotional; It Also Has Something Of. |
| 0.1.83 | Ask a Deeper Question; Lines I Want to Keep; What Else Is Coming Up. |
| 0.1.82 | The writer's side of the Article Card: What Kind of Piece, Thinking It Through, The Outline, Where I Am in the Writing, Does It Hold Together?; Where It Ran. |
| 0.1.81 | Every screen fits a publication and a nonfiction book: Publication Setup, Book Setup, The Next Issue and The Book at a Glance on Where Was I?, The Media Kit, Fact-Check, Remind Me by kind. |
| 0.1.80 | Nonfiction and publications first arrived: the Article Card, the Editorial Calendar, The Back of the Book, the email newsletter export (schema version 14). |

The full history of the program, decision by decision, is in `docs/FUTURE.md`, and every change is in git's history on GitHub.
