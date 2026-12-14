# characters/

캐릭터별 **앱 사용 데이터**(스키마 검증 대상)의 위치. 서술형 연구 자료는 [research/](../research/README.md).

- `_template/` — 새 캐릭터 시작용 골격 (`profile.json` 빈 값, `dialogues/_pattern.example.json` 형식 예시). 앱이 읽지 않는다.
- `{id}/` — 연구 문서가 검수된 뒤에만 `_template/`을 복사해 만든다. **연구 전 캐릭터의 디렉터리를 미리 만들지 않는다.**
- 스키마(초안): [src/types/characterData.ts](../src/types/characterData.ts), 설명: [docs/07-research-workflow.md](../docs/07-research-workflow.md)

현재 캐릭터 등록 정보(이름·속성·활성화 상태)는 `src/features/characters/data.ts`에 있으며 원작 성격·말투는 비어 있다.
