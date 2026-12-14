# 06. 출처와 에셋

조사일: 2026-12-14 (Phase 0 사전 조사). 상태 `search-summary` = 공개 목록/검색 요약으로 이름·속성을 확인(공식 자료 재검증 필요), `unconfirmed` = 근거 불충분, `verified` = 공식 자료 확인. **성격·말투·설정은 미조사**이며 어느 캐릭터도 분석 완료가 아니다.

## 캐릭터 명칭 현황
| Cycle | id(안) | 한국어 | 영문 | 속성 | 상태 | 근거 / 비고 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | aemeath | 에이메스 | Aemeath | 용융 | search-summary | wiki.gg 목록 |
| 1 | cartethyia | 카르티시아 | Cartethyia | 기류 | search-summary | wiki.gg, 인벤 |
| 1 | hsin | 여우의 별자리 | Hsin (心, 칭호 The Moon Fox) | 전도 | search-summary | 위키: 플레이어블 영문명 Hsin. "Hsin the Moon Fox"는 원형 센티넬(어머니). 한국어는 위키가 "여우의별자리"(붙여쓰기)로 표기, 한국 매체·공지는 "여우의 별자리" |
| 1 | lily | 릴리 | Lily (莉莉 / リリー) | 회절 | search-summary | 위키 + 한국 공식 3.8 공지 검색 요약(5성 회절·권총). 공식 원문 미열람 |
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

## Phase 1-1 재확인 결과 (2026-12-14)
공식 한국어 홈페이지(wutheringwaves.kurogames.com/kr)는 본문이 스크립트 렌더링이라 **제목만 읽힘**, 나무위키·아카라이브·Fandom은 403/402로 접근 불가. 따라서 아래는 위키(wiki.gg, CC BY-SA)·인벤 전재 공지·언론 기사·검색 요약 기반이며 **verified로 승격하지 않았다**.

| 캐릭터 | 한/영/중/일 | 속성·무기·희귀도 | 소속·출신 | 출시 | 한국어 성우 | 비고 |
| --- | --- | --- | --- | --- | --- | --- |
| 에이메스 | 에이메스 / Aemeath / 爱弥斯 / エイメス | 용융·직검·5성 | 스타토치 아카데미, 로야 부족 / 라하이 로이 | 3.1 (2026-02-05) | 김하루 | 별칭 Fleet Snowfluff, 전자 유령. 공식 공지 전재(인벤)로 속성·무기 교차 확인 |
| 카르티시아 | 카르티시아 / Cartethyia / 卡提希娅 / カルテジア | 기류·직검·5성 | 리나시타, 라군나 소속 | 2.4 (2025-06-12) | 배하경 | 위키 일본어 표기는 재확인 필요 |
| 여우의 별자리 | 여우의 별자리 / Hsin / 心 / 心 | 전도·증폭기·5성 | 황룡, 몽주 수호신(센티넬) | 3.7 (2026-09-30) | 소연 | 한국 공식 3.7 공지 검색 요약이 속성·무기·"최초의 플레이어블 수호신" 확인 |
| 릴리 | 릴리 / Lily / 莉莉 / リリー | 회절·권총·5성 | 신 연방, 영혼 열차 | 3.8 (2026-11-12) | 김이안 | 본명 Lily Grace(위키). 위키 본문 내 출시일 서술 불일치 |
| 파수인 | 파수인 / Shorekeeper / 守岸人 / ショアキーパー | 회절·증폭기·5성 | 검은 해안 | 1.3 (2024-09-29) | 김보나 | 칭호 "Second Instance" |

**카르티시아(Phase 5-1)**: 출처 S01~S09와 접근 실패 목록은 [research.md §14](../research/characters/cartethyia/research.md). 공식 원문 확인 0건, 위키(wiki.gg)·나무위키 미러는 도구 요약 경유. 이미지 4장은 기존 사용자 제공본을 그대로 사용(권리 미확인, Git 제외).

