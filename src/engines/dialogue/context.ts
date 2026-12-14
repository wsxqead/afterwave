import type { ChatMessage } from '@/types';
import { extractCandidates, type Candidate } from '@/memory/extract';
import { searchLore } from '@/lorebook';
import { normalize } from './normalize';
import { detectStates, type StateName } from './states';

/**
 * 단기 문맥(Phase 4). 저장된 최근 메시지에서 **매번 재구성**하므로 별도 저장이 없고 앱을 껐다 켜도 같다.
 * 특정 캐릭터의 이름·대사를 쓰지 않는 일반 한국어 규칙이다.
 */
export type TopicId = 'food' | 'drink' | 'music' | 'game' | 'media' | 'sport' | 'weather' | 'work' | 'school' | 'travel' | 'sleep' | 'pet';

interface TopicDef {
  label: string;
  re: RegExp;
  /** "너는?"에 이어 캐릭터에게 되묻는 질문(패턴이 있을 법한 일반 질문) */
  ask?: string;
}

export const TOPICS: Record<TopicId, TopicDef> = {
  food: { label: '음식', re: /(음식|밥|라면|피자|치킨|떡볶이|고기|삼겹살|초밥|파스타|햄버거|김치|국수|냉면|디저트|과자|빵|케이크|초콜릿|먹었|먹을|맛집|배달)/, ask: '좋아하는 음식 있어?' },
  drink: { label: '음료', re: /(커피|녹차|홍차|음료|주스|콜라|맥주|소주|와인|라떼|아메리카노|마시|차\s*(?:좋|싫|마))/, ask: '좋아하는 음료 있어?' },
  music: { label: '음악', re: /(음악|노래|가수|발라드|재즈|힙합|클래식|아이돌|밴드|플레이리스트|콘서트|듣는)/, ask: '음악 좋아해?' },
  game: { label: '게임', re: /(게임|플레이|랭크|보스|캐릭터\s*키우|스팀|콘솔|오락)/, ask: '게임 좋아해?' },
  media: { label: '영화나 책', re: /(영화|드라마|애니|웹툰|소설|책|넷플릭스|만화)/, ask: '영화 좋아해?' },
  sport: { label: '운동', re: /(운동|축구|야구|농구|헬스|달리기|러닝|수영|등산|요가|자전거)/, ask: '운동 좋아해?' },
  weather: { label: '날씨', re: /(날씨|비가|비 오|눈이|더워|추워|덥|춥|바람|맑|흐리)/ },
  work: { label: '일', re: /(회사|야근|출근|퇴근|직장|업무|상사|일이)/ },
  school: { label: '학교', re: /(학교|시험|과제|수업|공부|학원|성적)/ },
  travel: { label: '여행', re: /(여행|비행기|숙소|부산|제주|서울|일본|바다|캠핑)/, ask: '여행 좋아해?' },
  sleep: { label: '잠', re: /(잠이|잠을|졸|수면|불면|낮잠)/ },
  pet: { label: '반려동물', re: /(강아지|고양이|반려|펫)/ },
};

export function detectTopics(text: string): TopicId[] {
  const t = text.normalize('NFKC');
  const found: { id: TopicId; at: number }[] = [];
  for (const [id, def] of Object.entries(TOPICS) as [TopicId, TopicDef][]) {
    const m = def.re.exec(t);
    if (m) found.push({ id, at: m.index });
  }
  return found.sort((a, b) => b.at - a.at).map((f) => f.id);
}

const STATE_ASK: Partial<Record<StateName, string>> = { tired: '피곤해', sleepy: '졸려', hungry: '배고파', sad: '슬퍼', joy: '기뻐', anxious: '불안해', lonely: '외로워', bored: '심심해', pain: '아파' };

export interface ConvContext {
  /** 최근 사용자 발화의 주제(최신순, 중복 제거) */
  topics: TopicId[];
  /** 가장 최근 사용자 발화에서 뽑은 사실(저장 여부와 무관) */
  fact?: Candidate;
  state?: StateName;
  /** 직전 사용자 발화 */
  lastUser?: string;
}

/** history는 **현재 입력을 제외한** 이전 대화 */
export function buildContext(prior: readonly ChatMessage[], now: number): ConvContext {
  const users = prior.filter((m) => m.role === 'user').slice(-6).reverse();
  const topics: TopicId[] = [];
  let fact: Candidate | undefined;
  let state: StateName | undefined;
  users.forEach((m, i) => {
    for (const t of detectTopics(m.text)) if (!topics.includes(t)) topics.push(t);
    if (i === 0) {
      fact = extractCandidates(m.text, now).find((c) => !c.sensitive);
      for (const [name, hit] of detectStates(normalize(m.text))) if (hit.pos && STATE_ASK[name]) state = name;
    }
  });
  return { topics, fact, state, lastUser: users[0]?.text };
}

export type EllipsisKind = 'you-too' | 'that' | 'why' | 'another' | 'not-that' | 'return';

export interface Ellipsis {
  kind: EllipsisKind;
  /** 문맥으로 풀어쓴 문장(기존 패턴 매칭에 다시 넣는다). 풀 수 없으면 null */
  resolved: string | null;
  topic: TopicId | null;
  subject: string | null;
  /** topic-return일 때 찾은 용어 */
  term?: string;
}

const bare = (raw: string) => raw.replace(/[~!?.,…ㅋㅎ\s]+$/g, '').replace(/^[,\s]+/, '').trim();

