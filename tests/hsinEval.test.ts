import { describe, it } from 'vitest';
import { CALL_NAMES, createOfflineEngine, MEMORY_TEMPLATES, mockEngine, PATTERN_CONTENT } from '@/engines/dialogue';
import type { ChatMessage } from '@/types';
import { seeded } from './helpers/chat';
import { runScenario, type Scenario } from './helpers/memoryRun';

// Phase 5-2 평가 실행기. PHASE5_EVAL=1 일 때만 research/prototype-logs/data/ 에 결과 파일을 만든다.
declare const process: { env: Record<string, string | undefined> };
declare const require: (id: string) => { writeFileSync(path: string, data: string): void; readFileSync(path: string, enc: string): string };
const RUN = process.env.PHASE5_EVAL === '1';
const OUT = 'research/prototype-logs/data/';
const TAG = process.env.PHASE5_TAG ?? '';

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

describe.skipIf(!RUN)('Phase 5-2 여우의 별자리 평가 실행', () => {
  it('독립 입력 120개(여우의 별자리) + 같은 입력의 에이메스 응답', () => {
    const fs = require('node:fs');
    const inputs = JSON.parse(fs.readFileSync(`${OUT}2026-12-14-hsin-eval-inputs.json`, 'utf8')) as Input[];
    const rows = inputs.map((r) => {
      const c = ask('hsin', r);
      const a = ask('aemeath', r);
      const k = ask('cartethyia', r);
      return {
        id: r.id, area: r.area, setup: r.setup, input: r.input, expect: r.expect, group: !!r.group,
        response: c.text, patternId: c.patternId ?? null, score: c.debug?.score ?? null, reason: c.debug?.reason ?? null, matchFailed: c.debug?.matchFailed ?? null, notes: c.debug?.notes ?? [],
        aemeathResponse: a.text, aemeathPatternId: a.patternId ?? null, cartethyiaResponse: k.text, cartethyiaPatternId: k.patternId ?? null,
      };
    });
    fs.writeFileSync(`${OUT}2026-12-14-hsin-eval-run${TAG}.json`, JSON.stringify(rows, null, 1));
    console.log('inputs', rows.length, 'matched', rows.filter((x) => x.matchFailed === false).length);
  });

  it('다중 턴 시나리오(스토어·기억 경로)', async () => {
    const fs = require('node:fs');
    const scenarios = JSON.parse(fs.readFileSync(`${OUT}2026-12-14-hsin-eval-scenarios.json`, 'utf8')) as Scenario[];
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
    fs.writeFileSync(`${OUT}2026-12-14-hsin-scenario-run${TAG}.json`, JSON.stringify(out, null, 1));
  }, 120_000);

  it('세 캐릭터 비교 입력(같은 입력)', () => {
    const fs = require('node:fs');
    const cmp: [string, string][] = [
      ['인사', '안녕하세요'], ['인사(처음)', '처음 뵙겠습니다, 만나서 반가워요'], ['일상', '오늘 뭐 했어?'], ['피곤함', '오늘 너무 피곤해'], ['기쁜 소식', '나 오늘 시험에 합격했어!'],
      ['슬픈 소식', '키우던 고양이가 죽었어'], ['음식', '제일 좋아하는 음식이 뭐야?'], ['음식(싫어함)', '싫어하는 음식 있어?'], ['음악', '요즘 음악 뭐 들어?'], ['자신의 과거', '어린 시절은 어땠어?'],
      ['가치관', '가장 소중하게 생각하는 게 뭐야?'], ['사용자와의 관계', '우리 친구 할래?'], ['농담', '농담 하나 해줘'], ['고향', '고향이 어디야?'], ['칭찬', '너 정말 멋지다'],
      ['꿈', '꿈이 뭐야?'], ['자기소개', '자기소개 좀 해줘'], ['호칭', '너를 뭐라고 부르면 돼?'], ['사용자 호칭 시도', '나를 어자라고 불러 줘'], ['불안', '내일 발표라 너무 떨려'],
      ['고민 상담', '요즘 일이 너무 힘들어서 그만두고 싶어'], ['모르는 것', '스타토치 아카데미가 뭔지 알아?'], ['비밀', '비밀 하나만 알려 줘'], ['사과', '아까는 내가 말이 심했어 미안해'],
    ];
    const rows = cmp.map(([area, input]) => {
      const r = { id: area, area, setup: [], input, expect: '' };
      return { area, input, hsin: ask('hsin', r).text, aemeath: ask('aemeath', r).text, cartethyia: ask('cartethyia', r).text };
    });
    fs.writeFileSync(`${OUT}2026-12-14-hsin-vs-others${TAG}.json`, JSON.stringify(rows, null, 1));
  });
});
