# 05. 개발 로드맵

## 현재 상태 (2026-12-14)
- **코드 재정비 완료**: 서버(`apps/api`)·workspaces·AI/비용 화면 제거, 단일 Expo 앱 구조로 전환, Cycle 1 5명만 활성화, 라우트·단체방 인원 정책 정리. 검증: typecheck, lint, Vitest 16개, expo-doctor 18/18, Android 번들 export, Expo 개발 서버 기동 및 Android dev 번들 컴파일.
- **웹(PC 브라우저) 실행 확인 완료**: `npm run web` 개발 서버와 `npm run build:web` 정적 번들 모두 Edge에서 실제 실행해 확인(데스크톱 1280px, 모바일 390px, 소형 360px). 핵심 흐름 36개 항목×3 뷰포트 = 108개 점검 통과, 콘솔 오류 없음. 이 검증은 Android 검증이 아니다.
- **Android 실행 검증 미완료**: Expo Go로 실제 휴대폰에서 앱이 실행되는 것을 아직 확인하지 않았다. 따라서 **Phase 0은 완료가 아니다.** (Android Studio/SDK는 설치하지 않았다.)
- **Phase 1 준비 완료(2026-12-14)**: 연구 문서 양식, 외부 AI 자료 양식, 데이터 스키마 초안, Cycle 1 5명 빈 연구 문서 — [docs/07](07-research-workflow.md). 실제 조사는 미착수. 웹 추가 검증: 확인창 취소/삭제, 가로·소형 화면 5개 뷰포트×11개 라우트 가로 넘침 없음, 콘솔 오류 없음.
- **Phase 1-1 진행(2026-12-14)**: 5명 명칭 재확인(공식 원문은 열람 불가, 2차 자료 교차 확인), 에이메스 1차 연구 [research/characters/aemeath/research.md](../research/characters/aemeath/research.md) (한국어 말투 자료 부족, 기준 시점 A~D 후보 선택 대기), 이미지 조사 [research/assets/image-survey.md](../research/assets/image-survey.md) (확보 0장).
- **Phase 1-2 진행(2026-12-14)**: 자료 검증 정책을 "공식 확인 vs 제작 활용(등급 A/B/C/X)"로 분리([docs/07](07-research-workflow.md)). namu.moe 본문 확인으로 에이메스 한국어 말투 분석 [speech-analysis.md](../research/characters/aemeath/speech-analysis.md), 세계관 초안 [docs/08](08-afterwave-world.md), 로컬 이미지 방침([docs/06](06-sources-and-assets.md), `local-assets/`), 에이메스 대표 패턴 draft 30개 `characters/aemeath/dialogues/draft-30.json` (앱 미연결, 사용자 검수 대기).
- **Phase 1-3(2026-12-14)**: 개발 순서를 연구·콘텐츠·앱 적용·검증 병행으로 조정([docs/07](07-research-workflow.md)). 에이메스 초안 패턴 30개를 **오프라인 패턴 엔진으로 앱에 시험 연결**(draft 유지, 검수 완료 아님), 로컬 이미지 자동 적용 시스템(`npm run assets`) 구현, 검토용 Markdown 생성(`npm run export:review`). 웹 브라우저 실측 완료, Android 실기기 미검증. 세부: [docs/03](03-dialogue-engine.md), [docs/06](06-sources-and-assets.md).
- **Phase 1-4(2026-12-14)**: 에이메스 대화 품질 개선. 엔진 개선(부정 전용 패턴·절 분리·시제/답변 유형·직전 질문 문맥, 임계값 0.6 유지), 패턴 **누적 100개**(기존 30개 일부 수정 + 신규 70개, 전부 draft) `characters/aemeath/dialogues/draft-100.json`, 검토용 Markdown 5종(`*.review/new/changes/uncertain.md`), 연속 대화 시험(단위 + 실제 브라우저). 웹 검증만 했고 Android 실기기는 미검증. 세부: [docs/03](03-dialogue-engine.md).
- **Phase 1-5(2026-12-14)**: 에이메스 패턴 **누적 250개**(기존 100개 재검토·수정 + 신규 150개, 전부 draft) `characters/aemeath/dialogues/draft-250.json`. 공통 상태·행동 구조(`states.ts`), 복합 감정·행동 완료 여부·짧은 후속 질문(직전 주제별 응답)·재설명·단체 전용 패턴 10개 추가, 일반 화면에서 "초안 패턴/Mock" 표시를 개발자 진단 모드로 이동. 입력 예시와 분리한 검증 입력 191개로 매칭 정확도 측정. 웹(데스크톱·390px) 검증만 했고 Android 실기기는 미검증. 세부: [docs/03](03-dialogue-engine.md), [재검토 기록](../research/characters/aemeath/pattern-review-phase1-5.md).
- **Phase 1-6(2026-12-14)**: ① Cycle 1 캐릭터 5명의 **사용자 제공 이미지 20장**(portrait·bust·full-body·splash)을 검사·적용(권리 미확인, Git·배포 제외, [검사 기록](../research/assets/cycle1-local-images-check.md))하고 이미지 시스템에 `bust`와 용도별 폴백을 추가. ② 에이메스 패턴 **누적 500개**(기존 250개 중 6개 수정 + 신규 250개, 전부 draft) `characters/aemeath/dialogues/draft-500.json` — 연구가 부족한 분류(원작 세계관 35→27, 타 인물 25→22)는 지어내지 않고 줄이고 후속·자기 분류로 보충. ③ 엔진: 불면 상태·활용형 보강, 에이메스 자신과 사용자 상태 구분(`subj:char`), 최근 3번 주제 문맥(`recent_pattern`), 반복/재설명 분리, 이미 말한 정보 재질문 방지. ④ 분리 작성된 최종 평가 120개: **맹검 엄격 정확도 36.7%(적절한 폴백 포함 44.2%)·자연스러움 3.15/5** — 정확도는 높지 않음. 웹(데스크톱·390px) 검증만 했고 Android 실기기·APK는 미검증(번들 export만 성공). 세부: [패턴 기록](../research/characters/aemeath/pattern-review-phase1-6.md), [최종 평가](../research/prototype-logs/2026-12-14-aemeath-500-final-eval.md). **500개 제작은 에이메스 최종 완성이 아니다** — 사용자 검수, 디자인 개편, 기억 시스템이 남아 있다.
- **Phase 1-7(2026-12-14)**: 패턴 수(500)를 늘리지 않고 공통 엔진 품질을 점검·개선. 기존 맹검 120개의 실패 67건을 원인 8종으로 분류(후보 미검색 24·응답 문장 10·오선택 8·질문/서술 혼동 7·패턴 없음 6·문맥 4·주체 3·극성 3)하고, 내용어 커버리지·부분 문자열 키워드·예시 형태 감점·상태 극성/분노·주어 생략 질문·전체 해석 보존·범용 맞장구 억제·폴백 종류 구분을 구현(임계값 0.6 유지). 기존 패턴 16개 문장 수정. **새 맹검 120개: 엄격 정확도 49.2%, 폴백 포함 56.7%, 자연스러움 3.20/5, 문맥 연결·후속 0/12**; 같은 입력 수정 전후는 39.2%→41.7%로 작음. 현재 구조는 후속 대화·자유로운 일상 서술에 뚜렷한 한계가 있다. 세부: [기록](../research/prototype-logs/2026-12-14-aemeath-phase1-7-engine-quality.md). 웹 검증·번들 export만, Android 실기기·APK 미검증.
- **Phase 2(2026-12-14)**: 전체 UI 디자인 개편과 라이트·다크 모드. 디자인 토큰·팔레트·캐릭터 테마 시스템(`src/theme`), 시스템/라이트/다크 선택, 캐릭터 5명별 테마 색, 홈(대표 캐릭터 로비)·캐릭터 갤러리·캐릭터 소개·메신저·비주얼 노벨형 대화·단체·설정 화면 재구성, 이미지 실제 영역 기준 표시(`artMeta`, `ArtFigure`). 별빛·배경 그라데이션·카드 테두리·상태 배지 제거. 대화 엔진·패턴·원작 데이터는 변경하지 않음. 웹(390·320·1280·가로 844×390, 라이트·다크)에서 확인했고 기능 회귀 30개 항목을 브라우저에서 검증했다. **Android 실기기·APK는 미검증**(번들 export만). 테마 설정의 영구 저장은 Phase 3. 세부: [docs/01](01-app-design.md).
- **Phase 4(2026-12-14)**: 기억 시스템·문맥 처리·로어북. 규칙 기반 자동 추출(이름·생일·취향·취미·일정·계획 등), 범위 정책(공통/캐릭터/단체방), 정정·삭제·되묻기, 조회, 로어북 13항목과 엔진 연결, 기억 관리 화면, 스키마 v2·백업 v2(v1 호환). **독립 맹검 40개 시나리오: 판정 응답 정확 35.9%(부분 포함 61%), 기억 추출 재현 약 45%(잘못 만든 기억 1건), 문맥 연결 22%(부분 포함 38%), 자연스러움 2.81/5** — 한계가 크다. 세부: [검증 기록](../research/prototype-logs/2026-12-14-phase4-memory-evaluation.md), [docs/04](04-memory-and-data.md), [docs/03](03-dialogue-engine.md). 웹만 검증했고 Android 실기기는 미검증.
- **Phase 5-1(2026-12-14)**: 카르티시아 원작 연구([research.md](../research/characters/cartethyia/research.md), 공식 원문 0건·위키/팬 위키 도구 요약 기반)와 **초안 패턴 500개**(초기 100개 → 500개), 전용 기억 템플릿 64키, 로어북 20항목, 공통 엔진 수정(캐릭터 이름 하드코딩 제거, 호칭 대명사 저장 방지, 귀속 주장 검출 확장). 독립 입력 120개 판정: 엄격 정확 45%(부분 포함 61%), 자연스러움 3.24, 재현도 3.27/5; 다중 턴 24개(103턴) 정확 46%. **500개 제작은 최종 검수 완료가 아니다.** 세부: [평가 기록](../research/prototype-logs/2026-12-14-cartethyia-phase5-1.md). 웹만 검증, Android 실기기 미검증. Cycle 1 패턴 합계 1,000개(에이메스 500 + 카르티시아 500).
- 나머지 3명(여우의 별자리·릴리·파수인)은 **미착수**(Mock). 커밋은 하지 않았다.
- **Phase 3(2026-12-14)**: 영구 저장 시스템. 개발 순서를 조정해(Phase 4 기억·문맥·로어북 → 5 나머지 캐릭터 4명 → 6 단체 대화 개선 → 7 최종 검수·APK) 공통 저장 계층을 먼저 구현했다. `StorageDriver` 인터페이스 뒤에 Android = expo-sqlite, 웹 = IndexedDB. 프로필·설정(라이트/다크 포함)·대표 캐릭터·개인/단체 대화방·참여자·메시지(발화자·감정·시각)·대화방별 설정(보기 모드)을 저장하고, 데이터 관리 화면(현황·개별/전체 삭제·전체 초기화)과 JSON 백업·복원(전체 검증 후 원자적 교체)을 연결했다. 초기화 실패는 "데이터 없음"과 구분되어 어떤 것도 덮어쓰지 않는다. 추가 UI 변경: 메신저 목록은 최근 200개만 그리고 "이전 대화 더 보기"로 불러온다(저장된 긴 대화를 열 때 최신 메시지가 보이도록). **웹(Edge, 실제 새로고침·브라우저 재실행)에서 검증했고 Android 실기기(expo-sqlite·파일 공유/선택)는 미검증**, Android 번들 export만 성공. 패턴 500개·엔진·단체방 정책·연구 자료·이미지는 변경하지 않았다. 세부: [docs/04](04-memory-and-data.md), [검증 기록](../research/prototype-logs/2026-12-14-phase3-persistence-verification.md).

