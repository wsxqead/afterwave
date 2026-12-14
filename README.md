# Afterwave (애프터웨이브)

> Beyond the wave, we meet again. — 파동 너머, 다시 만나는 우리.

명조: 워더링 웨이브 캐릭터와 한국어로 개인·단체 대화를 즐기는 **비공식 개인용 팬 프로젝트**입니다. 상업 서비스가 아니며 스토어 출시 계획이 없습니다.

## 방향
v1.0까지 **AI·서버 없는 완전 오프라인 앱**을 목표로 합니다. 원작 분석에 기반해 직접 작성한 대화 패턴과 자체 대화 엔진으로 동작하고, 대화 기록과 기억은 기기 안에 저장합니다. (AI 도입은 v1.0 이후 별도 검토)

## 지원 캐릭터 계획
| Cycle | 캐릭터 | 상태 |
| --- | --- | --- |
| 1 (v0.5) | 에이메스, 카르티시아, 여우의 별자리, 릴리, 파수인 | 이름 조사만 완료, 원작 연구·대화 패턴 미착수 |
| 2 (v1.0) | 유노, 아우구스타, 데니아, 치사, 청초 | 계획 |

## 주요 기능 (목표)
개인·단체 대화, 메신저/비주얼 모드, 캐릭터별 테마, 기억 관리, 시간대별 인사, 백업·복원.

## 현재 개발 상태 (v0.0.1, Phase 0)
- **코드 재정비 완료**: 단일 Expo 앱 구조(서버·workspaces 제거). 홈·캐릭터·대화·설정 탭, 개인/단체 Mock 대화, 메신저/비주얼 모드 화면이 있습니다.
- **Cycle 1 캐릭터 5명만 활성**, Cycle 2 캐릭터 5명은 데이터만 보존(`planned`)되며 앱에서 이용할 수 없습니다.
- 대화 응답은 **Mock**(원작 재현 아님)이고, 대화·설정은 이 기기에 영구 저장됩니다(Android SQLite / 웹 IndexedDB, [docs/04](docs/04-memory-and-data.md)). 캐릭터는 아직 대화 내용을 기억하지 않습니다(기억 시스템은 Phase 4).
- **웹 실행 확인 완료(PC 브라우저)**, **Android 실행 검증 미완료**: Android 번들 생성과 개발 서버 기동까지만 확인했고, 휴대폰(Expo Go) 실행은 확인 전입니다. 자세한 상태는 [docs/05-development-roadmap.md](docs/05-development-roadmap.md).

## 구조
```
app/        Expo Router 화면 ((tabs), characters, chats, groups, settings, profile, memories)
src/        components · features · engines · stores · theme · types · utils
characters/ 캐릭터별 앱 데이터 (추후)   research/ 원작 연구 자료 (추후)
assets/  tests/  scripts/  docs/
```

## 실행
Node 20+ 와 npm 필요. 최종 사용 환경은 Android이고, 개발·디자인 확인은 PC 브라우저(웹)로도 할 수 있습니다. 같은 Expo 프로젝트 하나로 둘 다 실행합니다.
```bash
npm install
npm run web          # PC 브라우저 (http://localhost:8081 — 브라우저가 열리지 않으면 직접 접속)
npm run dev          # Expo 개발 서버 (QR → 휴대폰 Expo Go, 또는 터미널에서 w = 웹)
npm run android      # Android 실행 (Android SDK/에뮬레이터 필요 — 현재 PC에는 없음)
npm run build:web    # 웹 번들 생성 → dist/ (gitignore 대상, 로컬 확인용)
npm run typecheck && npm run lint && npm test
```
- 웹에서는 모바일 레이아웃을 최대 520px 폭으로 가운데 표시합니다(별도 PC UI 없음).
- 웹 확인 결과는 Android 실기기 확인을 대신하지 않습니다.
- 웹 외부 배포·클라우드 호스팅은 하지 않습니다 (`dist/`는 로컬 확인용).

## 문서
[00 개요](docs/00-project-overview.md) · [01 앱 디자인](docs/01-app-design.md) · [02 캐릭터 콘텐츠](docs/02-character-content.md) · [03 대화 엔진](docs/03-dialogue-engine.md) · [04 기억과 데이터](docs/04-memory-and-data.md) · [05 로드맵](docs/05-development-roadmap.md) · [06 출처와 에셋](docs/06-sources-and-assets.md)

원작의 권리는 각 권리자에게 있으며, 이용 조건이 확인되지 않은 이미지는 사용하지 않습니다.
