import { describe, it } from 'vitest';
import { CALL_NAMES, createOfflineEngine, MEMORY_TEMPLATES, mockEngine, PATTERN_CONTENT } from '@/engines/dialogue';
import type { ChatMessage } from '@/types';
import { seeded } from './helpers/chat';
import { runScenario, type Scenario } from './helpers/memoryRun';

// 평가 실행기: 일반 테스트에서는 건너뛰고 PHASE4_EVAL=1 일 때만 결과 파일을 만든다(research/prototype-logs/data).
declare const process: { env: Record<string, string | undefined> };
declare const require: (id: string) => { writeFileSync(path: string, data: string): void; readFileSync(path: string, enc: string): string };
const RUN = process.env.PHASE4_EVAL === '1';
const OUT = 'research/prototype-logs/data/';

/** Phase 1-7 입력 120개를 수정 전(legacy)·후 엔진에 같은 시드로 넣는다. 정답은 만들지 않는다 — 판정은 따로 한다. */
describe.skipIf(!RUN)('Phase 4 수정 전후 비교(동일 입력)', () => {
  it('eval2 120개', async () => {
    const fs = require('node:fs');
    const inputs = JSON.parse(fs.readFileSync(`${OUT}2026-12-14-phase17-eval2-inputs.json`, 'utf8')) as { id: string; area: string; setup: string[]; input: string; expect: string; group: boolean }[];
    const run = (legacy: boolean) => {
      const engine = createOfflineEngine({ content: PATTERN_CONTENT, fallback: mockEngine, rng: seeded(7), callNames: CALL_NAMES, templates: MEMORY_TEMPLATES, legacy });
      return inputs.map((r) => {
        const history: ChatMessage[] = [];
        let n = 0;
        const ask = (text: string) => {
          history.push({ id: `u${n++}`, conversationId: 'c', role: 'user', text, createdAt: n, mock: false });
          const turns = engine.respond({
            conversation: { id: 'c', kind: r.group ? 'group' : 'direct', participantIds: r.group ? ['aemeath', 'lily'] : ['aemeath'] },
            userMessage: { text, targetId: r.group ? 'aemeath' : null },
            history,
            // 수정 후에는 기억 이벤트가 없는 상태(저장소 연동 없이 엔진 문맥·로어북만)로 비교한다 — 기억 저장 효과는 다중 턴 평가에서 본다
            context: { userName: null, now: new Date(2026, 0, 1, 9).getTime(), ...(legacy ? {} : { memory: { memories: [], events: [] } }) },
          });
          for (const t of turns) history.push({ id: `a${n++}`, conversationId: 'c', role: 'character', characterId: t.speakerId, text: t.text, patternId: t.patternId, createdAt: n, mock: t.mock });
          return turns[0]!;
        };
        for (const s of r.setup) ask(s);
        const t = ask(r.input);
        return { id: r.id, response: t.text, patternId: t.patternId ?? null };
      });
    };
    const before = run(true);
    const after = run(false);
    const rows = inputs.map((r, i) => ({ id: r.id, area: r.area, setup: r.setup, input: r.input, expect: r.expect, before: before[i]!.response, beforePattern: before[i]!.patternId, after: after[i]!.response, afterPattern: after[i]!.patternId, changed: before[i]!.response !== after[i]!.response }));
    fs.writeFileSync(`${OUT}2026-12-14-phase4-before-after.json`, JSON.stringify(rows, null, 1));
    console.log(`changed ${rows.filter((x) => x.changed).length}/${rows.length}`);
  });
});

/** 독립 작성 맹검 시나리오 40개를 실제 스토어·엔진 경로로 실행해 원본 대화록과 자동 확인 결과를 남긴다. */
describe.skipIf(!RUN)('Phase 4 맹검 시나리오 실행', () => {
  it('40개', async () => {
    const fs = require('node:fs');
    const scenarios = JSON.parse(fs.readFileSync(`${OUT}2026-12-14-phase4-blind-scenarios.json`, 'utf8')) as Scenario[];
    const out = [];
    for (const sc of scenarios) {
      const turns = await runScenario(sc, 11);
      out.push({
        id: sc.id,
        area: sc.area,
        turns: turns.map((t, i) => ({
          user: t.user,
          room: t.roomId,
          reply: t.replies.map((r) => `${r.speaker}: ${r.text}`),
          patterns: t.replies.map((r) => r.patternId ?? null),
          created: t.created.map((m) => `${m.kind}:${m.value}`),
          changed: t.changed.map((c) => `${c.before.kind}:${c.before.value}→${c.after.kind}:${c.after.value}${c.after.past ? '(past)' : ''}`),
          deleted: t.deleted.map((m) => `${m.kind}:${m.value}`),
          checks: t.checks,
          judge: sc.turns[i]?.expect?.judge ?? null,
        })),
      });
    }
    fs.writeFileSync(`${OUT}2026-12-14-phase4-blind-run${process.env.PHASE4_TAG ?? ''}.json`, JSON.stringify(out, null, 1));
  }, 120_000);
});
