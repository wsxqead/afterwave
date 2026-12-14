# scripts/

개발용 스크립트 (의존 패키지 없이 Node만 사용).

| 스크립트               | npm                                    | 설명                                                                                                                                                                                       |
| ---------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `gen-local-assets.mjs` | `npm run assets`                       | `local-assets/`를 스캔해 `src/generated/localAssets.ts`(Git 제외) 생성. dev/web/android/build:web/typecheck/test 전에 자동 실행. 규칙: [local-assets/README.md](../local-assets/README.md) |
| `measure-art.mjs`      | `node scripts/measure-art.mjs`          | local-assets 이미지의 투명 여백을 제외한 캐릭터 영역을 측정해 `src/features/assets/artMeta.ts` 생성(headless Chrome/Edge 필요, 원본 수정 없음) |
| `export-review.mjs`    | `npm run export:review` (`-- --check`) | 대화 패턴 JSON → 검토용 Markdown(`draft-500.review/new/changes/uncertain.md`, 이전 단계 `draft-250.*`·`draft-100.*`, `draft-30.review.md`) 생성/최신 여부 확인                                                                                                                        |

패턴 데이터 검증은 현재 Vitest(`tests/aemeathDraft.test.ts`[기준본 30개], `tests/aemeath100.test.ts`[기준본 100개], `tests/aemeath250.test.ts`[기준본 250개], `tests/aemeath500.test.ts`[500개·예시 자체 검증·엔진 개선], `tests/stagingCheck.test.ts`[작성 중 패턴 검사, STAGING_FILES], `tests/finalEval.test.ts`[최종 평가 실행기, FINAL_EVAL], `tests/aemeathHoldout.test.ts`[예시와 분리한 검증 입력], `tests/aemeathScenarios.test.ts`[연속 대화])로 수행한다. 캐릭터가 늘면 공통 검증 스크립트로 옮긴다.
