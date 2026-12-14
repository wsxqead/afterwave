import { describe, expect, it } from 'vitest';
import { chat, chatAfter } from './helpers/chat';
import { BEFORE_AFTER, CONTEXT_CASES, KNOWN_LIMITS, SCENARIOS } from './helpers/scenarios';

// 이 프로젝트는 @types/node를 쓰지 않으므로(패키지 추가 금지) 로그 저장에 필요한 최소 선언만 둔다.
declare const require: (id: string) => { writeFileSync(path: string, data: string): void };
declare const process: { env: Record<string, string | undefined> };

const short = (id: string | null | undefined) => (id ?? '-').replace('aemeath.', '');

interface Row {
  scenario: string;
  u: string;
  a: string;
  id: string;
  score: number;
  reason: string;
  ctx: boolean;
  focus: string | null;
  emotion: string;
  resp: string;
  ok: boolean;
  memo?: string;
}
const rows: Row[] = [];

describe('에이메스 연속 대화 시나리오 (오프라인 엔진, 패턴 250개)', () => {
  for (const sc of SCENARIOS) {
    it(sc.title, () => {
      const c = chat();
      const problems: string[] = [];
      for (const t of sc.turns) {
        const [turn] = c.ask(t.u);
        const d = turn!.debug!;
        const id = short(d.patternId);
        let ok = true;
        if (t.expect && !t.expect.includes(id)) ok = false;
        if (t.not?.includes(id)) ok = false;
        if (t.fail !== undefined && d.matchFailed !== t.fail) ok = false;
        if (t.ctx && !d.usedContext) ok = false;
        if (t.focus && !d.focus) ok = false;
        rows.push({ scenario: sc.id, u: t.u, a: turn!.text, id, score: d.score, reason: d.reason, ctx: d.usedContext, focus: d.focus, emotion: d.emotion, resp: d.responseId ?? '-', ok, memo: t.memo });
        if (!ok) problems.push(`「${t.u}」 → ${id} (${d.score}, ${d.reason}) 기대 ${t.expect?.join('|') ?? ''}`);
      }
      expect(problems).toEqual([]);
    });
  }

  it.each(CONTEXT_CASES)('직전 질문 "$prev" 뒤 "$u" → $expect', ({ prev, prevId, u, expect: want }) => {
    const d = chatAfter(prev, prevId).ask(u)[0]!.debug!;
    expect(short(d.patternId)).toBe(want);
    expect(d.usedContext).toBe(true);
  });

  it('직전 응답이 질문이 아니면 짧은 단답을 무엇에 대한 대답인지 단정하지 않는다', () => {
    const d = chatAfter('푹 자요. 내일 또 이야기해요.', 'aemeath.daily-time.002').ask('응')[0]!.debug!;
    expect(d.matchFailed).toBe(true);
  });
  it('폴백으로 되물은 직후의 "응"도 문맥 대답으로 취급하지 않는다', () => {
    const d = chatAfter('앗, 제가 놓쳤나 봐요. 한 번만 더 말해 줘요~', 'aemeath.fallback.001').ask('응')[0]!.debug!;
    expect(d.usedContext).toBe(false);
  });
  it('위로 직후라는 이유만으로 이어 듣는 응답을 고르지 않는다 (직전 규칙 폐기)', () => {
    const c = chat();
    c.ask('너무 피곤해');
    const d = c.ask('오늘 점심은 김치찌개였어')[0]!.debug!;
    expect(short(d.patternId)).not.toBe('followup.001');
    expect(short(d.patternId)).not.toBe('followup.006');
  });
  it('"피곤해요" 같은 현재 상태는 위로, 어제·아까 같은 지난 일은 회상 패턴', () => {
    expect(short(chat().ask('너무 피곤해')[0]!.debug!.patternId)).toBe('comfort.001');
    expect(short(chat().ask('어제 너무 힘들었어')[0]!.debug!.patternId)).toBe('comfort.010');
  });
  it('질문 형태는 서술형 후속 패턴으로 새지 않는다', () => {
    const d = chatAfter('오늘은 어땠어요?', 'aemeath.daily.002').ask('비 오는데 우산 챙겼어?')[0]!.debug!;
    expect(short(d.patternId)).not.toMatch(/^followup\.00[6-9]$/);
  });

  it('알려진 한계 목록은 현재 엔진에서 실제로 그렇게 동작한다 (한계가 사라지면 목록을 갱신)', () => {
    for (const k of KNOWN_LIMITS) {
      const c = chat();
      for (const s of k.setup ?? []) c.ask(s);
      const d = c.ask(k.u)[0]!.debug!;
      if (k.kind === 'miss') expect(d.matchFailed, k.u).toBe(true);
      else expect(d.matchFailed, k.u).toBe(false);
    }
  });

  it('(기록) 시험 결과를 Markdown으로 저장한다', () => {
    if (!process.env.WRITE_SCENARIO_LOG) return;
    const lines: string[] = [];
    lines.push('# 에이메스 연속 대화 시험 기록 — Phase 1-5 (오프라인 엔진, 초안 250개)');
    lines.push('');
    lines.push('> `WRITE_SCENARIO_LOG=1 npx vitest run tests/aemeathScenarios.test.ts` 로 자동 생성됩니다(직접 수정 금지). 시나리오 정의: `tests/helpers/scenarios.ts`.');
    lines.push('> 난수는 고정 시드이며 사용자 이름은 설정하지 않은 상태입니다. 패턴 250개는 모두 **draft**(검수 전)입니다. 웹/엔진 단위 시험이며 Android 실기기 검증이 아닙니다.');
    lines.push('');
    for (const sc of SCENARIOS) {
      lines.push(`## ${sc.title}`);
      lines.push('');
      lines.push('| 사용자 입력 | 에이메스 응답 | 패턴 | 점수 | 문맥 | 기준 절 | 판정 |');
      lines.push('| --- | --- | --- | ---: | --- | --- | --- |');
      for (const r of rows.filter((x) => x.scenario === sc.id)) {
        const miss = r.reason !== 'match';
        lines.push(`| ${r.u} | ${r.a.replace(/\|/g, '\\|')} | ${r.id}${miss ? ' (MISS)' : ''} | ${r.score.toFixed(2)} | ${r.ctx ? '사용' : '-'} | ${r.focus ?? '-'} | ${r.ok ? '통과' : '**불일치**'}${r.memo ? ` — ${r.memo}` : ''} |`);
      }
      lines.push('');
    }
    const fsm = require('node:fs');
    fsm.writeFileSync('research/prototype-logs/2026-12-14-aemeath-250-engine-scenarios.md', lines.join('\n') + '\n');

    // ---- 오매칭·실패 사례 ----
    const run = (u: string, setup: string[] = []) => {
      const c = chat();
      for (const x of setup) c.ask(x);
      const t = c.ask(u)[0]!;
      return { t, d: t.debug! };
    };
    const iss: string[] = [];
    iss.push('# 에이메스 오매칭·매칭 실패 사례 — Phase 1-5 (자동 생성)', '');
    iss.push('> `WRITE_SCENARIO_LOG=1 npx vitest run tests/aemeathScenarios.test.ts` 로 자동 생성됩니다(직접 수정 금지). 정의: `tests/helpers/scenarios.ts`의 BEFORE_AFTER · KNOWN_LIMITS. 패턴 250개는 모두 draft입니다.', '');
    iss.push('## 1. Phase 1-3에서 관측된 문제와 현재 결과', '');
    iss.push('| 입력 | Phase 1-3 결과(과거 기록) | 현재 결과 | 현재 응답 |', '| --- | --- | --- | --- |');
    for (const b of BEFORE_AFTER) {
      const { t, d } = run(b.u, b.setup);
      iss.push(`| ${b.setup ? `(먼저 "${b.setup.join('", "')}") ` : ''}${b.u} | ${b.before} | ${short(d.patternId)} (${d.score.toFixed(2)}${d.matchFailed ? ', MISS' : ''}) | ${t.text.replace(/\|/g, '\\|')} |`);
    }
    iss.push('', '## 2. 현재도 남아 있는 매칭 실패·어긋남', '');
    iss.push('| 구분 | 입력 | 현재 결과 | 현재 응답 | 설명 |', '| --- | --- | --- | --- | --- |');
    const kindLabel = { miss: '매칭 실패', mismatch: '잘못된 의도 매칭', generic: '범용 응답으로 처리' } as const;
    for (const k of KNOWN_LIMITS) {
      const { t, d } = run(k.u, k.setup);
      iss.push(`| ${kindLabel[k.kind]} | ${k.u} | ${short(d.patternId)} (${d.score.toFixed(2)}) | ${t.text.replace(/\|/g, '\\|')} | ${k.note} |`);
    }
    iss.push('');
    fsm.writeFileSync('research/prototype-logs/2026-12-14-aemeath-250-issues.md', iss.join('\n') + '\n');
  });
});
