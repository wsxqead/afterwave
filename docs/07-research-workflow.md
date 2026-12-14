# 07. 캐릭터 연구 작업 방식 (Phase 1)

상태: **양식·스키마 초안만 준비됨.** 어떤 캐릭터도 조사되지 않았다. 스키마는 초안이며 에이메스 샘플 검수 후 확정한다.

## 구조
| 위치 | 용도 |
| --- | --- |
| `research/_templates/character-research.md` | 연구 문서 양식 (이름·정체성·스토리·성격·가치관·말투/호칭·감정·취향·관계·Knowledge·시점·붕괴 방지·리소스·출처) |
| `research/_templates/external-import.md` | 외부 AI 조사 결과 보관 양식 |
| `research/characters/{id}/research.md` | Cycle 1 5명 빈 양식 (aemeath, cartethyia, hsin, lily, shorekeeper) |
| `research/inbox/` | ChatGPT/Gemini/Claude 원자료 (검증 전) |
| `characters/_template/` | 앱 데이터 골격 (`profile.json`, 패턴 형식 예시) |
| `src/types/characterData.ts` | 스키마 초안 (TypeScript, 앱 미사용) |

`lily`·`hsin` 등 id는 임시다. 이름 확정 후 디렉터리명을 바꾼다.

## 출처 태그 (사실 구분)
`[공식]` 공식 한국어 자료·인게임 직접 확인 · `[자료]` 출처 명확한 정리/위키(재확인 필요) · `[팬]` 팬 해석 · `[AI]` AI 추론 · `[가상]` Afterwave 가상 교류 설정 · `[미확인]` 확인 못함.
- 앱 데이터에 쓸 수 있는 것은 `[공식]`뿐이며, `[자료]`는 공식 재확인 후, `[팬]`·`[AI]`는 단정 없이 참고만 한다.
- 확인 못한 명칭·설정은 비워 두고 `[미확인]`으로 둔다. 연구 문서와 데이터 모두 `null`이 기본값이다(`Sourced<T>`).
- 원작 대사·스토리 원문을 옮기지 않는다 (요약·새 문장).

## 활용 등급 (Phase 1-2 정책 변경)
**공식 확인 여부**와 **콘텐츠 제작 활용 가능 여부**를 분리한다. 개인 취미·비상업 프로젝트이므로 공식 원문이 없어도 제작을 멈추지 않는다. 출처 태그(공식/자료/팬/AI/가상/미확인)는 그대로 유지한다.

| 등급 | 조건 | 제작 활용 |
| --- | --- | --- |
| **A** | 공식 원문 직접 확인, 또는 서로 독립된 2개 이상 출처의 **본문을 직접 확인**해 일치 | 제작 근거로 사용 |
| **B** | 신뢰할 만한 단일 자료(위키·자료집·기사)의 **본문을 직접 확인**, 또는 여러 출처 일치하나 일부는 요약 경유 | **잠정 근거**로 사용. 공식 자료 확인 시 수정 |
| **C** | 검색 요약·도구 요약만 확인, 단일 출처, 출처 간 불일치, 발화자·맥락 불명확 | 단정 금지. 사용하려면 [AI 추정] 표기 후 검수에서 사용자 승인 |
| **X** | 접근 실패·미조사 | 사용 금지 (`[미확인]`) |

별도로 **자료별 접근 상태**(본문 직접 확인 / 검색 요약만 / 제목만 / 접근 실패)를 연구 문서 출처표에 적는다. **캐릭터 연구 상태**(`researchStatus`)와 **개별 자료·항목의 검증 상태**는 독립적으로 관리한다 (연구가 진행 중이어도 항목은 B/C일 수 있다).
불확실한 내용은 대사·설정에서 단정하지 않는다.

## 조사 → 데이터 흐름
1. 출처 수집 → `research.md` §14 출처 표에 ID 부여
2. 항목별 작성(태그 필수). 외부 AI 결과는 `inbox/`에 원문 보관 후 출처를 직접 열어 확인한 것만 옮긴다.
3. 사용자와 시점(`storyCutoff`)·말투 방향 합의 → 필요 시 `[가상]` 교류 설정 분리 기록
4. `characters/{id}/profile.json` 등으로 변환 (`_template/` 복사)
5. **대표 샘플(소량)** 작성 → 사용자 말투·재현도 검수 → 승인 후에만 확장 (`review`: draft → sample-reviewed → approved)

패턴 제작 기준은 **에이메스를 먼저** 검증한다. 나머지 4명은 같은 양식으로 조사만 병행하며, 500개/2,500개 일괄 생성은 하지 않는다.

