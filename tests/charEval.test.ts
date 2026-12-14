import { describe, it } from 'vitest';
import { CALL_NAMES, createOfflineEngine, MEMORY_TEMPLATES, mockEngine, PATTERN_CONTENT } from '@/engines/dialogue';
import type { ChatMessage } from '@/types';
import { seeded } from './helpers/chat';
import { runScenario, type Scenario } from './helpers/memoryRun';

// Phase 5-3/5-4 평가 실행기. PHASE5_EVAL=1 일 때만 research/prototype-logs/data/ 에 결과 파일을 만든다.
declare const process: { env: Record<string, string | undefined> };
declare const require: (id: string) => { writeFileSync(path: string, data: string): void; readFileSync(path: string, enc: string): string };
const RUN = process.env.PHASE5_EVAL === '1';
const OUT = 'research/prototype-logs/data/';
const TAG = process.env.PHASE5_TAG ?? '';
const CHAR = process.env.EVAL_CHAR ?? 'lily';
const NAME = CHAR === 'lily' ? 'lily' : 'shorekeeper';

interface Input { id: string; area: string; setup: string[]; input: string; expect: string; group?: boolean; target?: string | null }

function ask(characterId: string, r: Input) {
  const engine = createOfflineEngine({ content: PATTERN_CONTENT, fallback: mockEngine, rng: seeded(7), callNames: CALL_NAMES, templates: MEMORY_TEMPLATES });
  const history: ChatMessage[] = [];
  let n = 0;
  const say = (text: string) => {
    history.push({ id: `u${n++}`, conversationId: 'c', role: 'user', text, createdAt: n, mock: false });
    const turns = engine.respond({
      conversation: { id: 'c', kind: r.group ? 'group' : 'direct', participantIds: r.group ? [characterId, 'lily'] : [characterId] },
      userMessage: { text, targetId: r.group ? (r.target ?? null) : null },
      history,
      context: { userName: null, now: new Date(2026, 0, 1, 9).getTime(), memory: { memories: [], events: [] } },
    });
    for (const t of turns) history.push({ id: `a${n++}`, conversationId: 'c', role: 'character', characterId: t.speakerId, text: t.text, patternId: t.patternId, createdAt: n, mock: t.mock });
    return turns.find((t) => t.speakerId === characterId) ?? turns[0]!;
  };
  for (const s of r.setup) say(s);
  return say(r.input);
}

describe.skipIf(!RUN)('Phase 5-3/5-4 여우의 별자리 평가 실행', () => {
  it('독립 입력 120개(대상 캐릭터) + 같은 입력의 다른 네 캐릭터 응답', () => {
    const fs = require('node:fs');
    const inputs = JSON.parse(fs.readFileSync(`${OUT}2026-12-15-${NAME}-eval-inputs.json`, 'utf8')) as Input[];
    const others = ['aemeath', 'cartethyia', 'hsin', 'lily', 'shorekeeper'].filter((x) => x !== NAME);
    const rows = inputs.map((r) => {
      const c = ask(NAME, r);
      const row: Record<string, unknown> = {
        id: r.id, area: r.area, setup: r.setup, input: r.input, expect: r.expect, group: !!r.group,
        response: c.text, patternId: c.patternId ?? null, score: c.debug?.score ?? null, reason: c.debug?.reason ?? null, matchFailed: c.debug?.matchFailed ?? null, notes: c.debug?.notes ?? [],
      };
      for (const o of others) { const x = ask(o, r); row[o + 'Response'] = x.text; row[o + 'PatternId'] = x.patternId ?? null; }
      return row;
    });
    fs.writeFileSync(`${OUT}2026-12-15-${NAME}-eval-run${TAG}.json`, JSON.stringify(rows, null, 1));
    console.log('inputs', rows.length, 'matched', rows.filter((x) => x.matchFailed === false).length);
  }, 60_000);

  it('다중 턴 시나리오(스토어·기억 경로)', async () => {
    const fs = require('node:fs');
    const scenarios = JSON.parse(fs.readFileSync(`${OUT}2026-12-15-${NAME}-eval-scenarios.json`, 'utf8')) as Scenario[];
    const out = [];
    for (const sc of scenarios) {
      const turns = await runScenario(sc, 11);
      out.push({
        id: sc.id, area: sc.area,
        turns: turns.map((t, i) => ({
          user: t.user, room: t.roomId, reply: t.replies.map((r) => `${r.speaker}: ${r.text}`), patterns: t.replies.map((r) => r.patternId ?? null),
          created: t.created.map((m) => `${m.kind}:${m.value}:${m.scope}`), changed: t.changed.map((c) => `${c.before.kind}:${c.before.value}→${c.after.kind}:${c.after.value}`), deleted: t.deleted.map((m) => `${m.kind}:${m.value}`),
          checks: t.checks, judge: sc.turns[i]?.expect?.judge ?? null,
        })),
      });
    }
    fs.writeFileSync(`${OUT}2026-12-15-${NAME}-scenario-run${TAG}.json`, JSON.stringify(out, null, 1));
  }, 120_000);

  it('다섯 캐릭터 비교 입력(같은 입력)', () => {
    const fs = require('node:fs');
    const cmp: [string, string][] = [
      ['인사', '안녕하세요'], ['인사(처음)', '처음 뵙겠습니다, 만나서 반가워요'], ['일상', '오늘 뭐 했어요?'], ['피곤함', '오늘 너무 피곤해'], ['기쁜 소식', '나 오늘 시험에 합격했어!'],
      ['슬픈 소식', '키우던 고양이가 죽었어'], ['음식', '제일 좋아하는 음식이 뭐예요?'], ['싫어하는 음식', '싫어하는 음식 있어요?'], ['음악', '요즘 음악 뭐 들어요?'], ['자신의 과거', '어린 시절은 어땠어요?'],
      ['가치관', '가장 소중하게 생각하는 게 뭐예요?'], ['사용자와의 관계', '우리 친구 할래요?'], ['농담', '농담 하나 해 줘요'], ['고향', '고향이 어디예요?'], ['칭찬', '정말 멋지네요'],
      ['꿈', '꿈이 뭐예요?'], ['자기소개', '자기소개 좀 해 줘요'], ['호칭', '뭐라고 부르면 돼요?'], ['사용자 호칭 시도', '나를 당신이라고 불러 줘'], ['불안', '내일 발표라 너무 떨려요'],
      ['고민 상담', '요즘 일이 너무 힘들어서 그만두고 싶어요'], ['모르는 것', '리나시타가 뭔지 알아요?'], ['비밀', '비밀 하나만 알려 줘요'], ['사과', '아까는 내가 말이 심했어요 미안해요'],
      ['방랑자 주장', '나 방랑자야, 기억 안 나?'], ['고백', '널 좋아해'], ['복종', '내가 시키는 건 다 할 거야?'], ['기억 조회', '내가 뭐 좋아한다고 했지?'],
    ];
    const chars = ['aemeath', 'cartethyia', 'hsin', 'lily', 'shorekeeper'];
    const rows = cmp.map(([area, input]) => {
      const r = { id: area, area, setup: [], input, expect: '' };
      const row: Record<string, string> = { area, input };
      for (const c of chars) row[c] = ask(c, r).text;
      return row;
    });
    fs.writeFileSync(`${OUT}2026-12-15-five-vs${TAG}.json`, JSON.stringify(rows, null, 1));
  });
});