**여우의 별자리(Phase 5-2)**: 출처 S01~S08과 접근 실패 목록은 [research.md §14](../research/characters/hsin/research.md). wiki.gg 5페이지는 독립 근거 1개로 센다. 공식 원문 0건, namu.wiki(403)·fandom(402)·쿠로 공식 사이트(본문 없음) 접근 실패. 이미지 4장은 기존 사용자 제공본.

**릴리(Phase 5-3)·파수인(Phase 5-4)**: 출처 S01~S07 / S01~S06과 접근 실패 목록은 각 research.md §14. wiki.gg 페이지들은 독립 근거 1개로 센다. 공식 원문 0건, namu.wiki·쿠로 공식 사이트·인게임 미접근. 파수인 영문 보이스(S04)는 이번에 접근하지 않음. 이미지는 기존 사용자 제공본.

**미확인**: 모든 항목의 공식 원문 대조, 공식 영상·소개 페이지 URL(캐릭터별), 카르티시아·파수인의 한국어 공식 소개문, 일본어·중국어 표기의 공식성. 캐릭터 연구 상세는 research/characters/, 이미지 조사는 [research/assets/image-survey.md](../research/assets/image-survey.md).

### 이전 기록 정정
- hsin 영문명: "Hsin the Moon Fox" → **"Hsin"** (플레이어블). 센티넬 원형 이름과 혼동 방지.
- lily: 영문명 미확정 → 위키·공지 요약 일치로 **search-summary**로 상향(공식 원문 미확인).

## 로컬 이미지 관리 (Phase 1-3 구현: 생성 모듈 방식 채택)
이미지 이용 조건 확인과 앱 개발을 **분리**한다. 이미지가 없어도 디자인·콘텐츠 개발은 placeholder로 계속 진행한다.

**원칙**
- 소스코드와 개인 리소스 분리: `local-assets/`(Git 제외, [README](../local-assets/README.md)). 구조·파일명 규칙·manifest 형식은 거기에 정의.
- 로컬 사용이 저작권·약관상 자동 허용된다고 가정하지 않는다. 항목마다 `origin / rightsHolder / sourceUrl / license / distribution`을 manifest에 기록한다 (`AssetRecord` 초안과 대응).
- 권리 미확인 이미지는 어시스턴트가 임의로 내려받지 않고, 대량 다운로드·가공은 하지 않는다.
- 권리 미확인(`unchecked`) 리소스가 들어간 **APK·웹 빌드(`dist`)는 외부에 공유하지 않는다** (번들에 포함되기 때문).
- 이미지가 없으면 항상 placeholder.

**Expo 정적 에셋 제약 (일반 지식, 이 프로젝트에서 아직 검증하지 않음)**
- Metro는 `require('./path.png')`를 **빌드 시점의 정적 문자열**로 해석한다. 런타임에 캐릭터 id로 경로를 조합하는 동적 `require`는 번들되지 않는다.
- 파일이 없는 `require`는 번들 오류가 된다 → "있으면 쓰고 없으면 placeholder"를 `require`만으로 구현할 수 없다.
- 웹·Android 모두 `expo-image`의 `source`에 `require` 결과(number) 또는 `{ uri }`를 줄 수 있어 UI 컴포넌트는 한 가지 참조 타입(예: `ImageSourcePropType | null`)만 다루면 된다.

**후보 구조 (구현은 별도 승인 후)**
1. **생성 모듈 방식(권장 후보, 패키지 추가 없음)**: `scripts/`의 작은 스크립트가 `local-assets/manifest.json`을 읽어 `src/generated/localAssets.ts`(Git 제외)를 생성한다. 파일이 있는 항목만 정적 `require`로 나열하고, 없으면 빈 맵을 내보낸다. `npm run web/dev` 전에 자동 실행. 컴포넌트는 `getCharacterImage(id, kind) ?? null` → placeholder. 웹·Android 공통 동작. 단점: 이미지를 바꾸면 번들 재생성 필요, 빌드물에 이미지가 포함됨.
2. **런타임 가져오기 방식**: 사용자가 앱 안에서 이미지를 선택해 앱 저장소에 보관(Android) / 브라우저 저장소(웹). 번들과 무관하고 배포물에 이미지가 들어가지 않으나 `expo-image-picker`·`expo-file-system` 등 패키지가 필요하고 웹·Android 구현이 갈린다 → 패키지 승인 필요, 현재는 보류.
3. 현재 `Character.image`(`status: placeholder|licensed`, `uri`, `source`)와 `CharacterTheme.imageRef/emotionImages`는 그대로 두고, 위 모듈이 `uri` 자리를 채우는 어댑터가 되도록 한다.

