import raw from '../../characters/aemeath/dialogues/draft-500.json';
import type { DialoguePattern } from '@/types/characterData';
import { chat, chatAfter } from './chat';

/**
 * 검증용 입력(holdout). 패턴의 inputExamples와 분리해 관리하며, 시험에 통과시키려고 패턴에 그대로 넣지 않는다.
 * DEV: 작성 중 확인·튜닝에 사용한 세트 / BLIND: Phase 1-5 콘텐츠 작성 전에 만들어 두고 튜닝에 쓰지 않은 세트.
 */
export interface Case {
  area: string;
  u: string;
  /** 허용되는 패턴(aemeath. 생략) 또는 'fail'(매칭 실패가 적절) */
  expect: string[] | 'fail';
  /** 직전 에이메스 응답이 이 패턴의 응답이었던 상태에서 시작(후속 대화 시험) */
  prev?: string;
  /** 단체방(참여자 aemeath·lily)에서 입력. target은 지목 대상 */
  group?: { target: string | null };
  /** 직전 문맥을 사용해야 함 */
  ctx?: boolean;
}
const c = (area: string, u: string, expect: string[] | 'fail', extra: Partial<Case> = {}): Case => ({ area, u, expect, ...extra });

export const DEV: Case[] = [
  // 복합 감정
  c('복합 감정', '내일 시험이야 떨려', ['comfort.011']),
  c('복합 감정', '내일 면접인데 긴장돼', ['comfort.011']),
  c('복합 감정', '오늘 발표했는데 너무 부끄러웠어', ['emotion.018']),
  c('복합 감정', '일이 끝났는데 기분이 별로야', ['emotion.017']),
  c('복합 감정', '내일 쉬는 날이라 기분이 좋아', ['emotion.016']),
  c('복합 감정', '다음 주에 공연이라 너무 설레', ['emotion.029']),
  c('복합 감정', '합격해서 기쁜데 한편으로는 불안해', ['emotion.022']),
  c('복합 감정', '시험 끝나서 마음이 놓여', ['emotion.026']),
  c('복합 감정', '친구랑 싸워서 속상해', ['comfort.008']),
  c('복합 감정', '요즘 아무것도 하기 싫어', ['emotion.024']),
  c('복합 감정', '영화 보다가 울컥했어', ['emotion.025']),
  c('복합 감정', '기대했는데 좀 아쉬워', ['emotion.027']),
  c('복합 감정', '가슴이 답답해', ['emotion.028']),
  c('복합 감정', '배고프지는 않은데 뭐 먹을까?', ['life.002']),
  c('복합 감정', '피곤하진 않은데 좀 쉬고 싶어', ['daily.006']),
  // 행동 완료 여부
  c('행동 완료', '밥 먹었어', ['daily.014']),
  c('행동 완료', '아직 밥 안 먹었어', ['daily.015']),
  c('행동 완료', '이제 먹으려고', ['daily.016']),
  c('행동 완료', '방금 먹고 왔어', ['daily.017']),
  c('행동 완료', '이미 먹었는데 또 배고파', ['daily.018']),
  c('행동 완료', '씻고 왔어', ['daily.019']),
  c('행동 완료', '이제 씻으려고', ['daily.020']),
  c('행동 완료', '아직 안 씻었어', ['daily.020']),
  c('행동 완료', '퇴근했어', ['daily-time.007']),
  c('행동 완료', '아직 회사야', ['daily.021']),
  c('행동 완료', '점심 먹고 왔어', ['daily.014', 'daily.017']),
  c('행동 완료', '샤워하고 나왔어', ['daily.019']),
  c('행동 완료', '너 밥 먹었어?', ['daily.001']),
  c('행동 완료', '입이 심심해', ['life.005']),
  // 짧은 후속 질문 (직전 응답은 해당 패턴의 응답)
  c('후속 질문', '너는?', ['followup.016'], { prev: 'life.001', ctx: true }),
  c('후속 질문', '너는?', ['followup.017'], { prev: 'interest.001', ctx: true }),
  c('후속 질문', '너는?', ['followup.018'], { prev: 'daily.002', ctx: true }),
  c('후속 질문', '너는?', ['followup.019'], { prev: 'interest.003', ctx: true }),
  c('후속 질문', '너는?', ['followup.020'], { prev: 'comfort.001', ctx: true }),
  c('후속 질문', '왜?', ['followup.022'], { prev: 'life.002', ctx: true }),
  c('후속 질문', '왜?', ['followup.021', 'followup.023'], { prev: 'interest.001', ctx: true }),
  c('후속 질문', '왜?', ['followup.023'], { prev: 'self.001', ctx: true }),
  c('후속 질문', '정말?', ['followup.024', 'followup.025'], { prev: 'praise-thanks.001', ctx: true }),
  c('후속 질문', '정말?', ['followup.025'], { prev: 'relationship.003', ctx: true }),
  c('후속 질문', '그래서?', ['followup.026'], { prev: 'self.001', ctx: true }),
  c('후속 질문', '어떤 거?', ['followup.027'], { prev: 'life.002', ctx: true }),
  c('후속 질문', '어떤 거?', ['followup.028'], { prev: 'interest.004', ctx: true }),
  c('후속 질문', '나도', ['followup.029'], { prev: 'interest.005', ctx: true }),
  c('후속 질문', '좋아', ['followup.030'], { prev: 'life.002', ctx: true }),
  c('후속 질문', '싫어', ['followup.031'], { prev: 'life.002', ctx: true }),
  c('후속 질문', '좋아', ['followup.032'], { prev: 'interest.004', ctx: true }),
  c('후속 질문', '싫어', ['followup.033'], { prev: 'interest.004', ctx: true }),
  c('후속 질문', '아닌데?', ['followup.034'], { prev: 'self.001', ctx: true }),
  c('후속 질문', '그치?', ['followup.035'], { prev: 'interest.001', ctx: true }),
  c('후속 질문', '그렇구나', ['followup.010'], { prev: 'self.002', ctx: true }),
  c('후속 질문', '그래?', ['followup.024', 'followup.025'], { prev: 'lore.001', ctx: true }),
  // 점검 목록(외부 검수에서 제안된 잠재 충돌)
  c('충돌 점검', '피곤해?', ['emotion.021', 'emotion.036']),
  c('충돌 점검', '나 너 좋아하는 거 아니야', ['relationship.016']),
  c('충돌 점검', '에이메스가 좋아하는 사람이 있어?', ['relationship.017']),
  c('충돌 점검', '우리 내일 뭐 먹을까?', ['life.004']),
  c('충돌 점검', '너 노래 잘 못 부르네', ['interest.013']),
  c('충돌 점검', '내 친구가 합격했어', ['daily.026']),
  c('충돌 점검', '그 게임 추천하지 마', ['interest.020']),
  c('충돌 점검', '다시 한번 말해줘', ['followup.081'], { prev: 'self.001', ctx: true }),
  c('충돌 점검', '너는 왜 그렇게 생각해?', ['followup.022', 'followup.023'], { prev: 'life.002' }),
  c('충돌 점검', '회사 가기 싫은 건 아니야', 'fail'),
  // 등록되지 않은 유사 표현
  c('유사 표현', '요즘 잠을 통 못 자', ['comfort.009']),
  c('유사 표현', '졸려 죽겠다', ['emotion.011', 'daily-time.002']),
  c('유사 표현', '하나도 안 졸려', ['emotion.012']),
  c('유사 표현', '배가 너무 고파서 힘이 없어', ['emotion.013']),
  c('유사 표현', '허리가 너무 아파', ['emotion.010']),
  c('유사 표현', '이제 안 아파', ['emotion.014']),
  c('유사 표현', '눈물이 나더라', ['comfort.008']),
  c('유사 표현', '마음이 평온해', ['emotion.019']),
  c('유사 표현', '오늘 하루 별일 없었어', ['daily.028']),
  c('유사 표현', '운동하고 왔어', ['daily.025']),
  c('유사 표현', '청소 다 했어', ['daily.023', 'emotion.007']),
  c('유사 표현', '장 보고 왔어', ['daily.024']),
  c('유사 표현', '너무 더워서 죽겠어', ['daily.031']),
  c('유사 표현', '유튜브 보다가 시간 다 갔어', ['daily.032']),
  c('유사 표현', '이번 주말에 뭐 할 거야?', ['daily.022']),
  c('유사 표현', '매운 거 좋아해?', ['life.007']),
  c('유사 표현', '요리 잘해?', ['life.009']),
  c('유사 표현', '에이메스가 먹고 싶은 건 뭐야?', ['life.006']),
  c('유사 표현', '신상 디저트 나왔대', ['life.008']),
  c('유사 표현', '무대에 서면 어때?', ['interest.011']),
  c('유사 표현', '좋아하는 가수 있어?', ['interest.012']),
  c('유사 표현', '같이 노래 부를래?', ['interest.014']),
  c('유사 표현', '영화 재밌게 봤어', ['interest.015']),
  c('유사 표현', '요즘 책 읽고 있어', ['interest.016']),
  c('유사 표현', '같이 게임하자', ['interest.017']),
  c('유사 표현', '게임 방금 이겼어', ['interest.018']),
  c('유사 표현', '옛날 오락실 게임 좋아해?', ['interest.019']),
  c('유사 표현', '종이비행기 접어봤어?', ['interest.021']),
  c('유사 표현', '여행 가고 싶다', ['interest.024']),
  c('유사 표현', '내기할래?', ['interest.025']),
  c('유사 표현', '공부할 때 들을 노래 뭐 있어', ['interest.026', 'interest.004']),
  c('유사 표현', '고백했다가 차였어', ['relationship.020']),
  c('유사 표현', '매일 와도 돼?', ['relationship.021']),
  c('유사 표현', '비밀 얘기해도 돼?', ['relationship.023']),
  c('유사 표현', '나 믿어?', ['relationship.024']),
  c('유사 표현', '안아줘', ['relationship.026']),
  c('유사 표현', '별명 지어줄게', ['relationship.028']),
  c('유사 표현', '내 편이야?', ['relationship.029']),
  c('유사 표현', '헤어지기 싫다', ['relationship.030']),
  c('시간·이벤트', '낮잠 잘까', ['daily-time.008']),
  c('시간·이벤트', '월요일이라 출근하기 싫어', ['daily-time.010']),
  c('시간·이벤트', '내일이 금요일이다', ['daily-time.011']),
  c('시간·이벤트', '드디어 주말이다', ['daily-time.012']),
  c('시간·이벤트', '오늘 내 생일이야', ['daily-time.013']),
  c('시간·이벤트', '새해 복 많이 받아', ['daily-time.015']),
  c('시간·이벤트', '크리스마스네', ['daily-time.016']),
  c('시간·이벤트', '방학 시작했어', ['daily-time.017']),
  c('시간·이벤트', '지하철 타고 가는 중이야', ['daily-time.019']),
  c('시간·이벤트', '월급날이야', ['daily-time.021']),
  c('시간·이벤트', '마감이 코앞이야', ['daily-time.022']),
  c('자신·원작', '고향이 어디야?', ['lore.004']),
  c('자신·원작', '꿈이 뭐야?', ['self.005']),
  c('자신·원작', '성격이 어때?', ['self.006']),
  c('자신·원작', '잘하는 게 뭐야?', ['self.007']),
  c('자신·원작', '좋아하는 게 뭐야?', ['self.004']),
  c('자신·원작', '스타토치 아카데미는 어떤 곳이야?', ['lore.002']),
  c('자신·원작', '엑소스트라이더 적격자가 뭐야?', ['lore.003']),
  c('자신·원작', '유령으로 지내는 거 어때?', ['lore.005']),
  c('자신·원작', '게임 카트리지 소중해?', ['lore.006']),
  c('자신·원작', '가수 활동은 어땠어?', ['lore.007']),
  c('자신·원작', '아카데미 친구들 얘기 해줘', ['lore.008']),
  c('자신·원작', '가장 소중하게 생각하는 게 뭐야?', ['lore.009']),
  c('자신·원작', '여기가 어디야?', ['lore.010']),
  c('자신·원작', '카멜리아 알아?', ['others.001', 'others.012']),
  // 단체방
  c('단체방', '다들 안녕', ['others.002'], { group: { target: null } }),
  c('단체방', '다들 잘 자', ['others.003'], { group: { target: null } }),
  c('단체방', '에이메스는 어떻게 생각해?', ['others.004'], { group: { target: 'aemeath' } }),
  c('단체방', '다들 뭐 먹을래?', ['others.005'], { group: { target: null } }),
  c('단체방', '릴리는 별로래', ['others.006'], { group: { target: null } }),
  c('단체방', '에이메스 말이 맞지?', ['others.007'], { group: { target: 'aemeath' } }),
  c('단체방', '다 같이 노래 들을래?', ['others.008'], { group: { target: null } }),
  c('단체방', '다들 조용하네', ['others.009'], { group: { target: null } }),
  c('단체방', '난 매운 거 좋아해', ['others.010'], { group: { target: null } }),
  c('단체방', '안녕', ['greeting.002', 'greeting.001'], { group: { target: 'aemeath' } }),
  // 재질문·전환
  c('전환', '짧게 말해줘', ['followup.037'], { prev: 'lore.001' }),
  c('전환', '잠깐만 기다려', ['followup.040']),
  c('전환', '아무 말 안 해도 돼', ['followup.041']),
  c('전환', '그만 말해', ['followup.042']),
  c('전환', '할 말이 없네', ['followup.043']),
  c('전환', '농담이야', ['followup.044']),
  c('전환', '진심이야', ['followup.045']),
  c('전환', '아까 하던 얘기 계속하자', ['followup.039']),
  c('전환', '아니 그런 뜻이 아니잖아', ['followup.013'], { prev: 'lore.001', ctx: true }),
  c('전환', '다른 얘기하자', ['followup.012']),
  // 매칭 실패(적절)
  c('매칭 실패', '오늘 주식 시장 전망 알려줘', 'fail'),
  c('매칭 실패', '양자역학이 뭐야?', 'fail'),
  c('매칭 실패', 'asdf zzz', 'fail'),
  c('매칭 실패', '지구에서 제일 높은 산이 뭐야?', 'fail'),
  c('매칭 실패', '응', 'fail'),
  c('매칭 실패', '오늘 나라 경제 어때', 'fail'),
];

