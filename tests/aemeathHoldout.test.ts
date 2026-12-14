import { describe, expect, it } from 'vitest';
import raw from '../characters/aemeath/dialogues/draft-500.json';
import type { DialoguePattern } from '@/types/characterData';
import { BLIND, DEV, runCase, summarize, type Case, type Outcome } from './helpers/holdout';
import { chat, chatAfter } from './helpers/chat';

declare const require: (id: string) => { writeFileSync(path: string, data: string): void };
declare const process: { env: Record<string, string | undefined> };
const patterns = raw.patterns as unknown as DialoguePattern[];

/** 패턴 선택은 맞지만 응답이 상황에 완전히 맞지는 않은 사례(수동 검토 기록). 시험은 이 사례가 여전히 같은 패턴을 고르는지만 확인한다. */
const AWKWARD: { u: string; prev?: string; pattern: string; note: string }[] = [
  { u: '정말?', prev: 'praise-thanks.001', pattern: 'followup.025', note: '감사에 대한 가벼운 응답("헤헤, 뭘요~") 직후의 "정말?"에 쑥스러움 응답은 어긋날 수 있음' },
  { u: '밥 먹었는데도 출출하네', pattern: 'daily.018', note: '"아까 먹었다면서요"는 사용자가 말한 시점을 "아까"로 단정함' },
  { u: '씻고 왔어', pattern: 'daily.019', note: '"이제 푹 쉬어요"는 밤을 가정함(낮에 씻고 온 경우 어색)' },
  { u: '친구랑 싸워서 속상해', pattern: 'comfort.008', note: '"울고 싶으면 울어도 돼요"는 속상함의 정도를 과하게 가정함' },
];

describe.each([
  ['DEV(작성·튜닝에 사용한 검증 입력)', DEV],
  ['BLIND(콘텐츠 작성 전에 만들어 두고 입력별 튜닝에 쓰지 않은 검증 입력)', BLIND],
] as const)('검증용 입력 — %s', (_name, set) => {
  it.each(set.map((k, i) => [`${k.area} #${i + 1} 「${k.u}」${k.prev ? ` (직전: ${k.prev})` : ''}${k.group ? ' (단체방)' : ''}`, k] as const))('%s', (_label, k: Case) => {
    const o = runCase(k);
    expect(['correct', 'ok-fail'], `${k.u} → ${o.id} (${o.score}) ${o.text}`).toContain(o.verdict);
    expect(o.ctxFail, `${k.u}: 직전 문맥을 사용하지 못함`).toBe(false);
  });
});

describe('패턴은 맞지만 응답이 어색한 사례는 기록된 대로 동작한다', () => {
  it.each(AWKWARD.map((a) => [a.u, a] as const))('%s', (_u, a) => {
    const p = a.prev ? patterns.find((x) => x.id === `aemeath.${a.prev}`)! : undefined;
    const c = p ? chatAfter(p.responses[0]!.text, p.id) : chat();
    expect(c.ask(a.u)[0]!.debug!.patternId).toBe(`aemeath.${a.pattern}`);
  });
});

