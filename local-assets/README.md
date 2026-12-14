# local-assets/ — 개인 이미지 리소스 (Git 제외)

**이 디렉터리의 이미지와 `manifest.json`은 Git에 포함되지 않는다** (`.gitignore`). 이 README와 `manifest.example.json`만 추적된다.
방침: [docs/06-sources-and-assets.md](../docs/06-sources-and-assets.md) 「로컬 이미지 관리 방안」.

- 여기에 둔 이미지가 저작권·이용약관상 **자동으로 허용되지 않는다.** 권리 미확인 이미지는 `manifest.json`에 `license: "unchecked"`, `distribution: "private-only"`로 기록하고 외부에 공유하지 않는다. **이미지가 들어간 APK·웹 빌드(`dist`)도 공유 금지.**
- 어시스턴트는 권리 확인이 안 된 이미지를 임의로 내려받지 않는다. 사용자가 직접 넣거나 권한이 확보된 것만 사용한다.

## 이미지 등록·갱신·삭제 방법
1. 아래 규칙대로 파일을 `local-assets/characters/{캐릭터id}/`에 복사한다. (캐릭터 id: `aemeath`, `cartethyia`, `hsin`, `lily`, `shorekeeper`)
2. `npm run assets` 실행 → 스캔 결과가 출력되고 `src/generated/localAssets.ts`가 갱신된다.
   (`npm run dev / web / android / build:web / typecheck / test`는 시작 전에 자동 실행한다.)
3. **개발 서버가 켜져 있으면**: 생성 모듈이 바뀌어 보통 자동 반영된다. 반영이 안 되면 서버를 재시작하고 `npx expo start -c`(캐시 삭제). 실제 확인한 동작은 [docs/06](../docs/06-sources-and-assets.md) 참조.
4. 삭제·이름 변경 후에는 **반드시 `npm run assets`를 먼저** 실행한다. 생성 모듈이 이미 없는 파일을 `require`하고 있으면 Metro가 번들 오류를 낸다.
5. 아무 이미지가 없어도 정상 동작한다(placeholder).

## 파일 규칙 (공통)
```text
local-assets/characters/{id}/
├── portrait.png        프로필(아바타, 정사각 권장)
├── bust.png            상반신(홈 대표·캐릭터 목록 카드·비주얼 대화, 약 0.72:1)
├── splash.png          대표 일러스트(홈 배너 뒤·캐릭터 상세의 소개 일러스트, 투명 배경 가능)
├── full-body.png       전신(투명 배경 권장). 별칭: fullbody, full_body, sprite
├── background.jpg      캐릭터 배경(비주얼 모드 뒷배경). 별칭: bg
└── expressions/
    └── {neutral|happy|smile|surprised|sad|worried|serious|embarrassed|angry|thoughtful}.png
```
- **확장자 우선순위**: `png` > `webp` > `jpg` > `jpeg` (같은 이름이 여러 개면 앞쪽만 사용, 나머지는 경고). 대소문자 무시.
- 폴더명은 소문자/숫자/하이픈. 규칙에 맞지 않는 파일은 경고 후 무시, 빈 파일(0바이트)도 무시.
- **기본 4장**(portrait·bust·full-body·splash)만 있으면 모든 화면이 채워진다. 감정별 이미지(expressions/)·배경(background)·SD 이모티콘은 **선택 사항**이며 없어도 된다(있으면 비주얼 대화에서만 쓴다).
- **적용 위치와 폴백** (위에서부터 먼저 있는 것 사용, 모두 없으면 placeholder)
  | 용도 | 폴백 순서 |
  | --- | --- |
  | 아바타(목록·채팅 프로필) | portrait → bust → full-body → splash |
  | 비주얼 대화 | 감정 이미지 → expressions/neutral → bust → full-body → portrait → splash |
  | 홈 대표 캐릭터 | bust → full-body → portrait → splash (뒤에 splash를 흐리게 깔아 배너로 사용) |
  | 캐릭터 목록 카드(3:4) | bust → portrait → full-body → splash |
  | 캐릭터 상세 | full-body → bust → portrait → splash (아래에 splash를 소개 일러스트로 표시) |
- **표시 방식**: 원본을 변환·재가공하지 않는다. 카드(3:4)만 `cover`(위쪽 기준)이고 나머지는 `contain`이라 늘어나거나 머리 장식이 잘리지 않는다.