export const BLIND: Case[] = [
  c('복합 감정', '모레 발표라서 긴장된다', ['comfort.011']),
  c('복합 감정', '내일 소풍이라 설레서 잠이 안 와', ['emotion.029', 'comfort.009', 'emotion.030']),
  c('복합 감정', '청소 끝냈는데 기분이 꿀꿀해', ['emotion.017']),
  c('복합 감정', '퇴근했는데 마음이 허전해', ['comfort.002', 'daily-time.007']),
  c('행동 완료', '아침 먹었어', ['daily.014']),
  c('행동 완료', '저녁은 아직이야', ['daily.015']),
  c('행동 완료', '곧 밥 먹을 거야', ['daily.016']),
  c('행동 완료', '방금 샤워 마쳤어', ['daily.019']),
  c('행동 완료', '밥 먹었는데도 출출하네', ['daily.018']),
  c('행동 완료', '아직 야근 중이야', ['daily.021']),
  c('행동 완료', '이따 씻고 잘게', ['daily.020', 'daily-time.002']),
  c('후속 질문', '너는 어때?', ['followup.017'], { prev: 'interest.001', ctx: true }),
  c('후속 질문', '넌?', ['followup.016'], { prev: 'life.003', ctx: true }),
  c('후속 질문', '왜 그걸로?', ['followup.022'], { prev: 'life.002', ctx: true }),
  c('후속 질문', '진짜야?', ['followup.024', 'followup.025'], { prev: 'self.001', ctx: true }),
  c('후속 질문', '나도 그래', ['followup.029'], { prev: 'interest.001', ctx: true }),
  c('후속 질문', '그거 좋겠다', ['followup.030'], { prev: 'life.002', ctx: true }),
  c('후속 질문', '그건 별로', ['followup.031'], { prev: 'life.002', ctx: true }),
  c('단체방', '다들 점심 뭐 먹을래?', ['others.005'], { group: { target: null } }),
  c('단체방', '에이메스 넌 어떻게 생각해?', ['others.004'], { group: { target: 'aemeath' } }),
  c('단체방', '우리 다 같이 게임하자', ['others.008', 'interest.017'], { group: { target: null } }),
  c('상태', '졸려서 눈이 감겨', ['emotion.011', 'daily-time.002']),
  c('상태', '난 안 졸린데', ['emotion.012']),
  c('상태', '목이 너무 아파', ['emotion.010']),
  c('제3자', '내 동생이 시험에 붙었어', ['daily.026']),
  c('제3자', '내 친구가 많이 아파', ['daily.027']),
  c('관계·취향', '너 노래 별로네', ['interest.013']),
  c('관계·취향', '에이메스 연애는 해봤어?', ['relationship.017', 'relationship.018']),
  c('관계·취향', '새로 나온 라면 먹어봤어?', ['life.008']),
  c('자신·원작', '고향이 추워?', ['lore.004', 'lore.037']),
  c('자신·원작', '네 꿈이 뭔데?', ['self.005']),
  c('전환', '한 번만 더 말해줘', ['followup.081'], { prev: 'lore.001' }),
  c('전환', '말 좀 줄여줘', ['followup.037', 'followup.042'], { prev: 'lore.001' }),
  c('전환', '아무튼 그건 장난이었어', ['followup.044']),
  c('충돌 점검', '게임 추천은 필요 없어', ['interest.020']),
  c('충돌 점검', '회사 안 가고 싶은 건 아니야', 'fail'),
  c('충돌 점검', '내일 해외여행 가서 신나', ['emotion.016', 'emotion.029']),
  c('충돌 점검', '요즘 음악 뭐 들어?', ['interest.001']),
  c('매칭 실패', '환율이 왜 이렇게 올랐어', 'fail'),
  c('매칭 실패', '그건 그렇고 세금 신고 어떻게 해', 'fail'),
];