/** 생략·지시어 입력을 감지하고 문맥으로 풀어쓴다. 새 주제가 분명한(생략이 아닌) 입력은 건드리지 않는다. */
export function resolveEllipsis(raw: string, ctx: ConvContext, history: readonly ChatMessage[] = [], callNames: readonly string[] = []): Ellipsis | null {
  const s = bare(raw);
  const topic = ctx.topics[0] ?? null;
  const fact = ctx.fact;
  const subj = fact && (fact.kind === 'like' || fact.kind === 'dislike' || fact.kind === 'hobby' || fact.kind === 'interest') ? fact.subject : null;

  const callAlt = callNames.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const youToo = new RegExp(`^(?:그럼\\s*|그러면\\s*)?(?:너는|넌|너도${callAlt ? `|(?:${callAlt})(?:는|도)` : ''}|너는\\s*어때|넌\\s*어때|너는\\s*어떠|너는요|너는\\s*어떻게\\s*생각해)$`);
  if (youToo.test(s)) {
    let resolved: string | null = null;
    if (fact && subj) resolved = fact.kind === 'dislike' ? `너는 ${subj} 싫어해?` : `너는 ${subj} 좋아해?`;
    else if (ctx.state && STATE_ASK[ctx.state]) resolved = `너는 ${STATE_ASK[ctx.state]}?`;
    else if (topic && TOPICS[topic].ask) resolved = `너는 ${TOPICS[topic].ask}`;
    return { kind: 'you-too', resolved, topic, subject: subj };
  }
  if (/^(?:그것도|그거도|그건|그거는|그것은|그거|그럼\s*그건|그러면\s*그건|거기는|거기도)(?:\s*(?:좋아해|싫어해|어때|뭐야|알아|있어))?$/.test(s)) {
    const askLike = /좋아해|싫어해/.test(s) || /도$/.test(s.split(' ')[0] ?? '');
    return { kind: 'that', resolved: subj ? (askLike ? `너는 ${subj} 좋아해?` : `${subj} 어때?`) : null, topic, subject: subj ?? (fact && fact.kind !== 'name' ? fact.subject : null) };
  }
  if (/^(?:왜|왜요|왜 그래|왜 그런데|왜 그런 거야|어째서|왜 그렇게 생각해)$/.test(s)) return { kind: 'why', resolved: null, topic, subject: subj };
  if (/^(?:(?:그러면|그럼)\s*)?(?:(?:그거|그건|그것)\s*말고\s*)?다른\s*(?:건|거|것)(?:은|도)?(?:\s*(?:있어|뭐야|없어))?$/.test(s)) return { kind: 'another', resolved: null, topic, subject: subj };
  const notThat = /^(?:아니|아냐)[,\s]*(?:그게|그\s*말이|내\s*말은|그건)\s*아니(?:라|고|야)[,\s]*(.+)$/.exec(s);
  if (notThat && bare(notThat[1]!).length >= 3) return { kind: 'not-that', resolved: bare(notThat[1]!), topic, subject: null };
  const ret = /(?:아까|다시|계속|이어서)\s*(?:하던|얘기하던|이야기하던|말하던)?\s*(.{1,12}?)\s*(?:얘기|이야기)/.exec(s);
  if (ret) {
    const term = ret[1]!.trim();
    const hay = history.slice(-40).map((m) => m.text).join(' ');
    if (term && hay.includes(term)) return { kind: 'return', resolved: null, topic: detectTopics(term)[0] ?? topic, subject: subj, term };
  }
  return null;
}

/** 서술어 꼴(…했어·…있어·…하는·…싶어 등)로 끝나는 어절은 중심 단어에서 뺀다 */
const PREDICATE_FORM = /(?:봤어|했어|있어|없어|같아|싶어|거든|인데|하는|했는|할까|해야|해요|했다|한다|이야|이에요|예요|인가|던데|는데|어서|아서|으니|니까|라며|이라며|다며|하나|하고|해서|어요|았어|었어|해|돼|야|요|다)$/;

/**
 * 직전 사용자 발화에서 이야기의 중심 단어(명사 추정). 형태소 분석이 아니라 시간어·대명사·서술어 꼴을 뺀 첫 내용어(연속 2어절까지)다.
 * exclude에는 호칭(캐릭터 이름)처럼 중심 단어가 될 수 없는 말을 넣는다.
 */
export function focusTerm(text: string, exclude: readonly string[] = []): string | null {
  const facts = extractCandidates(text, 0).filter((c) => !c.sensitive);
  if (facts[0] && facts[0].kind !== 'name' && !exclude.includes(facts[0].subject)) return facts[0].subject.length >= 2 && facts[0].subject.length <= 8 && /[가-힣A-Za-z0-9]/.test(facts[0].subject) && !/^[ㄱ-ㅎㅏ-ㅣ]+$/.test(facts[0].subject) && !PREDICATE_FORM.test(facts[0].subject) ? facts[0].subject : null;
  const lore = searchLore(text)[0];
  if (lore) return lore.term;
  // Phase 5-A: 문장의 첫 내용어를 그대로 잘라 쓰면 "ㅎㅇ 얘기"·"좋아하 얘기"·"그럼 얘기" 같은 깨진 말이 나온다.
  // 추출된 사실·로어북 용어가 없으면 인식된 대화 주제의 이름(음식·음악 …)만 쓰고, 그것도 없으면 짚지 않는다.
  const topic = detectTopics(text)[0];
  return topic ? TOPICS[topic].label : null;
}
