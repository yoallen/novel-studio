// A scripted stand-in for the Claude API, used only by end-to-end tests (STUDIO_AI_FAKE=1).
import type { AiClient } from '../core/ai.js';

/** Reading new pages: a scripted answer built from whatever the pages and records hold, using only their own ids and words. */
function readPages(content: string) {
  const idOf = (title: string) => new RegExp(`- \\[([^\\]]+)\\] character: ${title}(?:;|\\n|$)`, 'm').exec(content)?.[1] ?? '';
  const scenes = [...content.matchAll(/=== Chapter "[^"]*" \[([^\]]+)\], scene "[^"]*" \[([^\]]+)\] ===\n([^]*?)(?=\n=== |$)/g)].map((m) => ({ chapter: m[1]!, id: m[2]!, text: m[3]! }));
  const unset = [...content.matchAll(/- Chapter "[^"]*" \[([^\]]+)\]: viewpoint not set/g)].map((m) => m[1]!);
  const s1 = scenes[0]?.id ?? '';
  const wren = idOf('Wren'), abel = idOf('Abel Marsh');
  return {
    narrators: unset.map((c) => ({ chapter_id: c, candidate_ids: [wren, abel].filter(Boolean), quote: scenes.find((x) => x.chapter === c)?.text.split(/(?<=\.)\s/)[0] ?? '' })),
    offers: [
      { group: 'another_way', scene_id: s1, quote: 'behind the counter of the bait shop', element_id: abel, field: 'occupation', value: 'Runs the bait shop' },
      { group: 'answered', scene_id: s1, quote: 'I turned forty the week the lamp went dark', element_id: wren, field: 'age', value: '40' },
      { group: 'new_place', scene_id: s1, quote: 'Up at Gull Point the fog came in low', title: 'Gull Point', description: 'Where the fog comes in low.' },
      { group: 'other_name', scene_id: s1, quote: '"Morning, Birdie," he said', element_id: wren, name: 'Birdie', who_id: abel, how: 'Every morning, since she was six' },
      { group: 'belief', scene_id: s1, quote: 'He thinks I keep the light for the tourists', element_id: abel, value: 'About Wren: she keeps the light for the tourists' },
      { group: 'thread', scene_id: s1, quote: 'the week the lamp went dark', title: 'The lamp went dark the same week Wren turned forty', description: 'Worth following, if you want it.' },
    ],
    mentioned_in_passing: ['Coleman'],
  };
}

export const fakeAi = (): AiClient => ({
  async create(req) {
    if (req.tool_choice?.name === 'suggest_songs') {
      const songs = [
        { title: 'Peace Piece', artist: 'Bill Evans', why: 'One quiet left-hand figure, and the right hand wandering above it.' },
        { title: 'Blue in Green', artist: 'Miles Davis', why: 'A slow, shadowed trumpet over piano that never quite settles.' },
        { title: 'Gymnopédie No. 1', artist: 'Erik Satie', why: 'Spare and patient, like counting drips.' },
        { title: 'Says', artist: 'Nils Frahm', why: 'A pulse that builds without ever getting loud.' },
      ];
      return { content: [{ type: 'tool_use', id: 's1', name: 'suggest_songs', input: { songs } }], stop_reason: 'tool_use' };
    }
    if (req.tool_choice?.name === 'report_pages') {
      return { content: [{ type: 'tool_use', id: 'r1', name: 'report_pages', input: readPages(String(req.messages[0]!.content)) }], stop_reason: 'tool_use' };
    }
    const last = req.messages[req.messages.length - 1]!;
    if (Array.isArray(last.content)) return { content: [{ type: 'text', text: 'I left that for you to decide.' }], stop_reason: 'end_turn' };
    const asked = String(last.content).split('---').pop()!.trim();
    const mode = /Mode: (\w+(?: \w+)?)/.exec(req.system)?.[1] ?? '';
    return {
      content: [
        { type: 'text', text: `(${mode}) You asked: ${asked}. One way it could be done: let the silence carry it.` },
        { type: 'tool_use', id: 'q1', name: 'suggest_question', input: { question: 'What does the silence cost him?' } },
      ],
      stop_reason: 'tool_use',
    };
  },
});
