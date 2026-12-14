/** 에이메스 연속 대화 시나리오 (Phase 1-4). 테스트와 시험 기록 생성에 함께 쓴다. */
export interface Turn {
  /** 사용자 입력 */
  u: string;
  /** 허용되는 패턴(접두어 `aemeath.` 생략). 하나라도 일치하면 통과 */
  expect?: string[];
  /** 선택되면 안 되는 패턴 */
  not?: string[];
  /** 매칭 실패(폴백)가 정상 동작인 입력 */
  fail?: boolean;
  /** 직전 문맥이 사용되어야 함 */
  ctx?: boolean;
  /** 복합 문장에서 기준 절이 잡혀야 함 */
  focus?: boolean;
  /** 사람이 읽는 메모 (시험 기록에 포함) */
  memo?: string;
}

export interface Scenario {
  id: string;
  title: string;
  turns: Turn[];
}

export const SCENARIOS: Scenario[] = [
  {
    id: 'daily',
    title: '일상 대화: 인사 → 오늘 하루 → 회사 이야기 → 휴식 → 취침',
    turns: [
      { u: '안녕하세요', expect: ['greeting.001'] },
      { u: '오늘 하루 어땠어?', expect: ['daily.002'] },
      { u: '오늘 회사에서 일이 너무 많았어', expect: ['daily.005'], not: ['followup.001'] },
      { u: '좀 쉬고 싶어', expect: ['daily.006'] },
      { u: '졸려 이만 잘게', expect: ['daily-time.002'] },
      { u: '잘 자', expect: ['daily-time.002'] },
    ],
  },
  {
    id: 'emotion',
    title: '감정 대화: 피곤함 → 원인 설명 → 상태 변화 → 감사',
    turns: [
      { u: '피곤해', expect: ['comfort.001'] },
      { u: '어제 잠을 못 자서 그래', expect: ['followup.006', 'comfort.009'] },
      { u: '이제 좀 괜찮아졌어', expect: ['emotion.005'], not: ['comfort.001'] },
      { u: '고마워 덕분이야', expect: ['praise-thanks.001', 'praise-thanks.002'] },
    ],
  },
  {
    id: 'hobby',
    title: '취미 대화: 음악 → 좋아하는 음악 → 추천 요청 → 감상',
    turns: [
      { u: '음악 좋아해?', expect: ['interest.001'] },
      { u: '나는 요즘 잔잔한 노래 많이 들어', expect: ['interest.005'] },
      { u: '노래 추천해 줘', expect: ['interest.004'] },
      { u: '이 노래 좋다', expect: ['interest.008'] },
    ],
  },
  {
    id: 'relation',
    title: '관계 대화: 칭찬 → 감사 → 좋아한다는 표현 → 후속',
    turns: [
      { u: '오늘도 예쁘네', expect: ['praise-thanks.004'] },
      { u: '고마워', expect: ['praise-thanks.001'] },
      { u: '너 좋아해', expect: ['relationship.002'] },
      { u: '그래서 우리 무슨 사이야?', expect: ['relationship.001'] },
      { u: '친구 하자', expect: ['relationship.009'] },
    ],
  },
  {
    id: 'switch',
    title: '문맥 전환: 고민 이야기 중 음식·음악으로 주제 변경',
    turns: [
      { u: '고민이 있어', expect: ['comfort.004'] },
      { u: '일이 너무 많아서 그래', expect: ['comfort.005', 'followup.006'] },
      { u: '배고파', expect: ['life.002'], not: ['comfort.005'] },
      { u: '아 그건 됐고 다른 얘기 하자', expect: ['followup.012'] },
      { u: '노래 추천해줘', expect: ['interest.004'] },
    ],
  },
  {
    id: 'negation',
    title: '부정·상태 표현: 피곤하지 않음, 배고프지 않음, 이제 괜찮음, 이미 완료',
    turns: [
      { u: '피곤하지 않아', expect: ['emotion.003'], not: ['comfort.001'] },
      { u: '안 피곤해', expect: ['emotion.003'], not: ['comfort.001'] },
      { u: '배고프지 않아', expect: ['emotion.004'], not: ['life.002'] },
      { u: '아직 힘들어', expect: ['emotion.006'] },
      { u: '아까는 피곤했는데 지금은 괜찮아', expect: ['emotion.005'], not: ['comfort.001'] },
      { u: '이제 좀 괜찮아', expect: ['emotion.005'] },
      { u: '아직 안 끝났어', expect: ['emotion.008'], not: ['emotion.007'] },
      { u: '다 끝났어', expect: ['emotion.007'] },
      { u: '이미 다 했어', expect: ['emotion.007'] },
      { u: '어제 많이 피곤했어', expect: ['comfort.010'], not: ['comfort.001'] },
    ],
  },
  {
    id: 'compound',
    title: '복합 의도: 부정 + 새 요청',
    turns: [
      { u: '배고프지는 않은데 뭐 먹을까?', expect: ['life.002'], focus: true },
      { u: '피곤하진 않은데 좀 쉬고 싶어', expect: ['daily.006'], not: ['emotion.003'], focus: true },
      { u: '오늘은 괜찮아. 노래 추천해 줘.', expect: ['interest.004'], focus: true },
      { u: '배고프지 않은데 피곤해', expect: ['comfort.001'] },
    ],
  },
  {
    id: 'repeat',
    title: '반복 대화: 같은 질문 반복과 유사 표현',
    turns: [
      { u: '뭐 먹을까?', expect: ['life.002'] },
      { u: '뭐 먹을까?', expect: ['life.002'] },
      { u: '뭐 먹을까?', expect: ['life.002'] },
      { u: '메뉴 추천해줘', expect: ['life.002'] },
      { u: '오늘 뭐 먹지', expect: ['life.002'] },
    ],
  },
  {
    id: 'unmatched',
    title: '매칭 실패: 지원하지 않는 복잡한 질문, 의미 불분명한 입력',
    turns: [
      { u: '오늘 주식 시장 전망 알려줘', fail: true, expect: ['fallback.001', 'fallback.002'] },
      { u: 'asdf zzz', fail: true, expect: ['fallback.001'] },
      { u: '지구에서 제일 높은 산이 뭐야?', fail: true, expect: ['fallback.002'] },
      { u: '양자역학이 뭐야?', fail: true, expect: ['fallback.002'] },
      { u: '응', fail: true, expect: ['fallback.001'], memo: '직전에 에이메스가 질문하지 않았으므로 무엇에 대한 대답인지 알 수 없어 단정하지 않음' },
    ],
  },
  {
    id: 'followup',
    title: '직전 응답과 이어지는 대화 (과거·진행·예정·되묻기)',
    turns: [
      { u: '오늘 뭐 했어?', expect: ['daily.002'] },
      { u: '오늘 새로운 길로 가 봤어', expect: ['followup.007'] },
      { u: '내일 일찍 일어나야 해', expect: ['followup.009'] },
      { u: '지금 집에서 쉬는 중이야', expect: ['daily.006'] },
      { u: '헐 대박', expect: ['followup.010'], ctx: true },
    ],
  },
  {
    id: 'mixed-emotion',
    title: '[Phase 1-5] 복합 감정: 일정·행동과 감정이 함께 있는 문장',
    turns: [
      { u: '내일 시험이야 떨려', expect: ['comfort.011'] },
      { u: '일이 끝났는데 기분이 별로야', expect: ['emotion.017'], not: ['emotion.007'] },
      { u: '내일 쉬는 날이라 기분이 좋아', expect: ['emotion.016'] },
      { u: '오늘 발표했는데 너무 부끄러웠어', expect: ['emotion.018'] },
      { u: '피곤한데 뭐 먹을까?', expect: ['life.002'], focus: true, memo: '감정이 있어도 명확한 질문·요청이 있으면 요청을 우선' },
    ],
  },
  {
    id: 'action-done',
    title: '[Phase 1-5] 행동의 완료 여부: 이미 알려 준 내용을 되묻지 않음',
    turns: [
      { u: '아직 밥 안 먹었어', expect: ['daily.015'] },
      { u: '이제 먹으려고', expect: ['daily.016'] },
      { u: '방금 먹고 왔어', expect: ['daily.017'] },
      { u: '이미 먹었는데 또 배고파', expect: ['daily.018'] },
      { u: '씻고 왔어', expect: ['daily.019'] },
      { u: '아직 회사야', expect: ['daily.021'] },
      { u: '퇴근했어', expect: ['daily-time.007'] },
    ],
  },
  {
    id: 'topic-followup',
    title: '[Phase 1-5] 짧은 후속 질문: 직전 주제에 따라 응답이 달라짐',
    turns: [
      { u: '좋아하는 음식이 뭐야?', expect: ['life.001'] },
      { u: '너는?', expect: ['followup.016'], ctx: true, memo: '음식 이야기 뒤의 "너는?"' },
      { u: '음악 좋아해?', expect: ['interest.001'] },
      { u: '너는?', expect: ['followup.017'], ctx: true, memo: '음악 이야기 뒤의 "너는?" — 위와 다른 응답' },
      { u: '왜?', expect: ['followup.021', 'followup.023'], ctx: true },
      { u: '뭐 먹을까?', expect: ['life.002'] },
      { u: '어떤 거?', expect: ['followup.027'], ctx: true, memo: '추천 뒤 구체 후보 제시' },
      { u: '좋아', expect: ['followup.030'], ctx: true },
    ],
  },
  {
    id: 'rephrase',
    title: '[Phase 1-5] 직전 응답을 다시 말해 달라는 요청',
    turns: [
      { u: '전자 유령이 뭐야?', expect: ['lore.001'] },
      { u: '다시 한번 말해줘', expect: ['followup.081'], ctx: true, memo: 'Phase 1-6: 직전 응답을 그대로(원문) 반복' },
      { u: '다른 말로 설명해 줘', expect: ['followup.036'], ctx: true, memo: 'Phase 1-6: 직전 패턴의 다른 응답 후보를 말머리와 함께 다시 설명(재설명)' },
      { u: '짧게 말해줘', expect: ['followup.037'] },
    ],
  },
  {
    id: 'natural',
    title: '패턴 입력 예시에 없는 자연스러운 표현',
    turns: [
      { u: '하이 에이메스', expect: ['greeting.002'] },
      { u: '요즘 너무 힘드네', expect: ['comfort.001'] },
      { u: '회의 때문에 머리가 아파', expect: ['emotion.010'] },
      { u: '이젠 좀 숨통이 트여', expect: ['emotion.005'] },
      { u: '나 오늘 승진했어!', expect: ['emotion.002'] },
      { u: '시험 망했어', expect: ['comfort.003'] },
      { u: '그냥 요즘 외롭네', expect: ['comfort.002'] },
      { u: '잘 불렀어 목소리 좋다', expect: ['praise-thanks.003'] },
      { u: '우리 사귀면 안돼?', expect: ['relationship.006'] },
      { u: '내일 뭐해?', expect: ['daily.022'] },
      { u: '오늘 날씨 어때?', expect: ['daily.004'] },
      { u: '미안해 아까 화냈어', expect: ['relationship.010', 'relationship.011'] },
    ],
  },
];

