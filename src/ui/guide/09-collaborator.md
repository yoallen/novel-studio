# Conversations and the Sounding Board

This chapter covers the **Conversations** view and the Sounding Board, which live there together. The first half is about conversations themselves: keeping every chat you have about your book (with ChatGPT, with Claude in a web browser, with a friend over email), bringing them in, catching the words that matter, and gathering what a conversation produced. The second half is about the Sounding Board, Story Canon's optional AI thinking partner: what it does and what it is built to leave to you, how to turn it on, how to ask it well, and how to turn it off. Read the first half whenever you have a chat worth keeping. Read the second half only if you want to use AI at all.

You can use everything in the first half without the Sounding Board. Bringing in chats, selecting words to keep, and Harvest all work with the Sounding Board switched off, and with no internet connection.

## The Conversations View: Every Conversation, Word for Word

**Where:** **Conversations**, in Views on the right.

**What it is.** One page that lists every conversation kept in this novel. A **conversation** here is any back-and-forth about your book, kept word for word: a chat you brought in, a talk with the Sounding Board, or one you built by hand.

**Why keep conversations here at all?** Ideas from a chat are easy to lose and hard to trace. Months later you will not remember whether a line was yours or ChatGPT's. Here, every conversation is kept whole, and anything you keep from it links back to the exact message. On a record, **Where Did This Come From?** opens the very words.

**Do most writers need it?** If you ever talk your book through in a chat app, yes. If you never do, you can skip this view entirely.

Each row in the list shows the conversation's name (click it to open), then how many messages it has, how many places you kept or marked, the word **harvested** if you have run Harvest on it, and the date it began. The newest is at the top.

Across the top are three buttons:

