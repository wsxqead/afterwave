import { describe, expect, it } from 'vitest';
import raw from '../characters/aemeath/dialogues/draft-500.json';
import tpl from '../characters/aemeath/dialogues/memory-templates.json';
import type { DialoguePattern } from '@/types/characterData';
import type { MemoryTemplates } from '@/engines/dialogue/memoryLayer';
import { analyzeTraits } from '@/engines/dialogue/traits';
import { focusTerm } from '@/engines/dialogue/context';
import { charChat } from './helpers/charChat';

// Phase 5-A: 대화 품질 회귀 분석에서 확인된 공통 엔진 결함의 회귀 시험(콘텐츠·캐릭터 이름에 의존하지 않는 규칙).
const patterns = raw.patterns as unknown as DialoguePattern[];
const make = () => charChat('aemeath', patterns, { callNames: ['에이메스'], templates: tpl.templates as unknown as MemoryTemplates });

describe('발언 목적 구분(traits)', () => {
  it('작별 인사는 감정 보고와 구분한다', () => {
    for (const t of ['오늘 얘기 즐거웠어요 잘 자요', '이제 정말 가볼게요. 오늘도 즐거웠어요', '그렇구나. 이제 자러 갈게요', '잘자', '먼저 갈게요']) expect(analyzeTraits(t).farewell, t).toBe(true);
    for (const t of ['오늘 재밌었어', '잘 자요?', '나 오늘 가볼 만한 곳 찾았어', '안녕하세요']) expect(analyzeTraits(t).farewell, t).toBe(false);
  });
  it('요청 형태: "해줘요"·"해 줄 거죠"는 요청이고 "재밌다"는 과거가 아니다', () => {
    for (const t of ['재밌는 얘기 해줘요', '응원해줄 거죠?', '위로 좀 해줘요', '추천해 줘요']) expect(analyzeTraits(t).request || analyzeTraits(t).question, t).toBe(true);
    expect(analyzeTraits('오늘 얘기 재밌다').past).toBe(false);
    expect(analyzeTraits('오늘 얘기 재밌었다').past).toBe(true);
    expect(analyzeTraits('방금 뭐라고 했어').question).toBe(true);
  });
});

describe('작별 인사가 감정 패턴에 덮어써지지 않는다', () => {
  it('"즐거웠어요"가 들어간 작별은 기쁨 상태 응답("컨디션 최고")을 받지 않는다', () => {
    for (const t of ['오늘 얘기 즐거웠어요 잘 자요', '이제 정말 가볼게요. 오늘도 즐거웠어요']) {
      const d = make().ask(t)[0]!;
      expect(d.text, t).not.toMatch(/컨디션 최고|좋은 기분이 여기까지|맛있는 것도 먹어야/);
    }
  });
});

describe('다시 말해 달라는 패턴은 요청·질문에만 반응한다', () => {
  it('"연습 한 번 더 해야겠다"는 반복 요청(repeat-prev) 패턴이 아니다', () => {
    const c = make();
    c.ask('안녕하세요');
    expect(c.ask('밥 먹고 나면 연습 한 번 더 해야겠다')[0]!.debug!.patternId).not.toBe('aemeath.followup.081');
  });
  it('"한 번 더 말해 줘"는 여전히 반복 요청으로 처리된다', () => {
    const c = make();
    c.ask('좋아하는 음식이 뭐야?');
    const d = c.ask('한 번 더 말해 줘')[0]!.debug!;
    expect(d.patternId).toBe('aemeath.followup.081');
  });
});

describe('ctx.continue는 깨진 단어를 끼워 넣지 않는다', () => {
  it('중심 단어는 사실·로어북 용어·인식된 주제 이름에서만 얻는다', () => {
    for (const t of ['ㅎㅇ', '그럼 취미는 뭐야', '신나', '좋아하는 게 뭐였더라', '별로']) expect(focusTerm(t, ['에이메스']), t).toBeNull();
    expect(focusTerm('점심에 김치찌개 먹었는데 맛있었어요')).toBeTruthy();
  });
  it('짧은 입력 연속 대화에서 "ㅎㅇ 얘기였죠"류 문장이 나오지 않는다', () => {
    const c = make();
    for (const t of ['ㅎㅇ', '그냥', '응', 'ㅇㅇ', '별로', '몰라', '그럼 취미는 뭐야', '알겠어요 알겠어요']) {
      const text = c.ask(t)[0]!.text;
      expect(text, t).not.toMatch(/(^|\s)(ᄒᄋ|ᄋᄋ|ㅎㅇ|그럼|그냥|별로|몰라|좋아하|신나|편하게|어떤) 얘기(였죠|를 이어)/);
    }
  });
  it('질문·요청에는 "얘기를 이어 가는 거죠?" 되묻기를 쓰지 않는다', () => {
    const c = make();
    c.ask('점심에 김치찌개 먹었는데 완전 맛있었어요');
    for (const t of ['너는 어떤 음식 좋아해?', '위로 좀 해줘요', '그럼 처음엔 무서웠어요?']) expect(c.ask(t)[0]!.debug!.patternId, t).not.toBe('memory.ctx.continue');
  });
});

describe('상대가 한 말이라는 주장', () => {
  it('"어제 네가 같이 여행 가자고 했잖아"는 한 적 없는 말이면 수긍하지 않는다', () => {
    const d = make().ask('어제 네가 같이 여행 가자고 했잖아')[0]!.debug!;
    expect(d.patternId).toBe('memory.claim.unsupported');
  });
});

describe('질문은 직전 사용자 발화와 합쳐 평가하지 않는다', () => {
  it('"진짜 그게 다예요?"에 앞선 발화를 섞은 응답을 하지 않는다', () => {
    const c = make();
    c.ask('밥 먹고 나면 연습 한 번 더 해야겠다');
    const d = c.ask('진짜 그게 다예요?')[0]!.debug!;
    expect(d.notes.join(' ')).not.toContain('직전 발화와 합쳐');
  });
});
