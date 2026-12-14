import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useChat } from '@/stores/chat';

describe('chat store', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useChat.getState().clearAll();
  });
  afterEach(() => vi.useRealTimers());

  it('개인 대화: 전송 → 입력 중 → mock 응답', () => {
    const s = useChat.getState();
    const id = s.ensureDirect('aemeath')!;
    s.send(id, '안녕');
    expect(useChat.getState().messages[id]).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(useChat.getState().typing[id]).toEqual(['aemeath']);
    vi.advanceTimersByTime(5000);
    const msgs = useChat.getState().messages[id]!;
    expect(msgs).toHaveLength(2);
    expect(msgs[1]!.mock).toBe(true);
    expect(msgs[1]!.emotion).toBe('neutral');
    expect(useChat.getState().typing[id]).toEqual([]);
  });

  it('비활성(Cycle 2)·존재하지 않는 캐릭터는 개인 대화를 만들 수 없다', () => {
    const s = useChat.getState();
    expect(s.ensureDirect('chisa')).toBeNull();
    expect(s.ensureDirect('nope')).toBeNull();
    expect(Object.keys(useChat.getState().conversations)).toHaveLength(0);
  });

  it('단체방: 최소 2명 ~ 최대 5명, 비활성 캐릭터·중복 불가', () => {
    const s = useChat.getState();
    expect(s.createGroup('x', ['aemeath'])).toBeNull();
    expect(s.createGroup('x', ['aemeath', 'aemeath'])).toBeNull();
    expect(s.createGroup('x', ['aemeath', 'chisa'])).toBeNull();
    expect(s.createGroup('x', ['aemeath', 'cartethyia', 'hsin', 'lily', 'shorekeeper', 'iuno'])).toBeNull();
    expect(s.createGroup('ok2', ['aemeath', 'lily'])).not.toBeNull();
    expect(s.createGroup('ok5', ['aemeath', 'cartethyia', 'hsin', 'lily', 'shorekeeper'])).not.toBeNull();
  });

  it('중단하면 응답이 오지 않는다', () => {
    const s = useChat.getState();
    const id = s.ensureDirect('lily')!;
    s.send(id, '안녕');
    s.stop(id);
    vi.advanceTimersByTime(10000);
    expect(useChat.getState().messages[id]).toHaveLength(1);
  });

  it('재생성은 이전 응답을 교체한다', () => {
    const s = useChat.getState();
    const id = s.ensureDirect('hsin')!;
    s.send(id, '안녕');
    vi.advanceTimersByTime(5000);
    s.regenerate(id);
    expect(useChat.getState().messages[id]).toHaveLength(1);
    vi.advanceTimersByTime(5000);
    expect(useChat.getState().messages[id]).toHaveLength(2);
  });

  it('단체: 지목하면 해당 캐릭터만 응답, 아니면 최대 3명', () => {
    const s = useChat.getState();
    const id = s.createGroup('테스트', ['aemeath', 'cartethyia', 'hsin', 'lily'])!;
    s.send(id, '모두 안녕');
    vi.advanceTimersByTime(30000);
    expect(useChat.getState().messages[id]).toHaveLength(4);
    s.send(id, '너만', 'lily');
    vi.advanceTimersByTime(30000);
    const msgs = useChat.getState().messages[id]!;
    expect(msgs.at(-1)!.characterId).toBe('lily');
    expect(msgs).toHaveLength(6);
  });
});