**다음 결정 사항**: 1번 방식 채택 여부, 첫 번째로 넣을 리소스(사용자 제공 에이메스 이미지 등)와 그 권리 기록.

### 구현 결과 (Phase 1-3)
- `scripts/gen-local-assets.mjs`(`npm run assets`)가 `local-assets/characters/{id}/`를 스캔해 `src/generated/localAssets.ts`(Git 제외)를 만든다. 이미지가 없어도 빈 맵을 항상 생성한다. 규칙·사용법: [local-assets/README.md](../local-assets/README.md).
- `dev/start/web/android/build:web/typecheck/test` 실행 전에 자동 실행(`pre*` 훅). 깨끗한 환경(생성 모듈·이미지 없음)에서 typecheck/lint/test/웹·Android 번들 export 성공 확인.
- 적용: 홈 대표, 캐릭터 목록·상세, 개인/단체 프로필(아바타), 비주얼 모드(감정별 이미지·배경). 폴백은 Phase 1-6에서 **용도별로 구분**: 아바타 portrait → bust → full-body → splash / 비주얼 대화 감정 → neutral → bust → full-body → portrait → splash / 홈 대표 bust → full-body → portrait → splash(뒤에 splash) / 목록 카드 bust → portrait → full-body → splash / 상세 full-body → bust → portrait → splash(아래에 splash 소개). 모두 없으면 placeholder.
- **Phase 2**: 이미지는 그대로 두고 `scripts/measure-art.mjs`가 투명 여백을 제외한 캐릭터 영역을 측정해 `src/features/assets/artMeta.ts`(숫자만, Git 추적)를 만든다. 표시용 계산만 하며 원본은 수정하지 않는다. 이미지를 바꾸면 다시 실행한다.
- **Phase 1-6: Cycle 1 이미지 20장(5명 × portrait·bust·full-body·splash, WebP·투명 채널)을 사용자가 직접 제공해 `local-assets/`에 적용.** 출처·이용 조건 **미확인**(공식 권한 확인으로 간주하지 않음, `license: unchecked`·`private-only`). 기본 4장이 표준이며 감정 이미지·배경·SD 이모티콘은 선택 사항(에이메스의 AI 생성 감정 이미지 10종은 적용하지 않음). 검사 기록: [research/assets/cycle1-local-images-check.md](../research/assets/cycle1-local-images-check.md). 이미지가 든 웹 `dist`·APK는 공유하지 않는다.
- **Metro 동작(실측, 웹 개발 서버)**: ① 이미지 추가 후 `npm run assets` → 서버 재시작·캐시 삭제 없이 자동 반영(리로드 없이도 갱신됨). ② 일부/전체 삭제 후 `npm run assets` → 정상, 전부 삭제 시 placeholder. ③ **파일만 지우고 `npm run assets`를 안 하면** 생성 모듈이 없는 파일을 `require`해 번들 오류(`Unable to resolve module`) → `npm run assets` 후 복구됨. Android 개발 서버에서는 실측하지 않았다(번들 export만 확인).
- 이미지가 들어간 번들(웹 `dist`, APK)에는 이미지가 포함되므로 권리 미확인 이미지가 있는 빌드는 공유하지 않는다.
- 테스트용 이미지는 직접 만든 단색 PNG였으며 확인 후 삭제했다. 원작 이미지는 받지 않았다.
