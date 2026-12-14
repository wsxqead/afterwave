/**
 * 이미 제공된 정보를 다시 묻지 않기 위한 보호 장치.
 * 응답 후보의 **마지막 질문 문장**이 아래 "묻는 내용"에 해당하고, 사용자가 최근 말에서 그 정보를 이미 말했다면
 * 그 후보를 피한다. 모든 후보가 그렇다면 해당 질문 문장만 떼어 낸다. 새 내용을 지어내지 않는다.
 */
interface Slot {
  name: string;
  /** 응답의 질문 문장이 이 정보를 묻고 있음 */
  ask: RegExp;
  /** 사용자의 말(최근 입력들)에 그 정보가 이미 있음 */
  provided: (userText: string, ctx: { userName: string | null }) => boolean;
}

const FOOD = /(라면|치킨|피자|김밥|국수|파스타|햄버거|샌드위치|빵|국밥|찌개|떡볶이|초밥|스테이크|샐러드|삼겹살|과자|케이크|커피|우동|칼국수|비빔밥|김치|볶음밥|죽|만두|족발|카레|도시락|디저트|아이스크림|쿠키)/;
const BODY = /(머리|배|목|다리|허리|이가|치아|눈|어깨|팔|무릎|가슴|속|등|손|발)(이|가|도)?\s?(너무 |많이 |좀 |계속 )?(아파|아프|아픈|쑤|뻐근|결려|저려)/;

export const SLOTS: Slot[] = [
  { name: 'meal-what', ask: /(뭐|무엇|무슨 음식|어떤 음식|어떤 걸|뭘)\s?(을\s)?(먹었|드셨|먹은|먹고 있|먹는 중|먹을 거)/, provided: (u) => FOOD.test(u) && /(먹|마셨|마시|시켰|시켜)/.test(u) },
  { name: 'name', ask: /이름이 뭐|이름이 뭐예요|이름을 알려|뭐라고 부르면|뭐라고 불러/, provided: (_u, c) => !!c.userName },
  { name: 'body-where', ask: /어디가 (아프|아파|불편)|어디가 안 좋|어디 아파/, provided: (u) => BODY.test(u) },
  { name: 'weather', ask: /날씨(는|가)? 어때|날씨 어땠|밖(은|이) 어때/, provided: (u) => /(비가? ?(와|온|내려|오)|눈이? ?(와|온|내려|오)|날씨가? (좋|나쁘|흐리|맑|덥|춥|꿀꿀)|맑아|흐려|추워|더워|바람이? (불|세))/.test(u) },
  { name: 'where-going', ask: /어디(로|에)? (가는|가요|가는 길|가는 중|가고 있)|어디 가는/, provided: (u) => /(에 가는|에 가고|가는 중|가는 길|로 가는|으로 가는|출근|퇴근|등교|하교|마트|병원|학교|회사|집에|카페)/.test(u) },
  { name: 'with-who', ask: /누구랑|누구와|누구하고 (갔|가|만났|있)/, provided: (u) => /(친구랑|친구와|가족이랑|가족과|혼자|동생이랑|엄마랑|아빠랑|동료랑|애인이랑|남자친구랑|여자친구랑|둘이)/.test(u) },
  { name: 'feeling', ask: /기분이 (어때|어땠)|어떤 기분|기분은 어때/, provided: (u) => /(기분이? ?(좋|나쁘|별로|최고|꿀꿀|안 좋)|기쁘|슬프|화가|짜증|우울|행복|신나|설레|불안)/.test(u) },
  { name: 'what-doing', ask: /(오늘|지금) 뭐 (했|하고 있|하는)/, provided: (u) => /(했어|하고 있|하는 중|하다 왔|보는 중|보고 있|듣는 중|듣고 있|읽는 중|읽고 있|만드는 중|하다가)/.test(u) && u.replace(/\s/g, '').length >= 8 },
];

/** 응답에서 마지막 문장(질문일 때만)을 분리한다. */
export function splitLastQuestion(text: string): { body: string; question: string } | null {
  const parts = text.trim().split(/(?<=[.!?？])\s+/);
  const last = parts[parts.length - 1] ?? '';
  if (!/[?？]\s*$/.test(last)) return null;
  return { body: parts.slice(0, -1).join(' ').trim(), question: last };
}

/** 이 응답 문장이 이미 제공된 정보를 다시 묻고 있다면 그 슬롯 이름을 돌려준다. */
export function reaskedSlot(text: string, userTexts: readonly string[], ctx: { userName: string | null }): string | null {
  const q = splitLastQuestion(text);
  if (!q) return null;
  const all = userTexts.join(' ');
  for (const s of SLOTS) if (s.ask.test(q.question) && s.provided(all, ctx)) return s.name;
  return null;
}

/** 재질문 문장을 떼어 낸 응답. 남는 말이 너무 짧으면 null(그대로 둔다). */
export function withoutReask(text: string): string | null {
  const q = splitLastQuestion(text);
  return q && q.body.replace(/\s/g, '').length >= 5 ? q.body : null;
}
