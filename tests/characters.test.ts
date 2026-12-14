import { describe, expect, it } from 'vitest';
import {
  ACTIVE_CHARACTERS,
  ALL_CHARACTERS,
  displayNameEn,
  getActiveCharacter,
  getCharacter,
  isActiveCharacter,
} from '@/features/characters';
import { groupMaxParticipants, isValidGroupSize } from '@/features/chat/policy';

const CYCLE1 = ['aemeath', 'cartethyia', 'hsin', 'lily', 'shorekeeper'];
const CYCLE2 = ['iuno', 'augusta', 'denia', 'chisa', 'qingxiao'];

describe('characters', () => {
  it('전체 10명, id 고유', () => {
    expect(ALL_CHARACTERS).toHaveLength(10);
    expect(new Set(ALL_CHARACTERS.map((c) => c.id)).size).toBe(10);
  });
  it('Cycle 1 5명만 활성화', () => {
    expect(ACTIVE_CHARACTERS.map((c) => c.id)).toEqual(CYCLE1);
    for (const id of CYCLE1) expect(isActiveCharacter(id)).toBe(true);
  });
  it('Cycle 2 데이터는 유지되지만 비활성', () => {
    for (const id of CYCLE2) {
      expect(getCharacter(id)?.availability).toBe('planned');
      expect(getCharacter(id)?.releaseCycle).toBe(2);
      expect(getActiveCharacter(id)).toBeUndefined();
    }
  });
  it('연구 전 캐릭터는 임의 설정을 갖지 않는다', () => {
    for (const c of ALL_CHARACTERS) {
      expect(c.researchStatus).toBe('pending');
      expect(c.summary).toBeNull();
    }
  });
  it('릴리 영문명은 미확정으로 표시된다', () => {
    expect(getCharacter('lily')?.verification).toBe('unconfirmed');
    expect(displayNameEn(getCharacter('lily')!)).toContain('미확정');
  });
});

describe('group policy', () => {
  it('Cycle 1: 최소 2, 최대 5 (활성 캐릭터 수 기준)', () => {
    expect(groupMaxParticipants()).toBe(5);
    expect([1, 2, 5, 6].map(isValidGroupSize)).toEqual([false, true, true, false]);
  });
  it('활성 캐릭터가 10명이 되면 최대 10명, 정책 상한은 10', () => {
    expect(groupMaxParticipants(10)).toBe(10);
    expect(groupMaxParticipants(12)).toBe(10);
  });
});
