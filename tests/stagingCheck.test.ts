import { describe, expect, it } from 'vitest';
import base from '../characters/aemeath/dialogues/draft-250.json';
import type { DialoguePattern } from '@/types/characterData';
import { CALL_NAMES, createOfflineEngine, mockEngine } from '@/engines/dialogue';
import type { ChatMessage } from '@/types';
import { lintPatterns, ratios } from './helpers/patternLint';

/**
 * 작성 중인 패턴 파일 검사기. 평소에는 건너뛴다.
 *   STAGING_FILES="a.json,b.json" npx vitest run tests/stagingCheck.test.ts
 * 각 파일은 패턴 객체 배열(또는 {patterns:[...]}). 기존 draft-250 패턴과 합쳐 형식·중복·"입력 예시 → 자기 패턴" 연결을 검사한다.
 */
declare const process: { env: Record<string, string | undefined> };
declare const require: (id: string) => { readFileSync(path: string, data: string): string };
const files = (process.env.STAGING_FILES ?? '').split(',').map((s) => s.trim()).filter(Boolean);

const load = (f: string): DialoguePattern[] => {
  const j = JSON.parse(require('node:fs').readFileSync(f, 'utf8')) as DialoguePattern[] | { patterns: DialoguePattern[] };
  return Array.isArray(j) ? j : j.patterns;
};

describe.skipIf(files.length === 0)('작성 중 패턴 검사', () => {
  const baseList0 = base.patterns as unknown as DialoguePattern[];
  const added0 = files.flatMap(load);
  // 기존 패턴과 같은 id는 수정본으로 교체한다(기존 패턴 수정 검증용)
  const replaced = new Map(added0.filter((p) => baseList0.some((b) => b.id === p.id)).map((p) => [p.id, p]));
  const baseList = baseList0.map((p) => replaced.get(p.id) ?? p);
  const added = added0.filter((p) => !replaced.has(p.id));
  const all = [...baseList, ...added];

  it('형식·중복·품질', () => {
    const errs = lintPatterns([...added, ...replaced.values()], all, { requireBasisTag: true });
    const r = ratios(added);
    console.log(`신규 ${added.length}개 / 응답 ${r.responses}개 / 질문형 ${(r.question * 100).toFixed(1)}% / 상담원식 ${(r.counselor * 100).toFixed(1)}%`, JSON.stringify(r.emotion));
    expect(errs).toEqual([]);
  });

  it('입력 예시가 모두 자기 패턴으로 연결된다', () => {
    const engineFor = () => createOfflineEngine({ content: { aemeath: all }, fallback: mockEngine, rng: () => 0.3, callNames: CALL_NAMES });
    const prevOf = (p: DialoguePattern) => {
      const j = p.conditions.join(' ');
      const idList = /(?:prev|recent)_pattern:(\S+)/.exec(j)?.[1]?.split('|')[0];
      const cat = /prev_category:([a-z|-]+)/.exec(j)?.[1]?.split('|')[0];
      const id = idList ?? (cat === 'comfort' ? 'aemeath.comfort.001' : cat === 'relationship' ? 'aemeath.relationship.003' : 'aemeath.daily.002');
      return { text: all.find((x) => x.id === id)!.responses[0]!.text, id };
    };
    const wrong: string[] = [];
    for (const p of [...added, ...replaced.values()]) {
      if (p.category === 'fallback') continue;
      const needsPrev = p.conditions.some((c) => c.startsWith('prev_') || c.startsWith('recent_') || c === 'rephrase' || c === 'repeat-prev');
      const group = p.conditions.find((c) => c.startsWith('group:'));
      const groupOnly = !p.scope.direct && p.scope.group;
      for (const ex of p.inputExamples.filter((e) => !e.startsWith('(') && !e.includes('{userName}'))) {
        const engine = engineFor();
        const history: ChatMessage[] = [];
        const kind = group || groupOnly ? 'group' : 'direct';
        if (needsPrev) {
          const prev = prevOf(p);
          history.push({ id: 'seed', conversationId: 'c', role: 'character', characterId: 'aemeath', text: prev.text, emotion: 'neutral', patternId: prev.id, createdAt: 0, mock: false });
        }
        history.push({ id: 'u1', conversationId: 'c', role: 'user', text: ex, createdAt: 1, mock: false });
        const asked = p.conditions.includes('utter:question') && !/[?？]$/.test(ex) ? ex + '?' : ex;
        history[history.length - 1]!.text = asked;
        const turn = engine.respond({
          conversation: { id: 'c', kind, participantIds: kind === 'group' ? ['aemeath', 'lily'] : ['aemeath'] },
          userMessage: { text: asked, targetId: group === 'group:targeted' ? 'aemeath' : null },
          history,
          context: { userName: null, now: new Date(2026, 0, 1, 9).getTime() },
        })[0]!;
        if (turn.patternId !== p.id) wrong.push(`${p.id} 「${ex}」 → ${turn.patternId ?? 'MISS'} (${turn.debug?.score})`);
      }
    }
    console.log(wrong.length ? `연결 실패 ${wrong.length}건\n${wrong.join('\n')}` : '모든 입력 예시 연결 성공');
    expect(wrong).toEqual([]);
  }, 120000);
});