## 단계
2026-12-14 순서 조정: 나머지 캐릭터 4명의 콘텐츠를 만들기 전에 공통 저장·기억 시스템을 먼저 구현한다. Cycle 1 캐릭터 5명·총 2,500개 패턴 목표는 그대로다.

| Phase | 내용 | 완료 조건 |
| --- | --- | --- |
| 0 초기 구축 | Git, Expo, TS, 디렉터리, 환경, 디자인 토큰, 라우팅, Cycle 1 캐릭터 5명 등록, 기준 문서, Android 기본 실행 | 앱이 Android에서 실행되고 5명 표시 |
| 1 캐릭터 연구·엔진 프로토타입 | 에이메스 연구, 패턴 500개 초안, 오프라인 패턴 엔진 (1-1~1-7) | 진행됨(나머지 4명은 Phase 5) |
| 2 전체 UI | 홈~데이터 관리 전 화면, 라이트·다크 | 전 화면 이동·기본 동작 (완료) |
| **3 영구 저장 시스템** | Android SQLite / 웹 IndexedDB 공통 저장소, 대화·설정 영구 저장, 데이터 관리, JSON 백업·복원, 스키마 버전 | 재실행·새로고침 후 복원 (웹 검증 완료, Android 실기기 미검증) |
| 4 기억 시스템·문맥·로어북 | 사용자 정보·개인/단체 기억·약속, 기억 관리 화면, 문맥 처리, 로어북 (Phase 3의 마이그레이션 구조 위에 추가) | 대화에서 확인된 정보가 재실행 후에도 반영 |
| 5 나머지 캐릭터 4명 | **5-1 카르티시아(완료, 초안)** → 5-2 이후 여우의 별자리·릴리·파수인 순차. 캐릭터당 500패턴(총 2,500) + 자동 검증 | 스키마·중복·말투 검수 통과 |
| 6 단체 대화 개선 | 발언자 결정, 캐릭터 간 상호작용, 단체 기억 | 단체 대화 시나리오 검수 |
| 7 최종 사용성 검수·Android APK | 실기기 설치, 레이아웃·키보드, 디자인·매칭 개선, 오프라인 전 기능 확인 | 사용자 만족 |