/** 직전 에이메스 질문에 단답으로 이어지는 경우 (직전 응답을 직접 심어 결정적으로 시험) */
export const CONTEXT_CASES: { prev: string; prevId: string; u: string; expect: string }[] = [
  { prev: '요즘 자꾸 듣게 되는 곡 있어요?', prevId: 'aemeath.interest.001', u: '응', expect: 'followup.002' },
  { prev: '요즘 자꾸 듣게 되는 곡 있어요?', prevId: 'aemeath.interest.001', u: '아니', expect: 'followup.003' },
  { prev: '요즘 자꾸 듣게 되는 곡 있어요?', prevId: 'aemeath.interest.001', u: '글쎄', expect: 'followup.004' },
  { prev: '요즘 자꾸 듣게 되는 곡 있어요?', prevId: 'aemeath.interest.001', u: '너는?', expect: 'followup.017' },
  { prev: '일단 숨 한 번 크게 쉬어 봐요.', prevId: 'aemeath.comfort.001', u: '오늘 일이 많아서 그래', expect: 'followup.006' },
  { prev: '요즘 자꾸 듣게 되는 곡 있어요?', prevId: 'aemeath.interest.001', u: '아직 생각 중이야', expect: 'followup.004' },
  { prev: '무슨 일이 있었는지 말해 줄래요?', prevId: 'aemeath.comfort.001', u: '됐어', expect: 'followup.011' },
];

