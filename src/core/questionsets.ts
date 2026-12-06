// Question sets, kept apart so the window can read them too.

/** Question sets: optional questionnaires for every kind of record, all in our own words. A character is
 *  interviewed in their own voice; for anything else she answers as the author. Answers stay in pencil. */
export interface QuestionSet { key: string; name: string; about: string; questions: string[] }
export const QUESTION_SETS: Record<string, QuestionSet[]> = {
  character: [
    {
      key: 'know', name: 'Getting to Know Them',
      about: 'Ten questions that get under the surface. Answer as the character, in their words, not yours.',
      questions: [
        'What is the first thing you remember?', 'Who taught you how to love, and how did they teach it?',
        'What do you want people to think when you walk into a room?', 'What do you lie about most often?',
        'What would you never forgive?', 'What are you most ashamed of?', 'What does a perfect ordinary day look like for you?',
        'What are you afraid someone will find out?', 'Who do you miss?', 'What would you do with one more day?',
      ],
    },
    {
      key: 'villain', name: 'The Villain Interview',
      about: 'A villain exercise taught by the writer Dara Resnik. Answer as the villain, who believes they are right, helping, or saving someone, and that the cost is worth it. Then say the answers out loud without looking. If the villain cannot answer as honestly as your hero, you have written an obstacle, not a person.',
      questions: [
        'What is your happiest childhood memory?', 'Who was your first friend, and where are they now?',
        'What was your biggest fear when you were small?', 'What makes you cry?', 'Who hurt you most as a child, and what happened?',
      ],
    },
    {
      key: 'pressure', name: 'Under Pressure',
      about: 'How they act when it counts. Plot is what happens; character is what they do about it.',
      questions: [
        'What do you do first when you are frightened?', 'Who do you call when everything goes wrong, and who do you refuse to call?',
        'What would make you break a promise?', 'When have you been a coward, and what did it cost?',
        'What do you do with anger: swallow it, spend it, or save it?', 'What would you lie to protect?',
        'What is the line you will not cross, and what would push you over it?',
      ],
    },
    {
      key: 'voice', name: 'In Their Own Words',
      about: 'Questions that are really about how they talk. Write the answers fast, the way they would say them.',
      questions: [
        'How do you say hello to someone you love?', 'What do you say when you are caught?', 'What word do you use too much?',
        'Tell me about your mother in three sentences.', 'What do you call the place you grew up?',
      ],
    },
  ],
  location: [
    { key: 'senses', name: 'A Place Through the Senses', about: 'What a reader would notice standing there. Specific details make a place real.',
      questions: ['What does it smell like first thing in the morning?', 'What sound would a stranger notice that the locals no longer hear?', 'What does the light do at the end of the day?', 'What is underfoot?', 'What is the one object everyone who visits remembers?'] },
    { key: 'history', name: 'What the Place Remembers', about: 'A place carries its past. These questions find the stories it holds.',
      questions: ['What happened here that people still talk about?', 'What happened here that no one talks about?', 'Who owned it before, and how did they lose it?', 'What has changed in the last ten years, and who minds?', 'Who is welcome here, and who is not?'] },
  ],
  relationship: [
    { key: 'two', name: 'Two People', about: 'What lies between them, said and unsaid.',
      questions: ['How did they meet, and what did each think first?', 'What does each want from the other that they would never ask for?', 'What do they fight about, and what is the fight really about?', 'What do they know about each other that no one else knows?', 'What would end this relationship?', 'What do they call each other when no one is listening?'] },
  ],
  storyline: [
    { key: 'pressure', name: 'The Thread\u2019s Pressure Points', about: 'What keeps this thread pulling on the reader.',
      questions: ['What question does this thread make the reader ask?', 'What is the worst thing that could happen in it, and does it?', 'Who wants it to end one way, and who the other?', 'Where does it cross the main story, and what changes when it does?', 'What does it say about the theme that the main story cannot?'] },
  ],
  storyworld: [
    { key: 'rules', name: 'The World\u2019s Rules', about: 'The unspoken rules of the world your story happens in, real or invented.',
      questions: ['What does everyone here believe that is not true?', 'What is forbidden, and who breaks the rule anyway?', 'What does it cost to be poor here, and what does money buy?', 'What would an outsider notice in the first hour?', 'What has this world forgotten that the story will make it remember?'] },
  ],
  event: [
    { key: 'event', name: 'What Happened', about: 'One event, from every side.',
      questions: ['Who saw it, and who only thinks they did?', 'What happened in the minute before?', 'Who benefits, and who pays?', 'How will people tell it ten years from now?', 'What does it change that cannot be changed back?'] },
  ],
  set_piece: [
    { key: 'big', name: 'The Big Moment', about: 'The sequence readers will retell. These questions make it earn its place.',
      questions: ['What image will readers remember?', 'What is the worst that can go wrong in it, and what goes wrong?', 'Whose choice turns it?', 'What was planted earlier that pays off here?', 'How is the world different when it ends?'] },
  ],
};
/** The character sets, by their older name. */
export const INTERVIEW_SETS = QUESTION_SETS.character!;
export const QUESTION_KINDS = Object.keys(QUESTION_SETS);

