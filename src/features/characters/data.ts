import type { Character, Element, ReleaseCycle, VerificationStatus } from '@/types';

// 이름·속성은 공개 목록/검색 요약 기반이며 공식 자료로 재검증이 필요하다 (docs/06-sources-and-assets.md).
// 성격·말투·설정은 Phase 1 연구 전이므로 의도적으로 비워 둔다 (summary: null).
const c = (
  id: string,
  nameKo: string,
  nameEn: string,
  element: Element,
  releaseCycle: ReleaseCycle,
  verification: VerificationStatus = 'search-summary',
): Character => ({
  id,
  nameKo,
  nameEn,
  element,
  releaseCycle,
  availability: releaseCycle === 1 ? 'active' : 'planned',
  researchStatus: 'pending',
  verification,
  summary: null,
  image: { status: 'placeholder', uri: null, source: null },
});

export const ALL_CHARACTERS: readonly Character[] = [
  // Cycle 1 (활성)
  c('aemeath', '에이메스', 'Aemeath', 'fusion', 1),
  c('cartethyia', '카르티시아', 'Cartethyia', 'aero', 1),
  // 플레이어블은 영문 'Hsin'(心). 'Hsin the Moon Fox'는 원형 센티넬(위키: 어머니)이라 구분한다. 한국어판 표기는 '여우의 별자리'.
  c('hsin', '여우의 별자리', 'Hsin', 'electro', 1),
  // 릴리: 한국 공식 3.8 공지(검색 요약)·위키가 릴리/Lily/莉莉/リリー 대응을 제시. 공식 원문 열람은 못 해 search-summary 유지.
  c('lily', '릴리', 'Lily', 'spectro', 1),
  c('shorekeeper', '파수인', 'Shorekeeper', 'spectro', 1),
  // Cycle 2 (예정 — 데이터만 보존)
  c('iuno', '유노', 'Iuno', 'aero', 2),
  c('augusta', '아우구스타', 'Augusta', 'electro', 2),
  c('denia', '데니아', 'Denia', 'fusion', 2),
  c('chisa', '치사', 'Chisa', 'havoc', 2),
  c('qingxiao', '청초', 'Qingxiao', 'aero', 2),
];