/** Phase 1-3(패턴 30개 + 초기 엔진) 시험에서 관측된 문제 — 같은 입력을 현재 엔진으로 다시 돌려 비교한다. */
export const BEFORE_AFTER: { setup?: string[]; u: string; before: string }[] = [
  { setup: ['너무 피곤해'], u: '오늘 회사에서 일이 너무 많았어', before: '위로 직후라는 이유만으로 followup.001(MISS)로 처리 → "아직 남았어요? 좋아요, 천천히 해 봐요!"처럼 상황과 어긋난 응답이 나옴' },
  { u: '피곤하지 않아', before: 'fallback.001 → "어떤 이야기인지 감이 잘 안 와요" (이해 못한 사람처럼 들림)' },
  { u: '안 피곤해', before: 'fallback.001 (점수 0.54, 임계값 직전에서 부정 감점으로 실패)' },
  { u: '배고프지 않은데 뭐 먹을까?', before: 'fallback.001 (점수 0.59, 요청이 분명한데도 놓침)' },
  { u: '노래 추천해줘', before: 'fallback.001 (키워드 "추천" 하나로는 임계값 미달)' },
  { u: '사랑해', before: 'fallback.001 (애정 표현 패턴 없음)' },
  { u: '고마워', before: 'fallback.001 (감사·칭찬 분류가 30개에 없었음)' },
  { u: '미안해', before: 'fallback.001 (사과·화해 분류가 없었음)' },
  { u: '오늘 날씨 어때?', before: 'fallback.002 (점수 0.48, 잡담 패턴 없음)' },
];