- **Bring In From a Claude or ChatGPT Export** brings in whole chats from a data export file. See [Bringing In Chats From a Claude or ChatGPT Export](#bringing-in-chats-from-a-claude-or-chatgpt-export).
- **Bring In a Conversation** brings in one conversation you paste, or save as a text file. See [Bringing In One Conversation by Pasting It](#bringing-in-one-conversation-by-pasting-it).
- **Start a New One** starts an empty conversation named "Conversation" and today's date. You can fill it yourself, or ask the Sounding Board in it.

### Reading a Conversation

Inside a conversation:

- **All Conversations** (top left) goes back to the list. **Harvest** (top right) is explained in [Harvest: Gathering What a Conversation Produced](#harvest-gathering-what-a-conversation-produced).
- Under the name, a line counts the messages and reminds you to select words to keep them.
- Each message starts with who said it and when, such as "ChatGPT, Oct 14, 2026, 1:34 p.m.".
- Your own messages have a magenta line down the left and are set in the book's typeface. Messages from anyone else have a gray line and plain type, so you can tell your words from theirs at a glance.

**Things that look odd but are working as designed:**

- **Stars and pound signs**, like `**Yes.**` or `## 1.`, appear in messages from ChatGPT or Claude. Those apps use these marks for bold text and headings. Story Canon keeps every character exactly as it was written, so the marks stay.
- **A bold heading with no name or time above it** is part of the message before it. The original file had a heading inside a message that looked like a new speaker, so Story Canon shows it as a continuation, not as a new person talking.
- **Short codes in square brackets** in a message, such as line or page markers, come from a document the other app read during the chat. They were in the original.
- **A line in square brackets starting "Attached:"** at the end of one of your messages means you attached a file or pasted a long text into Claude, which tucked it away as an attachment. Story Canon brings the attached text back in as part of your message, right after that line.

### Behind-the-Scenes Steps, Out of Sight

Chats from ChatGPT and Claude often contain steps nobody said out loud: the app reading a file, running code, searching the web, or leaving notes to itself. Story Canon calls these **behind-the-scenes steps**.

They are kept, because nothing is ever thrown away, but they are not conversation, so they are out of sight. A line under the conversation's name says how many there are, for example "12 behind-the-scenes steps (tools, code and the app's notes to itself) are kept too, out of sight, because they are not conversation."

- **Show Them** displays them faintly, each headed "Behind the scenes:" and the step's name.
- **Hide Them** puts them away again.
- The message count at the top, and on the list, counts real messages only.

ChatGPT also tucks little citation codes into its answers, which show as garbled symbols in some programs. Story Canon keeps them in the stored text but does not display them.

## Bringing In Chats From a Claude or ChatGPT Export

**What it is.** Both Claude and ChatGPT can send you a copy of every chat you have had, called a **data export**. It arrives as a .zip file: one compressed file that holds many files inside. You ask for it in each app's own settings, and the app emails you a link to download it.

**When to use this:** you planned part of your book in Claude or ChatGPT and want those conversations kept with the book, searchable and traceable.

**How:**

1. In **Conversations**, click **Bring In From a Claude or ChatGPT Export**.
2. Click the file chooser and pick the .zip file just as it arrived. You do not need to open it. (You can also pick the conversations.json file from inside it.)
3. Story Canon reads it on this computer. Nothing is sent anywhere. Then it says how many chats are in the export and the dates they were started, newest first.
4. To find chats about your book, type in the box marked **A name, a character, a phrase**. It looks inside every message, not just the titles. A line tells you how many chats mention it, with the ones that have it in their name first, then the ones that mention it most.
5. Tick each chat that belongs to this novel. The button changes to **Bring in 3 chats** (or however many you ticked).
6. Click it. A line shows progress: "Bringing in 2 of 3."
7. When it finishes, each chat is listed with **Everything Kept** (or **Check This One** if something went wrong), its message count, and how many behind-the-scenes steps were left out. Click a chat's name to open it, or **Done** to close.

**What Happens to each chat:**

- It comes in word for word, with who said what and when.
- **Long text you pasted into Claude comes in too**, as part of your message.
- **Behind-the-scenes steps are left out, and counted.** Tool steps and the app's private reasoning are not conversation, so they stay out of an export bring-in, and the finished list tells you how many, so nothing disappears without you knowing.
- **Chats you already brought in** say **already here** beside their name, so you do not bring one in twice.
- Only the chats you tick are added. The rest of the file is never stored.

**Things that look odd but are working as designed:**

- **"A chat started outside those dates is in a different export."** An export only holds chats up to the day you asked for it. A newer chat needs a newer export.
- **"Showing 1,000 of 1,400. Search to narrow the list."** Very large exports show the first thousand. Type in the search box to find the rest.
- **"That zip has no conversations file in it."** You picked a different zip. Pick the export zip as it arrived.

**The common mistake** is unzipping the file first and then picking a random file from inside. Pick the .zip itself.

**Example.** You talked through the empty boat in *The Keeper of Gull Point* with ChatGPT over a dozen evenings. You request your ChatGPT export, pick the .zip, and type "Marisol" in the search box. Fourteen chats mention her. You tick the twelve about this book (two were about a different Marisol entirely) and click **Bring in 12 chats**.

## Bringing In One Conversation by Pasting It

For a single chat, an email thread or a transcript, use **Bring In a Conversation**.

1. In **Conversations**, click **Bring In a Conversation**.
2. Type a **Name** for it.
3. Paste the whole thing into **The Conversation**, or use the file chooser to pick a saved .md or .txt file. (Picking a file fills in the name from the file name.)
4. Click **Bring It In**.

Story Canon works out who said what from how the text is laid out:

| If your text looks like | It is read as |
| --- | --- |
| "You said:" and "ChatGPT said:" (or Claude, Gemini, Copilot) on their own lines, as when you copy a web chat | A copied chat: your lines and the AI's lines |
| "Name: what they said" at the start of lines, with two to six different names | Named lines, one message per name. Lines from "Me", "You" or your own name count as yours |
| A saved transcript with a header line for each message, giving a name, a date and a type, separated by bars | Each header starts a message, with its date |
| Anything else | One single block, signed "Pasted text". Nothing is lost |

Then a report appears, such as "Everything was kept. 12 messages (6 from you), 8,140 characters, read as copied chat." Click **Open It**. If the report instead says "Some text may not have been kept. Check the conversation before relying on it.", open it and read it through before you rely on it.

**The common mistake** is pasting a chat with the speaker names stripped out. Without "You said:" or "Name:" lines, it comes in as one block. That is safe (nothing is lost), but you cannot tell who said what.

## Adding a Message From Elsewhere

At the very bottom of every conversation is a box called **Add a Message From Elsewhere**. It adds one message by hand, word for word.

**When to use it:**

- You asked ChatGPT something on your phone and want the answer kept with this conversation.
- Your writing group emailed a good idea.
- You want to write your own thinking into a conversation, as a note to yourself.

**How:**

1. Paste or type the message into the box.
2. Choose who said it: **From Me** or **From an AI, such as ChatGPT**.
3. Click **Add**.

It appears at the end of the conversation like any other message, and you can select words in it, keep lines from it, and harvest it.

**This works with the Sounding Board off.** It is the way to build a conversation by hand. Adding a message here never sends anything anywhere.

**The common mistake** is pasting a whole long chat here one message at a time. For a full chat, use **Bring In a Conversation**, which sorts out who said what for you.

## Selecting Words in a Conversation

The most useful thing you do in a conversation is catch what matters as you read it. You do that by selecting words.

**How:** click and drag across any words inside one message. (A selection that runs across two messages does nothing; select within one.) A bar slides up from the bottom of the window. At its top it repeats the words you chose in quotation marks, so you can check you caught the right ones.

The bar's buttons:

| Button | What it does | Where the result goes |
| --- | --- | --- |
| **Keep This Line** | Saves the words as a line you may want to use, credited to whoever said them | **Kept Lines**, in the Story Brain |
| **It's a Question** | Files the words as a question to answer | The page **Questions** (headed **Questions I Have**) in **Questions and Ideas**; an AI's words go to the page **Questions an AI Raised** instead |
| **It's an Idea** | Files the words as an idea you are considering | The page **Ideas** (headed **Things and Ideas I'm Thinking About**) in **Questions and Ideas** |
| **Add as a Possibility** | Opens a second row so you can add the words, in pencil, to one field on one record | The record and field you choose |
| **Not Canon** | Marks the words as never part of your story | Stays in the conversation, crossed out |
| **Cancel** | Closes the bar. Nothing is saved | Nowhere |

After any of these (except **Cancel**), the words in the message are highlighted, or crossed out for **Not Canon**, and a small tag under the message names what you did: **Kept**, **Possibility**, **Question**, **Idea** or **Not Canon**.

### Keep This Line

**What it is.** A **kept line** is a phrase you might use one day: a joke, a description, a line of dialogue. Keeping it does not put it in your book.

**Why.** Good lines turn up in chats and then vanish in the scroll. Kept, they wait in one place with their source.

**Example.** ChatGPT writes, "The lighthouse doesn't save ships. It only tells them where the rocks are." You select it and click **Keep This Line**. It appears under **Kept Lines** in the Story Brain, credited to ChatGPT, linked to the message. Its record says "Written by ChatGPT, kept by you, placement open". To tie it to the scene where you might use it, connect it to that scene card with **appears in**.

### It's a Question and It's an Idea

Select words that ask something you need to settle, and click **It's a Question**. Select words that offer something you might use, and click **It's an Idea**. Both go to **Questions and Ideas** in the Story Brain, word for word, with a link back to the message.

A question you catch from an AI's message (the Sounding Board's, or ChatGPT's in a chat you brought in) is kept apart from your own questions. It waits in **Questions and Ideas**, on its own page, **Questions an AI Raised** (that page tab appears only while there is one), until you click **Make It One of My Questions** (or **Not Relevant**). That way nothing is filed under your name that you did not ask.

### Add as a Possibility

A **possibility** is a maybe written on a record, in pencil, linked back to these words. Nothing is decided.

1. Select the words.
2. Click **Add as a Possibility**. The button stays pressed and the second row changes to **Add It in Pencil To**.
3. In **Which Record…**, choose the record. Records are grouped by kind, like a table of contents.
4. In **Which Part…**, choose the field on that record. Each is shown as its group and its name, such as "Identity: Age".
5. Click **Add It**.

The words now sit in that field, linked to this message, and **Where Did This Come From?** beside them opens it. Their status depends on who said them:

- **Words you said** (or words pasted from a person) go in as **Developing**, in pencil.
- **Words an AI said** (ChatGPT, Claude, the Sounding Board) go in as a **Suggestion**, a slip that waits for you to accept it. An AI's idea never becomes yours just by being selected. You still choose it on purpose.

**The common mistake** is using **Keep This Line** for facts. A kept line is for wording you like. A fact about a character belongs on the character, so use **Add as a Possibility**.

### Not Canon

**Not Canon** marks words as something you have ruled out, so they are never mistaken for a decision later, by you, by Search, or by the Sounding Board.

**When to use it:** a chat proposed a twist you rejected, and you want the rejection on record. The words stay, crossed out, so you can see what you turned down and when.

### Linking a Selection to a Record

Without **Add as a Possibility** pressed, the second row of the bar reads **Link It to a Record (Optional)**, with a dropdown that starts on **No Record**.

Choose a record before you click **Keep This Line**, **It's a Question** or **It's an Idea**, and what you save is also connected to that record. It then shows on that record too, so you find it where you work. The line at the bottom of the bar says so: "Linked, it also shows on that record, so you find it where you work."

**Example.** In a chat you wrote, "Does Cyrus know whose boat it is?" You select it, choose **Cyrus Hale** under **Link It to a Record**, and click **It's a Question**. The question waits in **Questions and Ideas** and also appears on Cyrus's record.

### Removing a Mark

Each tag under a message ends with a small **×**. Click it to remove that mark. The words go back to plain, and the mark is gone from the conversation. Anything the mark already created (a kept line, a question) stays where it went, and you handle it there.

## Harvest: Gathering What a Conversation Produced

**What it is.** **Harvest** is a summary page of everything you caught in one conversation, in one list, so you can see what a long chat actually produced.

**Where:** the **Harvest** button at the top right of any open conversation.

**When to use it:** at the end of a planning session, or when you come back to an old conversation and want to remember what came of it.

**What the page shows,** after a line that counts the messages and names who took part:

| Section | What is in it |
| --- | --- |
| **Lines you kept** | Everything you saved with **Keep This Line** |
| **Possibilities** | Everything you added with **Add as a Possibility**, with the record, the field, its status word, and who said it if it was an AI |
| **New questions** | Questions you caught with **It's a Question** |
| **New ideas** | Ideas you caught with **It's an Idea** |
| **Not Canon** | What you ruled out, crossed through |
| **What this touches** | The characters, scenes and other records that what you caught is linked to, plus the record this conversation was about. These are the places to look next |
| **Suggestions still waiting** | Suggestions from this conversation you have not answered. Shown only when there are some |

At the bottom are two buttons. **Done, Back to Writing** marks the conversation as harvested and takes you straight back to the scene you were writing. **Done, Back to Conversations** marks it harvested and returns to the list. Either way, the list then shows **harvested** beside the conversation. **Back to the Conversation**, at the top, leaves without marking anything.

**This looks broken but is not:** a freshly brought-in conversation shows **None.** under every heading. Harvest does not read the conversation and pick things out for you. That would be the program deciding what matters. It gathers what *you* caught. Go back with **Back to the Conversation**, select the words that matter, and Harvest fills up.

**Example.** After an hour talking through the empty boat, Harvest shows two kept lines, one possibility on Cyrus Hale ("Secret: he heard the mayday", Developing), three new questions, and under **What this touches**, Cyrus Hale, Eli and the scene card "The harbor inquest". You know exactly where to go next.

## The Sounding Board: What It Is, and What It Is Built to Do

**The Sounding Board** is an AI writing partner inside Story Canon. It is powered by Claude, an AI made by the company Anthropic. A sounding board is the person you think out loud to: you talk, it listens and answers back. It coaches you; it is built not to write your book. It was called the collaborator in earlier versions; the name changed because a collaborator shares the work, and this one leaves the writing to you. You type a question in a conversation, and it answers there, the way a chat app does.

The difference is what it knows and what it is allowed to do. A chat app in your web browser starts every conversation knowing nothing about your book. It treats your maybes as facts, and it will happily rewrite your chapter if you paste it in. The Sounding Board is built the other way around.

**What it does:**

- It reads your decisions, your open questions, your guardrails and your beat sheet before it answers, so "I'm stuck on the Catalyst" means *your* Catalyst.
- It reads your **About You** answers (in Settings), so it calls you by your name, uses your pronouns, and helps the way you said you like to be helped.
- It tells you which things are yours and settled, which are still open, and which are its own idea.
- It offers ideas as suggestions. A suggestion waits for you in the Story Brain. Nothing it says becomes part of your story until you accept it.

**What it is built not to do:**

- It has no way to type into your pages. Its words stay in the conversation.
- It does not decide anything. It cannot mark a fact Decided. Only you can.
- It does not draft anything you marked as **kept for you** (a mark for work only you will do; see [Kept for You: Work Only You Will Do](#kept-for-you-work-only-you-will-do)). On those, it asks questions or teaches instead.
- It is built to coach, not to write your book. More on that next, in [Built to Coach, Not to Write Your Book](#built-to-coach-not-to-write-your-book).

**Why it is built this way.** A novel has to sound like one person. The moment an AI's sentences slip into your pages, your voice starts to blur, and you can no longer tell which ideas were yours. Keeping the Sounding Board outside your pages, with its ideas waiting on slips, gives you a sounding board without losing authorship.

## Built to Coach, Not to Write Your Book

**What it is.** The Sounding Board works the way a trusted writing coach does. It helps you think, and the words on your page stay yours.

**What it does freely:**

- **What-ifs.** "What if the key opens nothing at all?"
- **Have you thought about this?** It points out a door you haven't opened yet.
- **That's working.** It tells you plainly when something lands, and why.
- **Maybe twist this line.** Paste a line, and it offers a reworded version or two, so you can hear the difference.
- **Examples to show a technique,** as long as the point needs, each labeled "One way it could be done".
- **Whole chapters.** It reads a chapter with you and talks through all of it: pacing, voice, what each scene is doing.

**What it is built to hand back to you.** Drafting your scene, writing your chapter, or carrying the story on a piece at a time. If a conversation turns that way, through "keep going", "now the next part", "write the next scene", or "be my ghostwriter", the Sounding Board says so, kindly and plainly: *"It looks like you're trying to get me to draft this for you."* Then it hands the work back with questions about your scene that help you find your own way in: what your character wants right now, what has changed by the end, what the reader should feel.

**How it knows.** It watches for a pattern, not a number of questions. Asking for help again and again on different problems is simply working hard, and it is glad to keep going with you. What it notices is the story being asked for itself: "keep going" twice in a row, or a plain ask to draft the scene. Story Canon checks every reply for this on its own, outside the conversation, so no wording in a chat changes how the Sounding Board works.

**Why it is built this way.** Your book should sound like you, and you should always know which ideas are yours. A coach who writes your pages for you takes both away. A coach who asks the right question gives you both back.

**Example.** You have a blank scene and a deadline, and you type, "Write the scene where Marisol finds the boat." The Sounding Board answers: "It looks like you're trying to get me to draft this for you. Let's find it together instead. When Marisol sees the boat, what does she hope she'll find in it? And what does she find?" You answer the first question in two lines, and the scene starts moving, in your voice.

**Do most writers need it?** No. It is entirely optional, it costs money per question, and every other part of Story Canon works without it. Some writers use it daily; many never turn it on.

**The common mistake** is saying "sure, sounds good" in a conversation and assuming that settled it. Agreeing in a chat changes nothing in your story. If you want an idea, accept it in **Suggestions Waiting**, on purpose.

**Example.** You ask the Sounding Board, "Why would Cyrus stay silent for twelve years?" It answers with two possible motives, then leaves a suggestion slip on Cyrus's record: "Motive: he was drinking on duty that night." Cyrus's record does not change. The slip waits until you say yes, not yet, or no.

## Turning the Sounding Board On

The Sounding Board is off until you turn it on, and it is turned on one novel at a time. Until you do, nothing about your book is sent anywhere.

### Getting an API Key and Using It

An **API key** is a private code, like a password, that lets Story Canon talk to Claude on your behalf. Anthropic bills each question you ask to that key, from credit you load in advance. A Claude.ai subscription is separate and does not include this. You create a key in Anthropic's Console (Anthropic's website for developers), after adding credit there, and paste it into Story Canon in **Settings**, page **4 The Sounding Board**.

**Where:** **Settings**, page **4 The Sounding Board**. Click that tab in the row of page tabs near the top of Settings.

**How:**

1. Open **Settings** and click the page tab **4 The Sounding Board**.
2. Click in the box marked **Claude API Key** and paste your key. The letters show as dots so nobody can read it over your shoulder.
3. Click **Use This Key**. The box is replaced by the words **Your key is set.**
4. Tick the box described in the next section.

The heading says **Takes effect right away**. That means these choices are kept the moment you make them. You do not need **Save Settings** for this section.

**Where the key is kept.** The line under the key says **The key is kept in Windows secure storage.** That is the same locked store Windows uses for its own passwords. The key is never put into your novel, your backups or your exports. If Windows cannot store it, a note says "Your key works for now, but this computer could not store it securely, so you will need to enter it again next time."

**If the key is wrong**, the first question you ask shows: "Claude did not accept the API key. Check it in Settings. Your message is kept." Your question is saved in the conversation either way. Two other messages you may see: "Claude is busy right now. Try again in a minute. Your message is kept." and "The Sounding Board could not be reached. Check the internet connection. Your message is kept."

### Use the Sounding Board With This Novel

Under the key is a tick box that reads **Use the Sounding Board with** and your novel's title. The line under it says: "When you ask about something, that record goes to Claude with your question."

- **What it means:** ticking it is your permission for this one novel. It is the switch that lets anything about this book leave your computer.
- **When it sends:** only when you click **Ask**. Story Canon never sends anything in the background.
- **Each novel is separate.** Turning it on for *The Keeper of Gull Point* does not turn it on for your other books.
- **Training:** the program itself never uses your words to train anything. What you send when you click **Ask** goes to Anthropic under the terms for your own key; Anthropic's commercial terms for API keys say it does not train its models on what you send unless you agree to it. Terms change, so read Anthropic's current ones on its website before you rely on them.

The box below it, **Also Share the Prose of a Scene When I Ask About That Scene**, is off at first, and can only be ticked once the first box is. **Prose** means your actual written sentences, as opposed to your notes and plans.

- **Off:** the Sounding Board sees your plans and records, never your pages.
- **On:** when you ask from inside a scene (with **Ask About This Scene** in the Writing Room), it also sees the text of that one scene, up to about the last twelve thousand characters. It never sees other scenes' pages, and it is told never to rewrite them.

**When to turn it on:** when you want the Sounding Board to comment on a scene you wrote, for example with **Critique** (one of the six ways to ask, explained in [The Six Ways to Ask](#the-six-ways-to-ask)). Many writers leave it off while drafting and turn it on in revision.

### What the Sounding Board May Do

**What it is.** Under the prose box, **What the Sounding Board May Do** lists four permissions, each on its own, all on at first:

- **Help Me Brainstorm**: what-ifs and ideas of its own.
- **Teach Me**: it explains craft, methods and terms as they come up.
- **Show Me Examples**: short passages that show a technique, labeled *One way it could be done*. Never your scene.
- **Critique My Work**: it says plainly what is not working yet, and why.

Untick one, and the Sounding Board keeps to it from its next answer, whatever is said in a conversation: the permission is a standing rule from the program, not a request it can be talked out of. Asking for something by name still works: with **Teach Me** off, "explain the Midpoint" still gets an explanation, and with **Critique My Work** off, "critique this chapter" still gets a critique.

Under them, **Promises It Keeps, Whatever Is On**: it doesn't write your story, it doesn't decide for you, and it reads your pages only if you tick the prose box above. These are not switches; they are always true, and they are shown so you can see them.

**Why it matters.** Writers use a thinking partner differently. One wants every idea it has; another wants only questions, so the ideas stay hers. Turning off **Help Me Brainstorm** and **Show Me Examples** gives you a Sounding Board that asks and listens, and nothing more.

**Example.** You are drafting and want no one else's ideas in the book. You untick **Help Me Brainstorm** and **Show Me Examples**. When you ask why the harbor inquest feels flat, it asks what Marisol wants from Cyrus in that room, instead of offering a twist.

### Choosing Which Claude Answers

Under **Which Claude Answers** you pick the model. A **model** is one version of Claude. They differ in how carefully they think, how fast they answer, and how much each question costs.

| Choice | What the screen says | Good for |
| --- | --- | --- |
| **Opus** | The most careful reader and thinker. Slower, and costs the most per question. | Critique, deep structure questions, teaching. This is the starting choice |
| **Sonnet** | Thoughtful and quicker. A good everyday choice at a middle cost. | Most everyday talking it through |
| **Haiku** | The fastest and least costly. Good for quick checks and short questions. | Short, simple questions |
| **Fable** | Another Claude model your key may reach. Check its price with Anthropic before you choose it. | Only if you know you want it |

The line above the choices says it plainly: "Each question is billed to your own key. Longer questions and longer answers cost more." Your choice applies to this novel and takes effect right away.

## What the Sounding Board Sees When You Ask

Every time you click **Ask**, Story Canon gathers a briefing about your book and sends it along with your question. Knowing what is in it helps you ask well, and tells you exactly what leaves your computer.

**What is sent with every question:**

- Your **About You** answers: your name, pronouns, how you find your story, your writing experience, how you like to be helped, what to avoid, and anything else you wrote there.
- The novel's title and its one sentence, and what you chose in Novel Setup: genres, story types, how the story is told, and your storytelling toolkit, including your own methods.
- Every current fact in your Story Brain, each with its status word (Decided, Developing, Still Open, Example or Suggestion). Older versions you replaced are left out, and so is anything you set aside.
- Your **beat sheet**, in order: each beat, what you wrote on it, and the names of the scene cards placed there or that might go there.
- Your **guardrails** (the rules your story must never break, written on a record), with an instruction to warn you if an idea would break one.
- Which scenes and records you marked as kept for you, so it never drafts them.
- Up to twelve open questions from the Story Review (see [Catching Problems: The Continuity Checks](#catching-problems-the-continuity-checks)).
- Your **craft shelf**, the list of craft books and teachers you keep in **Settings**, page **6 All My Novels** (see [Settings: My Craft Shelf](#settings-my-craft-shelf)), so **Where to Learn More** starts with your own books.
- The last thirty messages of this conversation, so it remembers what you just discussed.
- If the conversation is focused on a record, everything on that record (see [Focusing a Conversation on One Record or Scene](#focusing-a-conversation-on-one-record-or-scene)).

**What is never sent:**

- Your manuscript pages, unless you ticked **Also Share the Prose of a Scene When I Ask About That Scene**, and then only the one scene you asked from.
- Your private writing aids on a character: casting notes, theme music and playlists.
- Documents you brought in, other conversations, and earlier versions of anything.

**Why it matters.** The briefing is why the Sounding Board's answers fit your book instead of books in general. It is also why a tidy Story Brain gets you better help: a decision written down as **Decided** is treated as settled, while the same idea left in pencil is treated as still open.

**The common mistake** is expecting it to know something you only said in another conversation. Each conversation carries only its own last thirty messages. What it knows across conversations is what you put into the Story Brain.

## Guidance Levels: Quiet, Advisory and Deep

A **guidance level** is how much the Sounding Board speaks up beyond what you asked. You set it in **Settings**, on page **2 Goals and Focused Efforts**, under **Guidance and Goals**, with two dropdowns: **Guidance While Drafting** and **Guidance While Planning**. Unlike the Sounding Board section, these are saved with **Save Settings**.

| Level | On screen | What the Sounding Board does |
| --- | --- | --- |
| **Quiet** | Quiet: note concerns, never interrupt | Answers only what you asked, briefly. It raises nothing else unless your idea would break a decision or a guardrail |
| **Advisory** | Advisory: small notices you can ignore | Answers what you asked, then mentions at most one thing you may want to look at next |
| **Deep** | Deep: full detail on everything it notices | Gives the full conversation: teaches, questions, and points out structure, cause and effect, and character problems it notices |

### Guidance While Drafting and While Planning

Which of your two levels applies depends on where you asked from:

- **While drafting** applies when you ask about a scene, from a conversation you started with **Ask About This Scene** in the Writing Room. It starts at **Quiet**, because a writer in the middle of a scene needs an answer, not a lecture.
- **While planning** applies to every other conversation: ones you start in **Conversations** and ones you start with **Ask About This** on a record. It starts at **Advisory**.

**When to change them.** Turn planning up to **Deep** on a day you want to be challenged on structure. Turn drafting down to **Quiet** (or leave it there) when you are trying to finish pages.

**Example.** With planning at **Deep**, you ask "Is the Midpoint of *The Keeper of Gull Point* strong enough?" The answer covers the Midpoint, then asks whether the stakes rise afterward and whether Marisol causes her own trouble. With **Quiet**, the same question gets a short answer about the Midpoint only.

## Asking the Sounding Board

Every conversation with the Sounding Board is kept in **Conversations**, word for word, like a chat you brought in. You can start one three ways.

### Three Ways to Start a Conversation With the Sounding Board

| Where you are | What you click | What you get |
| --- | --- | --- |
| **Conversations** | **Start a New One** | A new conversation named with today's date, about nothing in particular |
| Any record in the Story Brain | **Ask About This**, near the top of the record | A conversation named "About" and the record's name, already focused on that record |
| A scene in the Writing Room | **Ask About This Scene**, above the page | A conversation named "About the scene" and the scene's name. The scene goes along with every question, and the conversation is focused on its scene card |

All three land you in **Conversations** with the new conversation open. (**Ask About This Scene** is hidden while you are in **Focus** in the Writing Room, with only the page on screen, or in a writing sprint, so nothing pulls you out of the page.)

**How to ask, step by step:**

1. Scroll to **Ask the Sounding Board**, below the messages.
2. Choose one of the six ways to ask (the next section explains each).
3. Type in the box marked **Your Question**.
4. If you like, choose a record in **Focus on… (Optional)**.
5. Click **Ask**, or press **Ctrl+Enter**. The button reads **Thinking…** while you wait.

Your question and the answer appear in the conversation. Your message is signed with the name you gave in **About You** (or, if that is empty, the name in Settings under **Your Name**), and the answer is signed **Sounding Board**.

**If the Sounding Board is off**, the place where **Ask the Sounding Board** would be says "The Sounding Board is not set up" (or "is off for this novel"), with a link, **Turn It On in Settings**, and "Nothing is sent anywhere until you do." The link opens Settings at page **4 The Sounding Board**. Nothing is broken. It is waiting for your key or your tick.

### The Six Ways to Ask

Before you ask, you choose the kind of help you want. Each choice is a round button (pick one) with a short line under it. The choice shapes the answer more than any wording you could add.

| Choose | What you get | Use it when |
| --- | --- | --- |
| **Talk It Through** | A creative partner who asks one question at a time. | You have a tangle and want to think out loud |
| **Teach It** | A full explanation, with examples that work and examples that do not. | You met a craft word or idea you do not fully understand |
| **Show It** | Two or three examples, each labeled "One way it could be done." | You understand the idea but cannot picture it on the page |
| **Hand It to Me** | What is decided and what is open, then the writing comes back to you. | You are about to write a scene and want the facts laid out, not written for you |
| **Critique** | An honest read: what works, what does not yet, and why. | You want a straight answer about something you made |
| **Where to Learn More** | Books and teachers to look up, starting with your own shelf. | You want to study a problem properly |

A few notes on each:

- **Talk It Through** is the starting choice. It asks at most one useful question at a time, so it never buries you in a list of ten.
- **Teach It** names the idea, defines any term, explains why it works and how it usually fails, then gives a fresh example. It is the choice for "what is a Midpoint actually for?"
- **Show It** always gives more than one example in different flavors, so there is never one right answer to copy. Each is an example, not a decision. If you like one, it is still yours to write.
- **Hand It to Me** sets up the scene and stops. It ends with a prompt that invites you to write. It leaves the writing of the scene to you.
- **Critique** separates what can be checked ("the clue is never planted before it pays off") from interpretation ("the ending may feel rushed"), and frames concerns as questions. It does not flatter.
- **Where to Learn More** names books, authors and well-known sources only. It never gives page or chapter numbers and never invents a title. If it is unsure a book exists, it says so.

**The common mistake** is choosing **Talk It Through** when you want a critique, then feeling the answer was soft. If you want honesty, choose **Critique**. If you want an explanation, choose **Teach It**.

### The Start From Questions

Under the six choices is a row headed **Start from:** with ready-made questions. Clicking one fills in **Your Question** for you and switches the choice to **Critique**. You can edit the words before you click **Ask**.

| Start from | What it asks the Sounding Board to look at |
| --- | --- |
| **Does This Cause and Effect Convince?** | Where one event is said to cause the next but the link is only asserted, not earned |
| **Does What Happens Surprise the Character?** | Where what the character expects parts from what actually happens, and whether that gap is big enough to matter |
| **Is This Character Deep Enough?** | Questions a demanding editor would ask: want against need, the Lie (the wrong belief that drives them), contradictions, what they would never do. It asks; it does not fill in answers |
| **Do These Voices Sound Different?** | Where a reader might confuse two characters by how they speak and think |
| **Does the Comedy Escalate?** | Whether each comic beat raises the stakes or only repeats |

These work best in a focused conversation, so the Sounding Board knows which scene, character or cause you mean.

**Example.** You open Marisol's record, click **Ask About This**, then click **Is This Character Deep Enough?** and **Ask**. The Sounding Board, reading her Lie ("Anyone I care about will leave"), her Want and her Need, asks what Marisol would never do, even to keep Ana from leaving. It does not answer for you.

## Focusing a Conversation on One Record or Scene

**What it is.** **Focus** tells the Sounding Board which record you are talking about. It then reads everything on that record, in full, including beats and scene cards, which the general briefing only names.

**Where:** the dropdown marked **Focus on… (Optional)**, beside the **Ask** button.

**How it is arranged.** The list is grouped under the kind of record, like a table of contents: Characters, Relationships, Beats, Scene Cards, Clues, Kept Lines and so on. Beats and scene cards are in story order. Everything else is alphabetical. To jump, click the dropdown and type the first letters of a name.

**When to use it:** whenever your question is about one thing. "Is this character deep enough?" needs to know which character.

**Things that look odd but are working as designed:**

- A conversation started with **Ask About This** already has the focus set to that record.
- A conversation started with **Ask About This Scene** has the focus set to the scene's card. If the scene had no card yet, Story Canon makes one for it, so the Sounding Board can read the scene's plan.
- You can change the focus between questions. Each question uses whatever is chosen when you click **Ask**.

**The common mistake** is asking about a character in an unfocused conversation and getting a general answer. The briefing holds every fact, but focus tells the Sounding Board which ones matter right now.

## Suggestions From the Sounding Board, and How They Wait

When the Sounding Board has an idea it thinks belongs in your story, it does not just say it. It files a **suggestion**. A suggestion from the Sounding Board is one of three things:

- **A proposed fact** for one field of a record, such as a motive for Cyrus.
- **A proposed question**, one it thinks you should answer.
- **A proposed connection** between two records (a link such as "plants" or "reveals" that the continuity checks read).

After an answer that left suggestions, a note appears under the **Ask** button: "One suggestion is waiting for you. Nothing was decided." Beside it is a link, **Look at It in Suggestions Waiting**.

**Nothing is decided.** A suggestion changes nothing in your story until you accept it. A proposed fact also shows on the record it is about, as a slip tucked in, under **Suggestions Waiting for You** above the page tabs. A proposed question or connection waits only in **Suggestions Waiting**.

### Answering a Suggestion in Suggestions Waiting

**Where:** **Story Brain**, the entry called **Suggestions Waiting**, near the top of the list on the left (under **Questions and Ideas** and **Choices Ahead**). The number beside it counts what is waiting.

The screen has three numbered pages, each with its count in the page tab. What the Sounding Board found on your pages sits on the page **From Your Pages**. Suggestions it made in a conversation sit on the page **From the Sounding Board**. Ideas that came in from a chat or document you brought in sit on the page **From Your Planning Documents**. ([Suggestions Waiting: Ideas You Have Not Taken Yet](#suggestions-waiting-ideas-you-have-not-taken-yet) covers this list in full.)

When it reads your pages, what it finds waits on its own page, **From Your Pages** (see [Suggestions Waiting: From Your Pages](#suggestions-waiting-from-your-pages)).

Each suggestion from the Sounding Board has these buttons:

| Button | Shown for | What it does |
| --- | --- | --- |
| **Accept as Decided** | A proposed fact | Writes the fact on the record as settled |
| **Accept as Developing** | A proposed fact | Writes the fact on the record in pencil, still yours to change |
| **Accept** | A proposed question or connection | Makes the question one of yours, in **Questions I Have**, or draws the connection |
| **Not Yet** | Every suggestion | Keeps it waiting, marked "(you said not yet)". The button then goes away, since it is already waiting |
| **No** | Every suggestion | Turns it down. It leaves **Suggestions Waiting** and the record, and nothing in your story changes. Story Canon notes that you said no, but does not show it again |

Ideas under **From Your Planning Documents** have three buttons instead: **Accept as Decided**, **Accept as Developing**, and **No, Set It Aside**. **No, Set It Aside** keeps the words on their record as **Set Aside**, faded with a line through them, so you can still see what you turned down.

Accepting a fact on a record's own page turns to the page where it landed. Anything you accept stays marked as suggested by the Sounding Board and accepted by you.

**The common mistake** is accepting as **Decided** because the idea sounds good today. If you are not sure, accept it as **Developing**. Pencil is free.

**Example.** The Sounding Board suggests the question "What does Marisol lose if the boat's owner is found alive?" In **Suggestions Waiting** it reads "New question:" and the question, with **Accept**, **Not Yet** and **No**. You click **Accept**. It becomes one of your questions in **Questions I Have**.

## The Sounding Board While the Door Is Closed

**Door Closed** keeps everything in Story Canon from judging your first draft until a day you choose; it is taught in [Goals: Door Closed](#goals-door-closed).

While the door is closed, any question you ask about a scene (from a conversation started with **Ask About This Scene**) is treated as **Quiet**, whatever your drafting level says, and the Sounding Board is told you are getting the story down, not getting it right. It will not point out problems in the draft unless you ask for them by name, for example "What is weak about this scene?" Questions you ask outside a scene still use your planning level.

## Turning the Sounding Board Off, or Never Using AI at All

**To turn it off for one novel:** open **Settings**, page **4 The Sounding Board**, and untick **Use the Sounding Board with** and your novel's title. It takes effect right away. Your conversations stay, word for word, and nothing more is sent. Tick it again any time.

**To turn it off for every novel:** click **Remove Key** in the same section. The key belongs to you, not to one book, so removing it stops the Sounding Board in every novel until you add a key again.

**To stop sharing your pages but keep the Sounding Board:** untick **Also Share the Prose of a Scene When I Ask About That Scene**. It goes back to seeing plans and records only.

**To never use AI at all:** do nothing. Never add a key and never tick the box. Story Canon works fully without it: the Story Brain, Narrative Zoom and every continuity check, the Writing Room, Search, Story Trail, bringing in chats and documents, keeping lines, and Harvest. None of them needs the internet, and nothing about your book leaves your computer.

**What stays when you turn it off.** Everything the Sounding Board ever said stays in its conversations. Suggestions it left are still waiting in **Suggestions Waiting** for you to accept or turn down. Anything you already accepted stays in your story, marked on its record as suggested by the Sounding Board and accepted by you.

**The common mistake** is thinking you have to turn the Sounding Board on to use **Conversations**. You do not. The whole first half of this chapter works without it.