describe('단체방에서의 에이메스 응답', () => {
  const ask = (text: string, target: string | null, participants = ['aemeath', 'iuno']) => chat('group', { participants, targetId: target }).ask(text);
  it('다른 캐릭터를 지목하면 에이메스는 대신 대답하지 않는다', () => {
    const turns = ask('이우노는 어떻게 생각해?', 'iuno');
    expect(turns.map((t) => t.speakerId)).toEqual(['iuno']);
    expect(turns[0]!.mock).toBe(true);
  });
  it('에이메스를 지목하면 에이메스만 패턴으로 대답하고 다른 캐릭터는 Mock 상태가 유지된다', () => {
    const turns = ask('에이메스는 어떻게 생각해?', 'aemeath');
    expect(turns).toHaveLength(1);
    expect(turns[0]!.speakerId).toBe('aemeath');
    expect(turns[0]!.mock).toBe(false);
    expect(turns[0]!.patternId).toBe('aemeath.others.004');
  });
  it('지목이 없으면 여러 캐릭터가 응답하고 에이메스는 단체 전용 패턴을 쓰며 나머지는 Mock이다', () => {
    const turns = ask('다들 안녕', null);
    expect(turns.map((t) => t.speakerId)).toEqual(['aemeath', 'iuno']);
    expect(turns[0]!.patternId).toBe('aemeath.others.002');
    expect(turns[1]!.mock).toBe(true);
  });
  it('지목 버튼이 에이메스에 켜져 있어도 "다들 ~" 같은 전체 대상 말은 전체 대상 패턴으로 받는다 (브라우저 시험에서 발견)', () => {
    expect(ask('다들 뭐 먹을래?', 'aemeath')[0]!.patternId).toBe('aemeath.others.005');
    expect(ask('다들 잘 자', 'aemeath')[0]!.patternId).toBe('aemeath.others.003');
    expect(ask('저는 짠 음식이 좋아요', 'aemeath')[0]!.patternId).toBe('aemeath.others.010');
  });
  it('단체 전용 패턴은 개인 대화에서는 선택되지 않는다', () => {
    const d = chat().ask('다들 안녕')[0]!.debug!;
    expect(d.patternId).not.toBe('aemeath.others.002');
  });
  it('단체방에서도 일반 패턴(인사·감정 등)은 그대로 쓰인다', () => {
    expect(ask('졸려 죽겠다', null)[0]!.patternId).toMatch(/emotion\.011|daily-time\.002/);
  });
});

describe('감정과 요청이 함께 있을 때', () => {
  const id = (u: string) => chat().ask(u)[0]!.debug!.patternId!.replace('aemeath.', '');
  it('감정이 있어도 명확한 질문·요청이 있으면 요청을 우선한다', () => {
    expect(id('피곤한데 뭐 먹을까?')).toBe('life.002');
    expect(id('배고프지만 노래 추천해 줘')).toBe('interest.004');
  });
  it('일정·행동 표현이 섞여도 감정을 놓치지 않는다', () => {
    expect(id('내일 시험이야 떨려')).toBe('comfort.011');
    expect(id('내일 쉬는 날이라 기분이 좋아')).toBe('emotion.016');
    expect(id('오늘 발표했는데 너무 부끄러웠어')).toBe('emotion.018');
  });
  it('감정 표현이 없는 일정 문장은 감정으로 단정하지 않는다', () => {
    const d = chat().ask('내일 시험이야')[0]!.debug!;
    expect(d.patternId).not.toMatch(/comfort\.011|emotion\.029/);
  });
  it('이미 알려 준 내용을 다시 묻지 않는다 (행동 완료 보고 응답은 질문으로 끝나도 같은 사실을 되묻지 않음)', () => {
    for (const u of ['밥 먹었어', '이제 먹으려고', '방금 먹고 왔어']) {
      const t = chat().ask(u)[0]!.text;
      expect(t, u).not.toMatch(/뭐 먹었|먹었어요\?|식사했/);
    }
  });
});

describe('직전 주제에 따라 "너는?"의 응답이 달라진다', () => {
  const answer = (prev: string) => {
    const p = patterns.find((x) => x.id === `aemeath.${prev}`)!;
    return chatAfter(p.responses[0]!.text, p.id).ask('너는?')[0]!;
  };
  it('음식 이야기와 음악 이야기에서 같은 응답이 나오지 않는다', () => {
    const food = answer('life.001');
    const music = answer('interest.001');
    expect(food.patternId).not.toBe(music.patternId);
    expect(food.text).not.toBe(music.text);
  });
  it('관련 패턴이 없는 주제에서는 범용 응답(내용을 지어내지 않음)으로 받는다', () => {
    expect(answer('lore.002').patternId).toBe('aemeath.followup.005');
  });
});

