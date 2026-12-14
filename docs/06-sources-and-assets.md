# 06. 출처와 에셋

조사일: 2026-12-14 (Phase 0 사전 조사). 상태 `search-summary` = 공개 목록/검색 요약으로 이름·속성을 확인(공식 자료 재검증 필요), `unconfirmed` = 근거 불충분, `verified` = 공식 자료 확인. **성격·말투·설정은 미조사**이며 어느 캐릭터도 분석 완료가 아니다.

## 캐릭터 명칭 현황
| Cycle | id(안) | 한국어 | 영문 | 속성 | 상태 | 근거 / 비고 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | aemeath | 에이메스 | Aemeath | 용융 | search-summary | wiki.gg 목록 |
| 1 | cartethyia | 카르티시아 | Cartethyia | 기류 | search-summary | wiki.gg, 인벤 |
| 1 | hsin | 여우의 별자리 | Hsin the Moon Fox (心月狐) | 전도 | search-summary | 한국 공식 앱스토어 소개 등(검색 요약) |
| 1 | lily | 릴리 | Lily | 회절 | **unconfirmed** (영문명 미확정) | 목록 기반 추정, **공식 확인 필요** |
| 1 | shorekeeper | 파수인 | Shorekeeper | 회절 | search-summary | wiki.gg, 인벤 |
| 2 | iuno | 유노 | Iuno | 기류 | search-summary | wiki.gg, 인벤 |
| 2 | augusta | 아우구스타 | Augusta | 전도 | search-summary | wiki.gg, 인벤 |
| 2 | denia | 데니아 | Denia | 용융 | search-summary | wiki.gg |
| 2 | chisa | 치사 | Chisa | 인멸 | search-summary | wiki.gg, 인벤 |
| 2 | qingxiao | 청초 | Qingxiao (清宵) | 기류 | search-summary | Fandom 다국어 표, 한국 Steam 3.6 공지(검색 요약) |

## 한계
- 나무위키·Fandom 본문은 접근이 막혀(403/402) 직접 열람하지 못했고, 일부는 **검색 요약에 의존**했다. Phase 1에서 공식 사이트·인게임 자료로 재검증한다.
- 속성은 일부 위키 아이콘 기준. 무기·세력·성우 등은 미기록.
- 속성 색상은 Afterwave 자체 디자인이며 공식 UI 복제가 아니다.

## 이미지
- **확보 0장.** 이용 조건을 확인한 리소스가 없어 모두 placeholder(속성 색 그라데이션 + 첫 글자).
- 이미지 추가 시 이 문서에 출처 URL, 구분(공식/팬아트/기타), 이용 조건, 확인일을 기록한다. 조건 미확인 리소스는 수집·공개 저장소 배포 금지.

## 참고 자료 (명칭 조사)
- 인벤 팟벤 공명자 DB: https://party.inven.co.kr/db/ww_chara
- Wuthering Waves Wiki: https://wutheringwaves.wiki.gg/wiki/Resonators
- Fandom Resonator/List: https://wutheringwaves.fandom.com/wiki/Resonator/List
- 명조 한국 공식 3.7 업데이트: https://wutheringwaves.kurogames.com/kr/main/news/detail/5572
(Phase 1에서 공식 한국어 자료를 최우선으로 추가한다.)

## 코드 반영
`src/features/characters/data.ts`가 위 표의 구현이다. 릴리는 `verification: 'unconfirmed'`이며 UI에서 영문명 옆에 "(미확정)"을 표시한다. `lily`는 내부 임시 식별자로, 공식 확인 후 확정·변경한다.
