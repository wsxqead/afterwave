# Afterwave — Claude 작업 지침

개인 취미용 비공식 팬 프로젝트(사용자 1명, 비상업). 회사·다른 프로젝트와 무관. 한국어 기본.

## 언어 정책
- 사용자와의 모든 대화 및 최종 작업 보고는 **한국어**로 작성한다.
- 작업 계획, 분석 결과, 테스트 결과, 오류 설명도 한국어로 작성한다.
- 프로젝트 문서는 기본적으로 한국어로 작성한다.
- 코드, 변수명, 함수명, 파일명, 명령어 및 기술 고유 명칭은 기존 영문 표기를 유지한다.
- 영어 기술 문서나 외부 자료를 참고하더라도 최종 보고는 한국어로 작성한다.

## 모델 활용 정책
- 기본 작업 모델은 **Sonnet**이다. 코드 분석·설계·구현·테스트·콘텐츠·문서 작업과 최종 검증은 Sonnet이 맡는다.
- 복잡한 아키텍처 판단, 설계 검토, 기술 문제 분석, 코드 리뷰가 필요할 때만 **Opus 자문**을 제한적으로 쓸 수 있다(필수 아님).
- Opus의 제안은 그대로 적용하지 않는다. Sonnet이 프로젝트 구조·요구사항에 맞는지 검토해 반영 여부를 정한다.
- Opus에 자문했다면 최종 보고에 **자문 내용, 채택 여부, 실제 반영 사항**을 적는다. 자문 기능을 쓸 수 없으면 쓴 것처럼 보고하지 않는다.
- 개발 중 Opus 자문은 앱의 런타임 AI와 다르다. 유료 API·외부 AI 서비스·런타임 AI 모델은 도입하지 않는다.

## 기준 문서 (모든 작업 전에 해당 문서 확인)
- 방향·범위·비용: [docs/00-project-overview.md](docs/00-project-overview.md)
- 화면·디자인: [docs/01-app-design.md](docs/01-app-design.md)
- 캐릭터 연구·패턴: [docs/02-character-content.md](docs/02-character-content.md)
- 대화 엔진: [docs/03-dialogue-engine.md](docs/03-dialogue-engine.md)
- 기억·데이터: [docs/04-memory-and-data.md](docs/04-memory-and-data.md)
- 로드맵·현재 상태·Phase 0 목록: [docs/05-development-roadmap.md](docs/05-development-roadmap.md)
- 출처·에셋·검증 상태: [docs/06-sources-and-assets.md](docs/06-sources-and-assets.md)
- 캐릭터 연구 양식·출처 태그·활용 등급·AI 자료 공유: [docs/07-research-workflow.md](docs/07-research-workflow.md)
- Afterwave 가상 세계관(초안): [docs/08-afterwave-world.md](docs/08-afterwave-world.md)

결정이 바뀌면 관련 문서를 함께 갱신한다.

## 현재 방향
**v1.0까지 AI 없는 완전 오프라인 앱.** Cycle 1(에이메스, 카르티시아, 여우의 별자리, 릴리, 파수인) → v0.5, Cycle 2(유노, 아우구스타, 데니아, 치사, 청초) → v1.0. 앱 스택: Expo/React Native/TypeScript/Zustand/Expo SQLite + 자체 TypeScript 대화 엔진.

## 플랫폼 정책
- **Android 우선 사용**, PC 웹은 개발·디자인 확인용으로 지원. **단일 Expo 프로젝트**(React Native Web)로 공통 코드를 최대한 재사용한다. 별도 웹 프로젝트(Next.js/Vite)·PC 전용 대규모 UI·웹 외부 배포·클라우드 호스팅 금지.
- 플랫폼 분기는 꼭 필요할 때만 `Platform`/플랫폼별 파일로 (예: `src/utils/confirm.ts`, `src/components/WebFrame.tsx`). 엔진·캐릭터 데이터·문맥·기억 로직은 플랫폼 무관하게 유지하고 저장소와 UI/엔진을 직접 결합하지 않는다.
- **웹 검증 ≠ Android 검증.** 웹에서 확인한 것을 Android 실기기 성공으로 보고하지 않는다.
- 웹 함정: `Alert.alert`는 웹에서 동작하지 않음(→ `confirmDestructive`), `<button>` 안에 Pressable/Button 중첩 금지(웹 HTML 오류), `useWindowDimensions` 대신 컨테이너 `onLayout`로 레이아웃 판단(웹은 프레임 폭이 창보다 좁음).
- 개발 서버는 `CI=1` 없이 실행한다(`CI=1`은 파일 변경을 감지하지 않는다).

## 금지 (사용자 명시 승인 없이)
- 외부 AI API·LLM·온디바이스 AI, 백엔드 서버, Hono/Cloudflare, 클라우드 DB/동기화
- 유료 서비스·유료 EAS Build·결제·회원가입, 비용이 드는 모든 행위
- 범위 확장 (docs/00 「범위 제외」 목록)
- commit / push / 원격 저장소 생성 / 배포 (사용자가 요청할 때만)
- 패키지 설치·삭제 및 기존 파일·데이터·설정 삭제 (요청된 작업에 필요한 경우만, 미리 보고)
- 회사 PC·인프라에 설치·운영, 다른 프로젝트 수정
- 조사하지 않은 캐릭터 설정을 지어내거나 완료로 기록, 원작 대사·스토리 무단 복제
- 이용 조건 미확인 이미지 수집·배포 (사용자가 직접 제공한 개인 이미지는 `local-assets/`에만 두며 Git·배포물 제외. 로컬 사용이 권리상 자동 허용된다고 가정하지 않는다)
- 사용자 대화·기억·개인정보를 Git에 포함