## ChatGPT · Gemini · Claude 간 자료 공유
Git 저장소의 파일이 유일한 기준(source of truth)이다. AI끼리 직접 연동하지 않는다.
1. **보내기**: 해당 캐릭터의 `research.md`(또는 양식 템플릿)와 `docs/02-character-content.md`의 연구 정책을 복사해 외부 AI에 붙여 넣고, "출처 URL과 확인 여부를 항목마다 표기, 모르면 미확인"이라고 요청한다.
2. **받기**: 응답 전문을 `research/inbox/YYYY-MM-DD_{id}_{ai}.md`에 `external-import.md` 양식으로 저장 (수정 금지).
3. **검증**: AI가 준 출처를 사람이 열어 확인 → 확인된 것만 `research.md`로 옮기며 태그(`[공식]`/`[자료]`)와 출처 ID를 붙인다. 미확인은 `[AI]` 또는 `[미확인]`.
4. **패턴 초안**: JSON으로 받으면 `research/inbox/patterns/`에 두고, `DialoguePattern` 형식 검증·검수 후에만 `characters/{id}/dialogues/`로 이동.
5. 개인 대화·기억·개인정보는 외부 AI에 보내지 않는다.

## 다음 작업 (사용자 합의 후)
1. 5명의 공식 한국어·영문 명칭 재확인 (특히 릴리, 여우의 별자리) → `docs/06` 및 `data.ts` 갱신
2. 에이메스 연구 문서 작성 (출처 수집부터) — 사용자가 가진 ChatGPT/Gemini 자료는 `inbox/`에 투입
3. 시점(`storyCutoff`) 결정
4. 에이메스 대표 샘플 대화(인사·위로·농담·원작 질문 등 소량) → 말투 검수
5. 검수 결과로 스키마 확정 후 나머지 4명 연구 → Phase 3 검증 스크립트(`scripts/`)

## 개발 순서 조정 (Phase 1-3)
연구 → 콘텐츠 → 앱 적용 → 사용자 검증을 **병행**한다. Cycle 1 내부 순서: 에이메스 연구 → 대표 패턴 → 이미지 적용 시스템 → 초기 오프라인 엔진 → 에이메스 앱 적용 → 디자인·대화 품질 검증 → 에이메스 500개 확장 → 나머지 4명 동일 방식 → 공통 기능·단체 대화 → Cycle 1 완성. 기존 Phase 표(docs/05)는 현황·완료 기준으로 유지하며 순서 제약으로 쓰지 않는다.

## 검토용 Markdown (패턴 공유)
JSON이 원본이다. 검토용 문서는 `npm run export:review`로 생성한다. 현재 앱에 연결된 원본은 `draft-500.json`(500개)이며, `draft-30.json`(Phase 1-3)·`draft-100.json`(Phase 1-4)·`draft-250.json`(Phase 1-5)는 **고정 기준본**(수정 금지, 변경 목록 생성용)이다. 최신 검토 자료: [draft-500.review.md](../characters/aemeath/dialogues/draft-500.review.md)(전체) · [draft-500.new.md](../characters/aemeath/dialogues/draft-500.new.md)(신규 250개) · [draft-500.changes.md](../characters/aemeath/dialogues/draft-500.changes.md)(수정한 기존 6개) · [draft-500.uncertain.md](../characters/aemeath/dialogues/draft-500.uncertain.md)(재현도 불확실 250개). 이전 단계: [draft-250.review.md](../characters/aemeath/dialogues/draft-250.review.md)(전체) · [draft-250.new.md](../characters/aemeath/dialogues/draft-250.new.md)(신규 150개, 500개 분류 대응표 포함) · [draft-250.changes.md](../characters/aemeath/dialogues/draft-250.changes.md)(변경한 기존 대사) · [draft-250.uncertain.md](../characters/aemeath/dialogues/draft-250.uncertain.md)(재현도 불확실). 이전 단계: [draft-100.review.md](../characters/aemeath/dialogues/draft-100.review.md)(전체) · [draft-100.new.md](../characters/aemeath/dialogues/draft-100.new.md)(신규 70개) · [draft-100.changes.md](../characters/aemeath/dialogues/draft-100.changes.md)(변경한 기존 대사) · [draft-100.uncertain.md](../characters/aemeath/dialogues/draft-100.uncertain.md)(재현도 불확실). 최신 여부는 `npm run export:review -- --check`. ChatGPT·Gemini에는 이 Markdown을 붙여 넣어 검토시키고, 의견은 `research/inbox/`에 보관한 뒤 JSON에 반영한다(Markdown 직접 수정 금지).