Phase 4~6은 일부 병행 가능. **Cycle 1 완료** = 5명 독립 앱(APK) 완성 + 충분한 사용·개선 → 이후 Cycle 2(유노, 아우구스타, 데니아, 치사, 청초; 동일 기준, 엔진 재사용) → **v1.0**(10명, 5,000+ 패턴).

## 완료 보고 원칙
실행·검증하지 않은 항목은 완료로 보고하지 않는다. 테스트 수보다 실제 사용 핵심 시나리오를 검증한다. 목표 버전: Cycle 1 → v0.5, Cycle 2 → v1.0.

Android 실기기 검증 미완료는 Phase 1 착수를 막지 않는다. 웹은 개발·디자인 확인용, Android는 최종 사용 환경이며, Android 확인은 별도 미완료 항목으로 유지한다.

## Phase 0 남은 작업
1. **휴대폰 Expo Go 실행 확인** — `npm run dev` 후 QR 스캔, 탭 이동·캐릭터 상세·개인/단체 Mock 대화·모드 전환 확인 (사용자 확인 필요)
2. 확인 결과에 따른 실행 오류 수정
3. 첫 커밋 (사용자 요청 시에만)
4. (선택) 독립 APK 빌드용 Android Studio·SDK·ADB 설치 — 별도 승인 후, Cycle 1 후반 또는 필요 시점에