## 작업 원칙
- 원작에서 확인된 사실 / 추론 / 가상 교류 설정을 구분하고 출처를 기록한다.
- 콘텐츠는 캐릭터별 소규모 샘플 → 검수 → 확장 순서로 만든다.
- UI는 패턴을 직접 검색하지 않고 대화 엔진을 통한다. 개인·단체, 메신저·비주얼은 공통 컴포넌트·상태를 공유한다.
- 필요한 기능 우선, 미래 기능을 위한 선구현 금지, 복잡한 인프라 금지.

## 테스트·보고
- 실행·검증하지 않은 것은 완료로 보고하지 않는다(특히 Android 실기기·APK).
- 핵심 사용 시나리오 중심으로 검증, 변경 후 typecheck/lint/test를 실행한다.
- 보고에는 실제 결과, 미구현·미확인 항목, 발생 비용(원칙적으로 0원)을 포함한다.

## 현재 코드 구조 (Phase 3 이후)
단일 Expo 앱(npm workspaces·서버 없음): `app/`(라우트) · `src/{components,features,engines,stores,theme,types,utils}` · `tests/` · `characters/`·`research/`·`scripts/`(추후 사용).
- 캐릭터 등록: `src/features/characters/data.ts` (`releaseCycle`, `availability`, `researchStatus`, `verification`). **활성 캐릭터만** 화면 노출·대화 생성 가능 (`ACTIVE_CHARACTERS`, `getActiveCharacter`).
- 단체방 인원 정책: `src/features/chat/policy.ts` (최소 2, 최대 = min(10, 활성 캐릭터 수)). 화면에 숫자를 하드코딩하지 않는다.
- 응답은 `src/engines/dialogue`의 `DialogueEngine` 인터페이스를 통한다. `appEngine` = 패턴이 있는 캐릭터(Cycle 1 다섯 캐릭터(에이메스·카르티시아·여우의 별자리·릴리·파수인) **초안** 각 500개(총 2,500개), `characters/<id>/dialogues/draft-500.json`. 에이메스 `draft-30/100/250.json`은 고정 기준본이며 앱이 읽지 않는다. 카르티시아·여우의 별자리·릴리·파수인은 `batches/*.json`이 원본이고 `node scripts/merge-<id>.mjs`가 draft-100·draft-500을 만든다)는 오프라인 패턴 엔진, Cycle 2 캐릭터(예정)는 아직 Mock/비활성. **새 캐릭터 추가 순서**: research.md·speech-analysis.md·pattern-writing-guide.md → 패턴(batches) → `memory-templates.json` → `lorebook/world.json` 항목(knownBy·says) → `src/engines/dialogue/content.ts` 등록(콘텐츠·템플릿·callNames). 공통 엔진·기억 코드에는 캐릭터 이름·id를 쓰지 않는다(`tests/cartethyia.test.ts`·`tests/hsin.test.ts`가 검사). 위기 표현(죽고 싶다 등)과 109·119 안내는 캐릭터 패턴이 아니라 공통 `src/engines/dialogue/safety.ts` + 템플릿 `safety.crisis`로만 처리한다(패턴 응답에 번호를 쓰지 않는다, `tests/safety.test.ts`가 검사). 엔진 상세는 docs/03.
- UI 디자인: 색은 직접 쓰지 않고 `src/theme`의 토큰·`useTheme()`·`useCharacterTheme()`만 쓴다(라이트/다크/시스템, 캐릭터 테마는 `characterThemes.ts` 표). 이미지는 `ArtFigure`로 표시(실제 캐릭터 영역 기준, `artMeta.ts`). 상세는 docs/01.
- 로컬 이미지: `local-assets/`(Git 제외) → `npm run assets` → `src/generated/localAssets.ts`(Git 제외, 직접 수정 금지). 규칙은 local-assets/README.md.
- 패턴 검토용 문서는 JSON에서 `npm run export:review`로 생성(Markdown 직접 수정 금지).
- 기억·문맥(Phase 4): `src/memory/`(모델·범위 정책·규칙 추출 `extract.ts`·처리 `manager.ts`·생명주기), `src/stores/memory.ts`, `src/engines/dialogue/{context,memoryLayer}.ts`, 로어북 `lorebook/world.json`+`src/lorebook/`, 캐릭터 응답 템플릿 `characters/<id>/dialogues/memory-templates.json`(패턴 수에 불포함). 사용자 기억(동적)과 로어북·템플릿(정적)을 섞지 않는다. 개인 기억은 `visibleMemories` 하나로 범위를 거르고, 기억 추출은 사용자 메시지당 한 번(재생성은 재추출 금지). 스키마는 v2(`MIGRATIONS[2]`, IDB 구조 버전 2). 상세는 docs/04·03.
- 경로 별칭 `@/` = `src/`. 영구 저장: `src/storage`(StorageDriver 인터페이스 — Android `expo-sqlite`, 웹 IndexedDB, 플랫폼 분기는 `.web.ts`). 스토어는 `src/storage/writer.ts`의 `persist()`로만 쓰고, 삭제·초기화·복원은 `persistence.ts`의 `*Now` 함수(저장 성공 후 화면 반영)를 쓴다. 스키마 변경은 `SCHEMA_VERSION`+마이그레이션 추가. 상세는 docs/04.
- Windows에서 쉘의 cwd 드라이브 문자가 소문자(`i:`)이면 Vitest가 실패할 수 있다 (`I:`로 이동해 실행).
