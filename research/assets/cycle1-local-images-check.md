# Cycle 1 로컬 이미지 20장 검사 기록 (Phase 1-6)

> 사용자가 직접 제공한 개인 리소스를 `local-assets/characters/`에 둔 것을 검사한 결과다. **이용 권한이 공식적으로 확인된 것으로 간주하지 않는다.** 이미지는 Git·배포물에 포함하지 않는다(`.gitignore`). 이 문서에는 이미지 자체가 아니라 파일 정보만 기록한다.

## 검사 항목과 결과
- 경로: `I:\projects\afterwave\local-assets\characters\{aemeath,cartethyia,hsin,lily,shorekeeper}\` — **폴더 중첩 없음**(압축 해제로 `local-assets/local-assets/` 등이 생기지 않음), 캐릭터 5명 × 4장 = **20장 모두 존재**.
- 형식: 20장 모두 WebP(RIFF/WEBP 헤더 정상, RIFF 크기 = 파일 크기 → 손상·잘림 없음). 투명 채널(알파) **20장 모두 있음**.
- 캐릭터 매핑: 폴더명 = 앱 캐릭터 id(aemeath·cartethyia·hsin(여우의 별자리)·lily·shorekeeper). 육안으로 에이메스(분홍 머리 하늘색 장식)·릴리(보라-분홍 머리, 백합)·카르티시아·여우의 별자리·파수인(푸른 머리)이 폴더와 일치하는 것을 앱 화면(목록·상세)에서 확인했다.
- 특이 비율: lily/full-body 1.008(가로로 넓은 전신, 여백 큼), lily/splash 1.147, hsin/splash 2046×2046. 비율을 강제하지 않고 contain으로 표시한다. splash는 중앙 일러스트 주변에 투명 영역이 넓은 구도형 이미지다(에이메스 splash는 글리치 효과가 있는 합성 일러스트).

| 캐릭터 | 종류 | 해상도 | 가로/세로 | 투명 채널 | 크기 |
| --- | --- | --- | ---: | --- | ---: |
| aemeath | bust | 696×960 | 0.725 | 있음 | 126 KB |
| aemeath | full-body | 1310×2048 | 0.640 | 있음 | 310 KB |
| aemeath | portrait | 256×256 | 1.000 | 있음 | 29 KB |
| aemeath | splash | 2048×2048 | 1.000 | 있음 | 900 KB |
| cartethyia | bust | 760×1048 | 0.725 | 있음 | 626 KB |
| cartethyia | full-body | 1200×1743 | 0.688 | 있음 | 302 KB |
| cartethyia | portrait | 256×256 | 1.000 | 있음 | 30 KB |
| cartethyia | splash | 2048×2048 | 1.000 | 있음 | 561 KB |
| hsin | bust | 900×1241 | 0.725 | 있음 | 679 KB |
| hsin | full-body | 1440×2016 | 0.714 | 있음 | 341 KB |
| hsin | portrait | 256×256 | 1.000 | 있음 | 33 KB |
| hsin | splash | 2046×2046 | 1.000 | 있음 | 987 KB |
| lily | bust | 800×1103 | 0.725 | 있음 | 773 KB |
| lily | full-body | 2048×2032 | 1.008 | 있음 | 422 KB |
| lily | portrait | 256×256 | 1.000 | 있음 | 36 KB |
| lily | splash | 2046×1784 | 1.147 | 있음 | 667 KB |
| shorekeeper | bust | 740×1020 | 0.725 | 있음 | 477 KB |
| shorekeeper | full-body | 1040×1675 | 0.621 | 있음 | 225 KB |
| shorekeeper | portrait | 256×256 | 1.000 | 있음 | 29 KB |
| shorekeeper | splash | 2048×2048 | 1.000 | 있음 | 1194 KB |

## 출처·권리 기록
- 제공자: 사용자(직접 제공). 출처 URL·권리자·라이선스: **미확인**(`local-assets/manifest.json`에 `license: unchecked`, `distribution: private-only`로 기록, 이 파일도 Git 제외).
- 이미지가 들어간 웹 빌드(`dist`)·APK는 공유하지 않는다.

## 적용 정책(요약)
- 기본 이미지는 캐릭터당 4장(portrait·bust·full-body·splash). 감정별 이미지·배경·SD 이모티콘은 선택 사항이며 이번에 적용하지 않았다(에이메스의 AI 생성 감정 이미지 10종도 적용하지 않음). 기존 감정 처리·전환 기능은 제거하지 않았다.
- 용도별 폴백·표시 방식은 [local-assets/README.md](../../local-assets/README.md)와 [docs/06](../../docs/06-sources-and-assets.md) 참조.
