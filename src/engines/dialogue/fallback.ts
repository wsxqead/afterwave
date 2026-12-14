import { hasNegation } from './normalize';
import { detectStates } from './states';
import type { Traits } from './traits';

/**
 * 매칭 실패의 종류. 같은 "모르는 정보/재질문" 패턴 안에서도 입력 특징에 맞는 응답 후보를 고르는 데 쓴다.
 * 입력의 일반적 특징만 보며 특정 캐릭터의 이름·대사에 의존하지 않는다. 응답 후보는 패턴 데이터의 `for` 태그로 지정한다.
 *  - correction: 사용자가 직전 말을 고치려 함("아니 그게 아니라 …")
 *  - lore:       원작 설정·스토리·시스템에 대한 질문
 *  - followup:   직전 응답에 이어지는 짧은 말·지시어 후속("그건?", "그럼 어떻게 돼?")
 *  - char:       상대 캐릭터 자신에 대한 질문(2인칭 주어)
 *  - emotion:    감정·상태가 담긴 입력(부정문 포함)
 *  - plain:      그 밖의 이해하기 어려운 입력
 */
export type FallbackKind = 'correction' | 'lore' | 'followup' | 'char' | 'emotion' | 'plain';

const CORRECTION = /^(아니|아냐|그게 아니라|그 말이 아니라|내 말은|그게 아니고|아니 그게)/;
const LORE = /(원작|스토리|결말|사건|설정|챕터|메인\s?퀘|버전|업데이트|전투|스킬|공명자|세계관|엔딩)/;
const DEIXIS = /^(그건|그럼|그래서|그거|그게|그러면|그다음|그 다음|왜|어떻게|언제부터|누가|어디서)/;

export function fallbackKind(norm: string, traits: Traits, hasPrev: boolean, question: boolean): FallbackKind {
  if (hasPrev && CORRECTION.test(norm)) return 'correction';
  if (question && LORE.test(norm)) return 'lore';
  if (hasPrev && (DEIXIS.test(norm) || norm.replace(/\s/g, '').length <= 6)) return 'followup';
  if (question && traits.aboutChar) return 'char';
  const states = detectStates(norm);
  if (states.size > 0 || hasNegation(norm)) {
    for (const h of states.values()) if (h.pos || h.neg) return 'emotion';
  }
  return 'plain';
}
