import type { WriteOp } from './types';

/**
 * 스토어 → 저장소 쓰기 통로. 스토어는 이 모듈만 알고 저장 구현(persistence.ts)은 모른다(순환 의존 방지).
 * 저장소가 준비되기 전이나 메모리 전용 모드에서는 아무 것도 하지 않는다 — 빈 상태가 기존 데이터를 덮어쓰는 일을 막는다.
 */
type Sink = (ops: WriteOp[]) => void;

let sink: Sink | null = null;
let suppressed = 0;

export const setSink = (s: Sink | null) => {
  sink = s;
};

/** 변경을 저장소에 기록한다(비동기, 순서 보장). */
export function persist(...ops: WriteOp[]): void {
  if (sink && suppressed === 0 && ops.length > 0) sink(ops);
}

/** 저장소에서 읽었거나 이미 따로 저장한 변경을 메모리에 반영할 때, 다시 저장하지 않도록 한다. */
export function withoutPersist<T>(fn: () => T): T {
  suppressed++;
  try {
    return fn();
  } finally {
    suppressed--;
  }
}

export const isPersistSuppressed = () => suppressed > 0;