const patterns = raw.patterns as unknown as DialoguePattern[];
const byShort = (id: string) => patterns.find((p) => p.id === `aemeath.${id}`);

export interface Outcome {
  case: Case;
  id: string;
  score: number;
  text: string;
  failed: boolean;
  usedContext: boolean;
  /** correct | wrong | ok-fail | bad-fail */
  verdict: 'correct' | 'wrong' | 'ok-fail' | 'bad-fail';
  ctxFail: boolean;
}

export function runCase(k: Case): Outcome {
  let session;
  if (k.group) {
    session = chat('group', { participants: ['aemeath', 'lily'], targetId: k.group.target });
  } else if (k.prev) {
    const p = byShort(k.prev);
    if (!p) throw new Error('unknown prev ' + k.prev);
    session = chatAfter(p.responses[0]!.text, p.id);
  } else session = chat();
  const turns = session.ask(k.u);
  const t = turns.find((x) => x.speakerId === 'aemeath') ?? turns[0]!;
  const d = t.debug!;
  const id = (d.patternId ?? '-').replace('aemeath.', '');
  const failed = d.matchFailed;
  let verdict: Outcome['verdict'];
  if (k.expect === 'fail') verdict = failed ? 'ok-fail' : 'wrong';
  else if (failed) verdict = 'bad-fail';
  else verdict = k.expect.includes(id) ? 'correct' : 'wrong';
  const ctxFail = !!k.ctx && (verdict !== 'correct' || !d.usedContext);
  return { case: k, id, score: d.score, text: t.text, failed, usedContext: d.usedContext, verdict, ctxFail };
}

export function summarize(list: readonly Outcome[]) {
  const n = (v: Outcome['verdict']) => list.filter((o) => o.verdict === v).length;
  return {
    total: list.length,
    correct: n('correct'),
    wrong: n('wrong'),
    okFail: n('ok-fail'),
    badFail: n('bad-fail'),
    ctxFail: list.filter((o) => o.ctxFail).length,
  };
}
