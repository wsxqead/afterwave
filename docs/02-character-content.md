# 02. 캐릭터 콘텐츠

가장 중요한 콘텐츠 작업. 이름·외형이 아니라 **원작에서 어떤 인물인지**를 분석한다.

## 연구 정책
- **조사 대상**: 공식 한국어/영문 이름·내부 식별자, 공식 소개·스토리, 한국어 인게임 대사, 메인·동행·개인 스토리, 공식 트레일러, 인물 관계, 세계관·주요 사건, 행동 동기, 성격·가치관, 취향·습관, 한국어 말투·표현
- **자료 우선순위**: ① 공식 한국어 게임 자료 ② 공식 영상·홈페이지 ③ 출처 명확한 게임 데이터 정리 ④ 신뢰할 팬 위키·자료집 ⑤ 팬 해석·AI 분석
- 직접 확인된 사실과 추론을 **구분**한다. 팬 해석을 공식 설정으로 단정하지 않는다. 불명확하면 **미확인**으로 기록한다.
- 원작 대사·스토리를 무단 복제하지 않고, 분석 후 **새로 작성**한다.
- 이름·영문 식별자는 확인 후 확정한다. 원작 만남 여부와 서로에 대한 지식을 구분하고, 미확인 관계는 **Afterwave 가상 교류 설정**으로 따로 관리한다.

## 분석 항목
Identity · Personality · Values · Speech Style · Emotions · Preferences · Relationships · Knowledge · Lore · Boundaries(원작 성격 붕괴 방지) · Timeline(적용 스토리 시점) · Sources(자료·검증 상태)

## 데이터 구조 (모든 캐릭터 공통 스키마)
```text
characters/{character-id}/
├── profile.json  personality.md  speech-style.md
├── relationships.json  lorebook.json  theme.json  assets.json
└── dialogues/  greetings · daily · interests · emotions · comfort
                world · relationships · follow-up · group · fallback (.json)
```
연구 자료(`research/characters/`, 서술형)와 앱 사용 데이터(`characters/`, 스키마 검증)를 구분한다. 캐릭터 디렉터리명은 공식 명칭 확인 후 확정한다. 데이터에는 분석 상태·검증 상태를 둔다(분석 전 항목을 임의로 채우지 않는다).

연구 양식·출처 태그·스키마 초안·외부 AI 자료 통합 절차는 [07-research-workflow.md](07-research-workflow.md), 타입 초안은 src/types/characterData.ts.

## 대화 패턴
캐릭터당 최소 **500개**, Cycle 1 총 2,500개, Cycle 2까지 5,000개. 입력 표현·응답 변형을 개별 패턴으로 중복 계산하지 않는다.

| 분류 | 수량 | 분류 | 수량 |
| --- | ---: | --- | ---: |
| 인사·첫 만남 | 25 | 칭찬·감사 | 30 |
| 아침·점심·저녁·취침 | 25 | 농담·장난 | 30 |
| 일상 대화 | 60 | 캐릭터 자신에 관한 질문 | 40 |
| 취미·관심사 | 35 | 원작 세계관·스토리 | 50 |
| 음식·생활 | 25 | 다른 캐릭터 이야기 | 45 |
| 감정·기분 | 40 | 관계·추억 | 25 |
| 고민 상담·위로 | 40 | 후속 대화·맞장구 | 20 |
| | | 예상 밖 질문 대응 | 10 |
| | | **합계** | **500** |

캐릭터 특성에 따라 분류·수량은 조정 가능하나 합계는 유지. 단체방 전용 패턴은 "다른 캐릭터" · "후속 대화" 항목에 포함할 수 있다.

### 패턴 데이터 단위
고유 ID, 대상 캐릭터, 분류, 사용자 의도, 입력 표현 예시, 키워드/제외 키워드, 적용·문맥 조건, 응답 후보, 감정·표정, 후속 주제, 기억 저장 조건, 상태 변경, 개인/단체 적용 여부, 관련 원작 자료, 검수 상태.
예: '피곤해', '오늘 너무 지친다', '힘든 하루였어' → 같은 의도의 입력 표현 1패턴.

## 작성 원칙
성격·가치관 반영 · 말투 구분 · 모든 캐릭터가 같은 방식으로 위로하지 않기 · 항상 동의하지 않기 · 표현·행동 반복 금지 · 원작에 없는 습관 추가 금지 · 사용자 행동·감정·대사 대신 쓰지 않기 · 무조건적 호감·관계 발전 강제 금지 · 모르는 정보를 아는 척하지 않기 · 후속 반응 고려 · 답변 반복 줄이기 · 원작 대사 복제 대신 새 대사.

## 검수
500개를 한꺼번에 만든 뒤 검수하지 않는다. **캐릭터별 소규모 샘플 → 말투·성격 확인 → 확장** 순서.
- 자동: JSON/스키마, 중복 ID·대사, 캐릭터 이름 혼용, 변수·템플릿 오류, 후속 연결, 대표 입력의 매칭 확인, 매칭 실패·오매칭
- 수동: 원작 설정 위반, 말투 일관성, 사용자의 직접 대화 검증
- 필요 시 ChatGPT/Claude/Gemini로 교차 검토 (개발 단계에서만)

## 현재 코드의 캐릭터 레지스트리
`src/features/characters/data.ts`: `id, nameKo, nameEn, element, releaseCycle(1|2), availability(active|planned), researchStatus(pending|researching|verified), verification(unconfirmed|search-summary|verified), summary(null), image`.
- Cycle 1 5명은 `active`, Cycle 2 5명은 `planned`로 데이터만 보존한다. Cycle 2 활성화는 `availability`/`releaseCycle` 변경으로 한다.
- 모든 캐릭터가 `researchStatus: 'pending'`이며 성격·말투 등은 비어 있다.