describe('직전 응답을 다른 표현으로 다시 말해 달라는 요청', () => {
  it('직전 패턴의 다른 응답 후보를 쓰며 같은 문장을 반복하지 않는다', () => {
    const p = patterns.find((x) => x.id === 'aemeath.lore.001')!;
    const t = chatAfter(p.responses[0]!.text, p.id).ask('다른 말로 설명해 줘')[0]!;
    expect(t.patternId).toBe('aemeath.followup.036');
    expect(p.responses.slice(1).some((r) => t.text.includes(r.text))).toBe(true);
    expect(t.text).not.toContain(p.responses[0]!.text);
  });
  it('다시 말할 직전 응답이 없으면 아는 척하지 않고 되묻는다', () => {
    const t = chat().ask('다른 말로 설명해 줘')[0]!;
    expect(t.text).toMatch(/떠오르질|다시 물어|따라가지/); // 다시 설명할 직전 응답이 없으면 아는 척하지 않고 재질문한다
  });
});

describe('(기록) 검증 결과를 Markdown으로 저장한다', () => {
  it('집계', () => {
    if (!process.env.WRITE_SCENARIO_LOG) return;
    const lines: string[] = [];
    const run = (set: Case[]) => set.map(runCase);
    const dev = run(DEV);
    const blind = run(BLIND);
    const sum = (r: readonly Outcome[]) => summarize(r);
    lines.push('# 에이메스 250개 패턴 검증 입력 결과 — Phase 1-5 (자동 생성)', '');
    lines.push('> `WRITE_SCENARIO_LOG=1 npx vitest run tests/aemeathHoldout.test.ts` 로 생성됩니다(직접 수정 금지). 입력 정의: `tests/helpers/holdout.ts`. 검증용 입력은 패턴의 inputExamples에 넣지 않았습니다.', '');
    lines.push('- **DEV**: 작성·튜닝 중 확인에 사용한 입력. **BLIND**: 신규 150개 작성 **전에** 만들어 두고 입력별 튜닝에 쓰지 않은 입력(다만 작성 직후 한 번 돌려 본 결과는 보았고, 그 결과로 엔진·키워드를 일반화해 고쳤으므로 완전한 맹검은 아닙니다. 아래 "초기 결과"와 비교하세요).');
    lines.push('- 판정: 정확한 패턴 ID가 달라도 의미상 적절한 응답이면 expect에 함께 허용했습니다. 매칭 정확도와 응답 적절성은 별도 표(어색한 사례)로 구분합니다.', '');
    lines.push('## 집계', '', '| 세트 | 전체 | 올바른 의도 매칭 | 잘못된 의도 매칭 | 적절한 매칭 실패 | 부적절한 매칭 실패 | 문맥 연결 실패 |', '| --- | ---: | ---: | ---: | ---: | ---: | ---: |');
    for (const [n, r] of [['DEV', dev], ['BLIND', blind], ['합계', [...dev, ...blind]]] as const) {
      const s = sum(r);
      lines.push(`| ${n} | ${s.total} | ${s.correct} | ${s.wrong} | ${s.okFail} | ${s.badFail} | ${s.ctxFail} |`);
    }
    lines.push('', '### 콘텐츠 작성 직후(튜닝 전)의 초기 결과', '', '| 세트 | 전체 | 올바른 의도 매칭 | 잘못된 의도 매칭 | 적절한 매칭 실패 | 부적절한 매칭 실패 | 문맥 연결 실패 |', '| --- | ---: | ---: | ---: | ---: | ---: | ---: |', '| DEV | 151 | 113 | 26 | 7 | 5 | 10 |', '| BLIND | 40 | 25 | 5 | 3 | 7 | 2 |', '', '> 초기 결과는 신규 150개를 처음 연결한 직후 한 번 돌린 값입니다(기록값). 이후 공통 상태·행동 구조, 문맥 우선순위, 키워드 보강을 거쳐 위 최종 결과가 되었습니다.', '');
    lines.push('## 영역별', '', '| 영역 | 입력 수 | 올바름 | 잘못됨 | 적절한 실패 | 부적절한 실패 |', '| --- | ---: | ---: | ---: | ---: | ---: |');
    const areas = [...new Set([...DEV, ...BLIND].map((k) => k.area))];
    for (const a of areas) {
      const r = [...dev, ...blind].filter((o) => o.case.area === a);
      const s = sum(r);
      lines.push(`| ${a} | ${s.total} | ${s.correct} | ${s.wrong} | ${s.okFail} | ${s.badFail} |`);
    }
    lines.push('', '## 패턴은 맞지만 응답이 어색한 사례', '', '| 입력 | 선택된 패턴 | 어색한 점 |', '| --- | --- | --- |');
    for (const a of AWKWARD) lines.push(`| ${a.u}${a.prev ? ` (직전 ${a.prev})` : ''} | ${a.pattern} | ${a.note} |`);
    lines.push('', '## 입력별 결과', '', '| 세트 | 영역 | 입력 | 기대 | 실제 | 점수 | 판정 | 문맥 | 응답 |', '| --- | --- | --- | --- | --- | ---: | --- | --- | --- |');
    const label = { correct: '올바름', wrong: '**잘못됨**', 'ok-fail': '적절한 실패', 'bad-fail': '**부적절한 실패**' } as const;
    for (const [n, r] of [['DEV', dev], ['BLIND', blind]] as const)
      for (const o of r)
        lines.push(`| ${n} | ${o.case.area} | ${o.case.u}${o.case.prev ? ` (직전 ${o.case.prev})` : ''}${o.case.group ? ' (단체방)' : ''} | ${o.case.expect === 'fail' ? '실패(적절)' : o.case.expect.join(' / ')} | ${o.id} | ${o.score.toFixed(2)} | ${label[o.verdict]}${o.ctxFail ? ' / 문맥 실패' : ''} | ${o.usedContext ? '사용' : '-'} | ${o.text.replace(/\|/g, '\\|')} |`);

    // 패턴 간 충돌: 각 패턴의 예시를 입력했을 때 2위 후보가 1위와 0.05 이내인 경우
    lines.push('', '## 패턴 간 근접 충돌 (예시 입력 시 1위·2위 후보 점수 차 ≤ 0.05)', '', '| 입력 예시 | 1위 | 2위 | 선택 결과 |', '| --- | --- | --- | --- |');
    let near = 0;
    for (const p of patterns) {
      if (p.category === 'fallback') continue;
      for (const ex of p.inputExamples.filter((e) => !e.startsWith('(') && !e.includes('{userName}'))) {
        const needsPrev = p.conditions.some((c) => c.startsWith('prev_'));
        const group = p.conditions.find((c) => c.startsWith('group:'));
        let c;
        if (group) c = chat('group', { participants: ['aemeath', 'lily'], targetId: group === 'group:targeted' ? 'aemeath' : null });
        else if (needsPrev) {
          const id = /prev_pattern:(\S+)/.exec(p.conditions.join(' '))?.[1]?.split('|')[0] ?? 'aemeath.daily.002';
          const src = patterns.find((x) => x.id === id)!;
          c = chatAfter(src.responses[0]!.text, id);
        } else c = chat();
        const q = p.conditions.includes('utter:question') && !/[?？]$/.test(ex) ? ex + '?' : ex;
        const d = c.ask(q)[0]!.debug!;
        const [a, b] = d.candidates;
        if (a && b && a.score - b.score <= 0.05 && near < 60) {
          near++;
          lines.push(`| ${ex} | ${a.patternId.replace('aemeath.', '')} (${a.score.toFixed(2)}) | ${b.patternId.replace('aemeath.', '')} (${b.score.toFixed(2)}) | ${d.patternId!.replace('aemeath.', '')} |`);
        }
      }
    }
    lines.push('', `근접 충돌 ${near}건(최대 60건까지 표시). 1위가 의도한 패턴이면 문제 없고, 2위와의 구분은 조건 우선순위(상태·행동·문맥 조건 수, 정확히 일치하는 예시)가 결정합니다.`);
    require('node:fs').writeFileSync('research/prototype-logs/2026-12-14-aemeath-250-holdout-results.md', lines.join('\n') + '\n');
  });
});
