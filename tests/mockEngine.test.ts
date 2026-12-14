import { describe, expect, it } from 'vitest';
import { mockEngine, pickMockResponders } from '@/engines/dialogue';

describe('mockEngine', () => {
  const direct = { id: 'd', kind: 'direct' as const, participantIds: ['aemeath'] };
  it('Mock임을 명시하고 mock 플래그를 가진다', () => {
    const [turn] = mockEngine.respond({ conversation: direct, userMessage: { text: '안녕', targetId: null }, history: [] });
    expect(turn!.text).toContain('[Mock');
    expect(turn!.mock).toBe(true);
    expect(turn!.speakerId).toBe('aemeath');
  });
  it('개인 대화는 1명만 응답', () => {
    expect(pickMockResponders(['a'], null, 'direct')).toEqual(['a']);
  });
  it('단체: 지목 시 해당 캐릭터만, 아니면 최대 3명', () => {
    const ids = ['a', 'b', 'c', 'd', 'e'];
    expect(pickMockResponders(ids, 'c', 'group')).toEqual(['c']);
    expect(pickMockResponders(ids, null, 'group')).toEqual(['a', 'b', 'c']);
    expect(pickMockResponders(ids, 'zzz', 'group')).toEqual(['a', 'b', 'c']);
  });
});
