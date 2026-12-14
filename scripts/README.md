# scripts/

개발용 스크립트 (의존 패키지 없이 Node만 사용).

| 스크립트               | npm                                    | 설명                                                                                                                                                                                       |
| ---------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `gen-local-assets.mjs` | `npm run assets`                       | `local-assets/`를 스캔해 `src/generated/localAssets.ts`(Git 제외) 생성. dev/web/android/build:web/typecheck/test 전에 자동 실행. 규칙: [local-assets/README.md](../local-assets/README.md) |
| `export-review.mjs`    | `npm run export:review` (`-- --check`) | 대화 패턴 JSON → 검토용 Markdown(`*.review.md`) 생성/최신 여부 확인                                                                                                                        |

패턴 데이터 검증은 현재 Vitest(`tests/aemeathDraft.test.ts`)로 수행한다. 캐릭터가 늘면 공통 검증 스크립트로 옮긴다.
