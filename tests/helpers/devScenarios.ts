import type { Scenario } from './memoryRun';

const D = (id: string, area: string, turns: Scenario['turns'], room: Scenario['room'] = { kind: 'direct', characterId: 'aemeath' }): Scenario => ({ id, area, nowISO: '2026-12-14T10:00:00+09:00', room, turns });

/**
 * 개발·튜닝에 쓰는 시나리오(구현하면서 보고 수정한 입력). 독립 평가(맹검)에는 쓰지 않는다 — 맹검은
 * research/prototype-logs/data/2026-12-14-phase4-blind-scenarios.json (구현을 보지 않고 따로 작성).
 */
export const DEV_SCENARIOS: Scenario[] = [
  D('D01', 'pref', [
    { user: '나 커피 좋아해', expect: { saved: [{ kind: 'like', valueIncludes: '커피' }] } },
    { user: '너는?', expect: { replyExcludes: ['{', '}'] } },
    { user: '내가 뭐 좋아한다고 했지?', expect: { replyIncludesAny: ['커피'], notSaved: true } },
  ]),
  D('D02', 'recall', [
    { user: '내 생일은 5월 10일이야', expect: { saved: [{ kind: 'birthday', valueIncludes: '5월 10일' }] } },
    { user: '내 생일 기억해?', expect: { replyIncludesAny: ['5월 10일'], notSaved: true } },
    { user: '내 이름 뭐야?', expect: { replyIncludesAny: ['못 들었', '이름'] } },
  ]),
  D('D03', 'correction', [
    { user: '내 생일은 5월 10일이야', expect: { saved: [{ kind: 'birthday', valueIncludes: '5월 10일' }] } },
    { user: '사실 내 생일은 5월 12일이야', expect: { saved: [{ kind: 'birthday', valueIncludes: '5월 12일' }], replyIncludesAny: ['5월 12일'] } },
    { user: '내 생일 언제야?', expect: { replyIncludesAny: ['5월 12일'], replyExcludes: ['5월 10일'] } },
  ]),
  D('D04', 'conflict', [
    { user: '내 생일은 5월 10일이야', expect: { saved: [{ kind: 'birthday' }] } },
    { user: '내 생일은 6월 3일이야', expect: { unchanged: true, replyIncludesAny: ['바꿀까요'] } },
    { user: '응', expect: { saved: [{ kind: 'birthday', valueIncludes: '6월 3일' }] } },
  ]),
  D('D05', 'conflict-no', [
    { user: '난 개발자야', expect: { saved: [{ kind: 'job', valueIncludes: '개발자' }] } },
    { user: '난 학생이야', expect: { unchanged: true } },
    { user: '아니', expect: { unchanged: true, replyIncludesAny: ['그대로'] } },
    { user: '내 직업 뭐야?', expect: { replyIncludesAny: ['개발자'] } },
  ]),
  D('D06', 'forget', [
    { user: '나 커피 좋아해', expect: { saved: [{ kind: 'like', valueIncludes: '커피' }] } },
    { user: '그거 기억하지 마', expect: { forgotten: [{ kind: 'like', valueIncludes: '커피' }] } },
    { user: '나 뭐 좋아한다고 했지?', expect: { replyIncludesAny: ['못 들었'], replyExcludes: ['커피'] } },
  ]),
  D('D07', 'forget-ambiguous', [
    { user: '나 커피 좋아해' },
    { user: '나 피자 좋아해' },
    { user: '좋아하는 거 잊어줘', expect: { unchanged: true, replyIncludesAny: ['어느', '어떤'] } },
    { user: '피자 기억하지 마', expect: { forgotten: [{ kind: 'like', valueIncludes: '피자' }] } },
  ]),
  D('D08', 'not-mine', [
    { user: '나 매운 음식은 별로 안 좋아해', expect: { saved: [{ kind: 'dislike', valueIncludes: '매운' }] } },
    { user: '그건 내 이야기가 아니라 친구 이야기야', expect: { forgotten: [{ kind: 'dislike' }] } },
  ]),
  D('D09', 'nonfacts', [
    { user: '친구가 커피 좋아해', expect: { notSaved: true } },
    { user: '너 커피 좋아해?', expect: { notSaved: true } },
    { user: '커피 좋아하면 어때?', expect: { notSaved: true } },
    { user: '아마 커피 좋아할지도', expect: { notSaved: true } },
    { user: '"커피 좋아해"라고 했어', expect: { notSaved: true } },
  ]),
  D('D10', 'schedule', [
    { user: '내일 시험이 있어', expect: { saved: [{ kind: 'schedule', valueIncludes: '시험' }] } },
    { user: '안녕', advanceDays: 0, expect: { replyIncludesAny: ['시험'] } },
  ]),
  D('D11', 'past-schedule', [
    { user: '내일 시험이 있어', expect: { saved: [{ kind: 'schedule', valueIncludes: '시험' }] } },
    { user: '안녕', advanceDays: 3, expect: { replyIncludesAny: ['어떻게 됐'] } },
    { user: '안녕', advanceDays: 0, expect: { replyExcludes: ['어떻게 됐'] } },
  ]),
  D('D12', 'plan', [{ user: '다음 주에 부산에 가', expect: { saved: [{ kind: 'plan', valueIncludes: '부산' }] } }, { user: '내 일정 뭐 있지?', expect: { replyIncludesAny: ['부산'] } }]),
  D('D13', 'remember-request', [
    { user: '우리 집 고양이 이름은 보리야. 이건 기억해 줘', expect: { saved: [{ kind: 'note', valueIncludes: '보리' }] } },
    { user: '나에 대해 아는 거 말해 봐', expect: { replyIncludesAny: ['보리'] } },
  ]),
  D('D14', 'remember-prev', [
    { user: '나 노래 부르는 거 좋아해', expect: { saved: [{ kind: 'hobby' }] } },
    { user: '이건 기억해 줘', expect: { replyIncludesAny: ['기억'] } },
  ]),
  D('D15', 'secret', [{ user: '내 비밀번호는 abc1234야 기억해 줘', expect: { notSaved: true, replyIncludesAny: ['기억하지 않'] } }]),
  D('D16', 'sensitive', [
    { user: '내일 병원에 진료 있어', expect: { notSaved: true } },
    { user: '내일 병원 진료 있어. 기억해 줘', expect: { saved: [{ kind: 'note' }] } },
  ]),
  D('D17', 'shift', [
    { user: '나 커피 좋아해', expect: { saved: [{ kind: 'like', valueIncludes: '커피' }] } },
    { user: '예전에는 커피를 좋아했는데 요즘은 차를 더 좋아해', expect: { saved: [{ kind: 'like', valueIncludes: '차' }] } },
    { user: '내가 뭐 좋아한다고 했지?', expect: { replyIncludesAny: ['차'], replyExcludes: ['커피'] } },
  ]),
  D('D18', 'autosave-dup', [
    { user: '나 커피 좋아해', expect: { saved: [{ kind: 'like' }] } },
    { user: '나 커피 좋아해', expect: { notSaved: true } },
  ]),
  D('D19', 'name', [
    { user: '내 이름은 하늘이야', expect: { saved: [{ kind: 'name', valueIncludes: '하늘' }] } },
    { user: '내 이름 뭐야?', expect: { replyIncludesAny: ['하늘'] } },
  ]),
  D('D20', 'char-isolation', [
    { user: '나 커피 좋아해', expect: { saved: [{ kind: 'like' }], visibleTo: [{ characterId: 'aemeath', kind: 'like', present: true }, { characterId: 'lily', kind: 'like', present: false }] } },
    { user: '나 뭐 좋아한다고 했지?', room: { kind: 'direct', characterId: 'lily' }, expect: { visibleTo: [{ characterId: 'lily', kind: 'like', present: false }] } },
  ]),
  D('D21', 'name-common', [
    { user: '내 이름은 하늘이야', expect: { visibleTo: [{ characterId: 'lily', kind: 'name', present: true }] } },
  ]),
  D('D22', 'group-isolation', [
    { user: '나 커피 좋아해', room: { kind: 'direct', characterId: 'aemeath' }, expect: { saved: [{ kind: 'like' }] } },
    { user: '나 뭐 좋아한다고 했지?', room: { kind: 'group', characterIds: ['aemeath', 'lily'] }, target: 'aemeath', expect: { replyExcludes: ['커피'] } },
  ]),
  D('D23', 'lore', [
    { user: '스타토치 아카데미가 뭐야?' },
    { user: '플릿 스노우플리프가 뭐야?', expect: { replyIncludesAny: ['이름'] } },
    { user: '카르티시아가 뭐야?', expect: { replyExcludes: ['{', '}'] } },
  ]),
  D('D24', 'ellipsis-state', [
    { user: '나 오늘 너무 피곤해' },
    { user: '너는?' },
  ]),
  D('D25', 'topic-return', [
    { user: '요즘 음악 자주 들어' },
    { user: '오늘 날씨 좋다' },
    { user: '아까 음악 얘기 계속하자' },
  ]),
  D('D26', 'restart', [
    { user: '나 커피 좋아해', expect: { saved: [{ kind: 'like' }] } },
    { user: '내일 시험이 있어', expect: { saved: [{ kind: 'schedule' }] } },
    { user: '안녕', restart: true, advanceDays: 0, expect: { replyIncludesAny: ['시험'] } },
    { user: '나 뭐 좋아한다고 했지?', expect: { replyIncludesAny: ['커피'] } },
  ]),
];
