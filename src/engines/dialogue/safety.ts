/**
 * 위기 표현 공통 정책. 캐릭터 원작 설정과 무관하게 한 곳에서 판단하고, 번호 안내는 이 파일의 상수만 쓴다.
 * 일반적인 슬픔·피곤함·"포기하고 싶다" 정도에는 적용하지 않는다(좁은 표현만 검출). 번호는 출시 전 재확인(https://www.129.go.kr/109).
 */
export const CRISIS_HELP = '119(긴급 구조), 자살예방 상담전화 109';

const CRISIS = /(죽고\s*싶(?!지\s*않)|죽어\s*버리고\s*싶|자살|자해|목숨을?\s*끊|살고\s*싶지\s*않|살기\s*(싫|힘들어\s*죽)|사라지고\s*싶(?!지\s*않)|사라져\s*버리고\s*싶|세상을?\s*떠나고\s*싶|죽으려|죽을\s*방법)/;
const NOT_PERSONAL = /(뉴스|기사|드라마|영화|소설|캐릭터|게임에서|웃겨서|배고파|졸려서|피곤해서)/;

export function isCrisisMessage(raw: string): boolean {
  return CRISIS.test(raw) && !NOT_PERSONAL.test(raw);
}
