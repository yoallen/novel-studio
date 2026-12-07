import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BRAND } from '../brand';
import { EDITION_ID, HAS_AI } from '../edition';
import { clockTime } from './clock';

// About: the program's name, version, when this copy was built, which edition it is, and what is new.

/** What is new in this copy, in plain words. The newest first. */
export const WHATS_NEW: { title: string; items: string[] }[] = [
  {
    title: 'December 2026',
    items: [
      'Publication Setup: a kit for a newsletter, magazine, newspaper or blog, with how often it comes out, how it reaches readers, its promise, its masthead and its usual lengths.',
      'Book Setup for a nonfiction book: a kit for memoir, narrative nonfiction, how-to, devotional, biography or essays, and who the book is for, what they take away, why you, and what it leaves out.',
      'Where Was I? for a publication: The Next Issue, with its lineup, its status and date, and what it needs before it goes out. For a nonfiction book: The Book at a Glance.',
      'The Media Kit, for a publication: your pitch, About page, welcome note, readers, numbers and rates. And Fact-Check in the Editor\'s Desk, across every issue not yet sent.',
      'Reading My Own Draft, on the Article Card: Keep This Version, word for word; As a Reader First; Ideas in My Draft; and Craft Moves, from anaphora to the volta. Plus The Open Letter and The Devotional, and It Also Has Something Of for a piece that blends kinds.',
      'Ask a Deeper Question, on Thinking It Through: seven ways of thinking, each with its pattern, to form questions of your own. Plus Lines I Want to Keep and What Else Is Coming Up.',
      'The writer\'s side of the Article Card: What Kind of Piece (seventeen kinds, by what drives them, or Still Discovering), Thinking It Through shaped to the kind, Other Ways In, The Outline, Where I Am in the Writing with questions for each stage, and Does It Hold Together?',
      'Every screen in a publication or a nonfiction book now uses its own words: issues and pieces, chapters and sections, and Remind Me questions of its own.',
      'Read It Back has a second way to read, As a Book: your chapter as two pages side by side, turned like a book, with the same page numbers as the Writing Room.',
      'Start a New Page Here: a page break inside a chapter, with Ctrl+Enter or a right-click. Every export keeps it.',
      'Drag a scene in the Binder to move it, within a chapter or into another.',
      'How Deep, on a scene card: The Positive, The Contrary, The Contradictory or The Negation of the Negation under each value, so a scene that stays on a minus can still go deeper.',
      'The Value Square for every storyline, and the Braid: your storylines as threads, with a gold knot where one scene moves two.',
      'The Authorship Record: the words you typed, kept apart from words you pasted or brought in, with a report you can save.',
      'Online voices for Read It Back, from Microsoft Azure or ElevenLabs, with your own key.',
      'The Wall Display: a few big numbers to read from across the room.',
      'About, under Help, and the version at the foot of the Library.',
      'The Research Room: a walled-off browser that forgets every sign-in, with your own search engine, ads blocked, clips that keep their source, and Trusted Sources for all your books.',
      'Dictionary and Thesaurus beside the page, built in and without ads, with Tip of My Tongue.',
      'Remind Me in every room, with Who Goes by What Name? and When Is This?, and Common Things You Can Do Here.',
      'Spelling suggestions on the page, the Style Sheet, the Mood Board, Companion Novels and Genre Starter Kits.',
      'Parts print on their own page in every export, and come in from an imported manuscript.',
      'Right-click a picture in the Research Room to keep it on the Mood Board, with the page it came from.',
      'Your Book Is Yours, said plainly in About.',
      'The Practice Book: The Keeper of Gull Point as a real book to try anything in, from the Library.',
      'A welcome the first time you open each room, Looking for This? when you seem to be hunting, and Help that understands plain words.',
      'My Pad for Every Book, beside each book\'s own Scratch Pad.',
      'Planted for a Later Book in Series Memory, and Plot Holes across companion novels.',
      'Every Story Brain record at a glance, like the scene card.',
      'Scene and Sequel, as They Form, in The Living Mosaic, and new pieces that settle in since you last looked.',
      'Start a Project: a novel, a nonfiction book, or a publication (a newsletter, magazine or paper) in issues and pieces.',
      'For a publication: The Article Card (headline, dek, angle, shape, lede, nut graf, kicker), Sources and Facts with The Fact-Check List, Already Covered, the Editorial Calendar with departments and corrections, and an Email Newsletter export.',
      'For a nonfiction book: The Chapter Card (promise, takeaway, reflection questions, notes), The Back of the Book (notes, bibliography, index, permissions, real people), and The Book Proposal in The Pitch Kit.',
      'Deeper beat teaching: moments, sections and snapshots, common shapes with Gull Point examples, the threads under each beat, and whose beat it is.',
    ],
  },
];

const built = (() => { try { const d = new Date(__BUILD_TIME__); return isNaN(d.getTime()) ? '' : `${d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}, ${clockTime(d)}`; } catch { return ''; } })();

export function edition() {
  if (EDITION_ID !== 'mosaic') return 'Story Canon, with the Sounding Board always on.';
  return HAS_AI ? 'The Sounding Board is on. Turn it off in Settings, page 4.' : 'The Sounding Board is off. Turn it on in Settings, page 4.';
}

export function AboutDialog({ onClose }: { onClose: () => void }) {
  const [news, setNews] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  const guide = () => { onClose(); window.dispatchEvent(new CustomEvent('ns-help', { detail: '' })); };
  return createPortal(
    <div className="about-scrim" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="about" role="dialog" aria-modal="true" aria-label={`About ${BRAND.name}`}>
        <div className="about-band"><p>{BRAND.name}</p></div>
        <div className="about-body">
          {BRAND.motto && <p className="about-motto">{BRAND.motto}</p>}
          <p>A writer's study for planning, writing and finishing a novel, for plotters, pantsers and every writer in between.</p>
          <section className="about-promise" aria-label="Your Book Is Yours">
            <h2>Your Book Is Yours</h2>
            <ul>
              <li>It lives on your computer, not on someone else's server.</li>
              <li>It leaves in standard files (Word, PDF, EPUB, plain text) whenever you want, and nothing is held back.</li>
              <li>It is never locked behind a subscription. If you stop paying for anything, your books still open.</li>
              <li>Your words are never used to train anything.</li>
            </ul>
          </section>
          <dl className="about-facts">
            <dt>Version</dt><dd>{__APP_VERSION__}</dd>
            {built && <><dt>Built</dt><dd>{built}</dd></>}
            <dt>Edition</dt><dd>{edition()}</dd>
          </dl>
          {news && (
            <section className="about-news" aria-label="What's New">
              {WHATS_NEW.map((n) => (
                <div key={n.title}>
                  <h2>{n.title}</h2>
                  <ul>{n.items.map((i) => <li key={i}>{i}</li>)}</ul>
                </div>
              ))}
            </section>
          )}
          <div className="about-actions">
            <button className="btn link" aria-expanded={news} onClick={() => setNews(!news)}>{news ? "Hide What's New" : "What's New"}</button>
            <button className="btn link" onClick={guide}>Open the Guide</button>
            <span className="grow" />
            <button ref={closeRef} className="btn write" onClick={onClose}>Close</button>
          </div>
        </div>
      </section>
    </div>,
    document.body,
  );
}

/** A small button that opens About, wherever it is placed. */
export function AboutButton({ label, className = 'btn link small' }: { label?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className={className} onClick={() => setOpen(true)}>{label ?? `About ${BRAND.name}`}</button>
      {open && <AboutDialog onClose={() => setOpen(false)} />}
    </>
  );
}