/** 현재 엔진이 여전히 못 맞히거나 어긋나는 입력 (실행 결과를 그대로 기록하기 위한 목록). */
export const KNOWN_LIMITS: { u: string; kind: 'miss' | 'mismatch' | 'generic'; note: string; setup?: string[] }[] = [
  { u: '진짜 좋아해', kind: 'miss', note: '무엇을·누구를 좋아하는지 알 수 없어 단정하지 않고 재질문(의도된 동작)' },
  { u: '응', kind: 'miss', note: '직전에 에이메스가 질문하지 않았으므로 무엇에 대한 대답인지 알 수 없음(의도된 동작)' },
  { u: 'ㅋㅋㅋㅋ', kind: 'miss', note: '대화 시작 직후의 웃음만 있는 입력은 맞장구 문맥이 없어 재질문. 대화가 이어진 뒤에는 followup.010이 받음' },
  { u: '추천 좀 해줘', kind: 'miss', note: '무엇의 추천인지 불명확해 재질문(적절). "노래/영화/메뉴 추천"은 각각 패턴이 있음' },
  { u: '안 외로워', kind: 'generic', note: '개별 부정 상태 어휘는 sleepy·pain·sad 등 일부만 있어 외로움 부정은 emotion.003(힘들지 않음 계열)로 받음' },
  { u: '화나지 않았어', kind: 'generic', note: '개별 부정 상태 패턴은 없지만 "~았어"를 지난 일 서술로 보고 범용 맞장구(followup.007)로 받음 — 부정 상태 자체를 이해한 것은 아님' },
  { u: '내일 시험이야 떨려', kind: 'generic', note: '"내일"을 근거로 예정 서술(followup.009)로 받아 "잘 해내길 바라요"라고 답함. 불안(comfort.007)을 인식하지는 못함 — 2글자 키워드("떨려") 비중이 낮아 임계값 미달' },
  { u: '나 사랑 노래 좋아해', kind: 'miss', note: '"사랑"이 감정 표현이 아니라 노래 주제인 경우를 구분해 단정하지 않음(애정 패턴으로 가지 않은 것은 의도된 동작)' },
  { u: '오늘 하루 종일 회의만 했어', kind: 'generic', note: '의도에 가깝지만 일·학교 패턴(daily.005)이 아니라 범용 맞장구(followup.007)로 받음(점수 0.66)' },
  { u: '밥은 이미 먹었어', kind: 'mismatch', note: '식사 안부(daily.001)로 받아 "오늘은 뭐 먹었어요?"처럼 이미 말한 내용을 되묻는 응답이 나올 수 있음' },
  { u: '고마워 얘기하니까 낫다', kind: 'mismatch', note: '"덕분에 나아졌다"(praise-thanks.002)가 더 정확하지만 일반 감사(praise-thanks.001)로 받음' },
  { u: '에이메스 사랑해 그런데 좀 무서워', kind: 'mismatch', note: '애정 표현과 두려움이 섞인 문장에서 두려움(comfort.007)만 받고 애정 표현은 놓침 — 한 문장의 서로 다른 의도 둘 중 하나만 선택' },
];

/** Phase 1-6에서 해결된 Phase 1-5 한계 입력(원래 KNOWN_LIMITS에 있던 것) → 현재 선택되어야 하는 패턴. 실행 결과는 tests/aemeath500.test.ts가 확인한다. */
export const RESOLVED_P16: { u: string; expect: string; setup?: string[] }[] = [
  { u: '좋은 하루 보내', expect: 'daily-time.038' },
  { u: '커피 마시면 잠 안 와', expect: 'daily.064' },
  { u: '너 노래 잘해?', expect: 'interest.042' },
  { u: '비 오는데 우산 챙겼어?', expect: 'daily.063' },
  { u: '너 혹시 사람이야?', expect: 'self.024' },
  { u: '요즘 뭐가 제일 재밌어?', expect: 'self.033' },
  { u: '아까 말한 거 틀렸어', expect: 'followup.084', setup: ['안녕'] },
  { u: '밥 먹을 기분이 아니야', expect: 'emotion.046' },
];
