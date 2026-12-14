import { describe, it } from 'vitest';
import { chat } from './helpers/chat';

/**
 * Phase 1-6 최종 평가 실행기. 평소에는 건너뛴다.
 *   FINAL_EVAL=<입력 json> FINAL_EVAL_OUT=<결과 json> npx vitest run tests/finalEval.test.ts
 * 입력 세트는 패턴 작성자와 분리된 작성자가 패턴·테스트를 보지 않고 만든 것이며, **한 번 실행한 결과를 수정에 쓰지 않고** 그대로 기록한다.
 */
declare const process: { env: Record<string, string | undefined> };
declare const require: (id: string) => { readFileSync(p: string, e: string): string; writeFileSync(p: string, d: string): void };
const inFile = process.env.FINAL_EVAL;

interface EvalCase { id: string; area: string; setup?: string[]; input: string; expect: string; group?: boolean }

describe.skipIf(!inFile)('최종 평가 입력 실행', () => {
  it('실행·기록', () => {
    const fs = require('node:fs');
    const cases = JSON.parse(fs.readFileSync(inFile!, 'utf8')) as EvalCase[];
    const out = cases.map((k, i) => {
      const c = k.group ? chat('group', { participants: ['aemeath', 'lily'], targetId: null, seed: 11 + i }) : chat('direct', { seed: 11 + i });
      for (const s of k.setup ?? []) c.ask(s);
      const turns = c.ask(k.input);
      const t = turns.find((x) => x.speakerId === 'aemeath')!;
      return { ...k, response: t.text, emotion: t.emotion, patternId: t.patternId ?? null, score: t.debug?.score ?? null, matchFailed: t.debug?.matchFailed ?? null, reason: t.debug?.reason ?? null, focus: t.debug?.focus ?? null, candidates: t.debug?.candidates ?? [], notes: t.debug?.notes ?? [] };
    });
    fs.writeFileSync(process.env.FINAL_EVAL_OUT!, JSON.stringify(out, null, 1));
  });
});