완료 조건: 휴대폰에서 앱이 실행되고 Cycle 1 캐릭터 5명이 표시됨을 사용자가 확인.

## 재정비 결과 (이전 계획 대비)
| 항목 | 결과 |
| --- | --- |
| `apps/api`, Hono/Wrangler/Zod | 제거 |
| `packages/shared`, npm workspaces | 앱 내부(`src/types`, `src/features`, `src/constants.ts`)로 이동, workspaces 해제 |
| 폴더 구조 | 루트 `app/`, `src/`, `tests/`, `characters/`, `research/`, `scripts/` |
| 캐릭터 | 10명 데이터 유지, Cycle 1 5명만 활성 (`availability`) |
| 설정 화면 | AI 모델·사용량·비용 제거, 프로필·기억 관리·대화 환경·데이터 관리·앱 정보 유지 |
| 단체방 인원 | 최소 2, 최대 = min(10, 활성 수) → 현재 5 |
| 라우트 | `/characters/[id]`, `/chats/[id]`, `/chats/[id]/settings`, `/groups/create`, `/profile`, `/memories` |
| 응답 | `DialogueEngine` 인터페이스 + Mock 구현으로 분리 |
| 웹 | React Native Web로 단일 프로젝트에서 PC 브라우저 실행 지원 (`npm run web`, `build:web`) |
| 저장 | Phase 3에서 영구 저장 구현(Android SQLite / 웹 IndexedDB) |
| 미구현 | 스플래시, 디자인 설정 화면, `theme.json` 파일 스키마, 기억 관리 실화면 (Phase 2 이후) |
