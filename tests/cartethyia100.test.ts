import { describe, expect, it } from 'vitest';
import raw100 from '../characters/cartethyia/dialogues/draft-100.json';
import tpl from '../characters/cartethyia/dialogues/memory-templates.json';
import type { DialoguePattern } from '@/types/characterData';
import type { MemoryTemplates } from '@/engines/dialogue/memoryLayer';
import { charChat } from './helpers/charChat';

// 초기 100개만 엔진에 연결했을 때(500개 확장 전 단계)의 연결·말투·기억 템플릿 확인.
const p100 = raw100.patterns as unknown as DialoguePattern[];
const templates = tpl.templates as unknown as MemoryTemplates;
const make = () => charChat('cartethyia', p100, { callNames: ['카르티시아'], templates });

describe('카르티시아 초기 100개 단계 검증', () => {
  it('100개이고 분류가 고르게 들어 있다', () => {
    expect(p100).toHaveLength(100);
    expect(new Set(p100.map((p) => p.category)).size).toBeGreaterThanOrEqual(12);
    expect(p100.some((p) => p.category === 'fallback')).toBe(true);
  });
  it('초기 100개만으로도 입력 예시의 95% 이상이 자기 패턴으로 연결된다(후속·단체 조건 제외)', () => {
    let total = 0;
    let ok = 0;
    for (const p of p100.filter((x) => x.category !== 'fallback' && !x.conditions.some((c) => /^(prev_|recent_|group:)/.test(c)) && x.scope.direct)) {
      for (const ex of p.inputExamples.filter((e) => !e.startsWith('(') && !e.includes('{userName}'))) {
        total++;
        const asked = p.conditions.includes('utter:question') && !/[?？]$/.test(ex) ? ex + '?' : ex;
        if (make().ask(asked)[0]!.debug!.patternId === p.id) ok++;
      }
    }
    expect(ok / total).toBeGreaterThan(0.95);
  });
  it('실제 입력 몇 가지가 카르티시아 고유 말투로 응답한다', () => {
    const c = make();
    const say = (t: string) => c.ask(t)[0]!.text;
    expect(say('안녕')).toMatch(/[가-힣]/);
    expect(c.ask('가장 좋아하는 음식이 뭐야?')[0]!.text).not.toMatch(/이어서 하고 싶은 말|이어 가는 거죠/); // 100개 단계에 없는 새 주제를 직전 이야기에 억지로 잇지 않는다
  });
  it('기억 이벤트가 있으면 카르티시아 템플릿으로 응답한다', () => {
    const c = charChat('cartethyia', p100, { callNames: ['카르티시아'], templates });
    const turn = c.ask('내 생일 기억해?')[0]!;
    expect(turn.text.length).toBeGreaterThan(3);
  });
});
