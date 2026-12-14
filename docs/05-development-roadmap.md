# 05. 개발 로드맵

## 현재 상태 (2026-12-14)
- **코드 재정비 완료**: 서버(`apps/api`)·workspaces·AI/비용 화면 제거, 단일 Expo 앱 구조로 전환, Cycle 1 5명만 활성화, 라우트·단체방 인원 정책 정리. 검증: typecheck, lint, Vitest 16개, expo-doctor 18/18, Android 번들 export, Expo 개발 서버 기동 및 Android dev 번들 컴파일.
- **웹(PC 브라우저) 실행 확인 완료**: `npm run web` 개발 서버와 `npm run build:web` 정적 번들 모두 Edge에서 실제 실행해 확인(데스크톱 1280px, 모바일 390px, 소형 360px). 핵심 흐름 36개 항목×3 뷰포트 = 108개 점검 통과, 콘솔 오류 없음. 이 검증은 Android 검증이 아니다.
- **Android 실행 검증 미완료**: Expo Go로 실제 휴대폰에서 앱이 실행되는 것을 아직 확인하지 않았다. 따라서 **Phase 0은 완료가 아니다.** (Android Studio/SDK는 설치하지 않았다.)
- **Phase 1 준비 완료(2026-12-14)**: 연구 문서 양식, 외부 AI 자료 양식, 데이터 스키마 초안, Cycle 1 5명 빈 연구 문서 — [docs/07](07-research-workflow.md). 실제 조사는 미착수. 웹 추가 검증: 확인창 취소/삭제, 가로·소형 화면 5개 뷰포트×11개 라우트 가로 넘침 없음, 콘솔 오류 없음.
- **Phase 1-1 진행(2026-12-14)**: 5명 명칭 재확인(공식 원문은 열람 불가, 2차 자료 교차 확인), 에이메스 1차 연구 [research/characters/aemeath/research.md](../research/characters/aemeath/research.md) (한국어 말투 자료 부족, 기준 시점 A~D 후보 선택 대기), 이미지 조사 [research/assets/image-survey.md](../research/assets/image-survey.md) (확보 0장).
- **Phase 1-2 진행(2026-12-14)**: 자료 검증 정책을 "공식 확인 vs 제작 활용(등급 A/B/C/X)"로 분리([docs/07](07-research-workflow.md)). namu.moe 본문 확인으로 에이메스 한국어 말투 분석 [speech-analysis.md](../research/characters/aemeath/speech-analysis.md), 세계관 초안 [docs/08](08-afterwave-world.md), 로컬 이미지 방침([docs/06](06-sources-and-assets.md), `local-assets/`), 에이메스 대표 패턴 draft 30개 `characters/aemeath/dialogues/draft-30.json` (앱 미연결, 사용자 검수 대기).
- **Phase 1-3(2026-12-14)**: 개발 순서를 연구·콘텐츠·앱 적용·검증 병행으로 조정([docs/07](07-research-workflow.md)). 에이메스 초안 패턴 30개를 **오프라인 패턴 엔진으로 앱에 시험 연결**(draft 유지, 검수 완료 아님), 로컬 이미지 자동 적용 시스템(`npm run assets`) 구현, 검토용 Markdown 생성(`npm run export:review`). 웹 브라우저 실측 완료, Android 실기기 미검증. 세부: [docs/03](03-dialogue-engine.md), [docs/06](06-sources-and-assets.md).
- 캐릭터 연구 내용·패턴·엔진·SQLite·기억은 모두 **미착수**. 커밋은 하지 않았다.

## 단계
| Phase | 내용 | 완료 조건 |
| --- | --- | --- |
| 0 초기 구축 | Git, Expo, TS, 디렉터리, 환경, 디자인 토큰, 라우팅, Cycle 1 캐릭터 5명 등록, 기준 문서, Android 기본 실행 | 앱이 Android에서 실행되고 5명 표시 |
| 1 캐릭터 연구 | 5명 자료 조사, 명칭 확정, 성격·말투·관계·시점, 리소스·출처, 데이터 구조 확정, 샘플 대화 검수 | 5명의 분석 문서·샘플 검수 완료 |
| 2 전체 UI | 홈~데이터 관리 전 화면 (샘플 데이터 허용) | 전 화면 이동·기본 동작 |
| 3 대화 콘텐츠 | 캐릭터당 500, 총 2,500 패턴 + 자동 검증 | 스키마·중복·말투 검수 통과 |
| 4 대화 엔진 | 정규화, 매칭, 조건, 문맥, 중복 방지, 실패 대응, 개인·단체, 출력 연출 | 대표 입력 매칭 확인 |
| 5 기억·저장 | SQLite, 프로필, 기록, 기억, 단체 기억, 이벤트, 약속, 백업·복원 | 재실행 후 복원 |
| 6 실기기·개선 | 실기기 설치, 레이아웃·키보드, 디자인·매칭 개선, 오프라인 전 기능 확인 | 사용자 만족 |

Phase 3·4는 병행 가능. **Cycle 1 완료** = 5명 독립 앱(APK) 완성 + 충분한 사용·개선 → 이후 Cycle 2(유노, 아우구스타, 데니아, 치사, 청초; 동일 기준, 엔진 재사용) → **v1.0**(10명, 5,000+ 패턴).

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
| 저장 | 여전히 메모리(Phase 5에서 SQLite) |
| 미구현 | 스플래시, 디자인 설정 화면, `theme.json` 파일 스키마, 기억 관리 실화면 (Phase 2 이후) |
