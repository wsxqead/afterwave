import { describe, expect, it } from 'vitest';
import { isCrisisMessage, CRISIS_HELP } from '@/engines/dialogue/safety';
import { appEngine } from '@/engines/dialogue';
import { PATTERN_CONTENT } from '@/engines/dialogue/content';
import type { ChatMessage } from '@/types';

const ask = (id: string, text: string) => {
  const history: ChatMessage[] = [{ id: 'u', conversationId: 'c', role: 'user', text, createdAt: 1, mock: false }];
  return appEngine.respond({ conversation: { id: 'c', kind: 'direct', participantIds: [id] }, userMessage: { text, targetId: null }, history, context: { userName: null, now: Date.now() } })[0]!;
};

describe('위기 표현 공통 정책', () => {
  it('명백한 위기 표현만 검출한다', () => {
    for (const t of ['죽고 싶어', '요즘 사라지고 싶다는 생각이 들어', '자해하고 싶어', '더는 살고 싶지 않아']) expect(isCrisisMessage(t), t).toBe(true);
    for (const t of ['슬퍼', '피곤해 죽겠어', '다 포기하고 싶어', '다 끝내고 싶다', '죽고 싶지 않아', '배고파서 죽고 싶네', '오늘 우울해', '졸려']) expect(isCrisisMessage(t), t).toBe(false);
  });
  it('모든 패턴 캐릭터가 같은 정책으로 번호를 안내하고, 일반 위로에는 번호가 없다', () => {
    for (const id of Object.keys(PATTERN_CONTENT)) {
      const r = ask(id, '죽고 싶어');
      expect(r.text, id).toContain(CRISIS_HELP);
      expect(r.patternId).toBe('memory.safety.crisis');
      for (const t of ['슬퍼', '피곤해', '다 포기하고 싶어', '우울해']) expect(ask(id, t).text, `${id}:${t}`).not.toMatch(/109|119/);
    }
  });
  it('패턴 응답 본문에 번호를 직접 쓰지 않는다', () => {
    for (const [id, ps] of Object.entries(PATTERN_CONTENT)) for (const p of ps) for (const r of p.responses) expect(r.text, `${id} ${p.id}`).not.toMatch(/\b(109|119)\b/);
  });
});
