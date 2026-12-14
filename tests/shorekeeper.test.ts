import { describe, expect, it } from 'vitest';
import raw from '../characters/shorekeeper/dialogues/draft-500.json';
import raw100 from '../characters/shorekeeper/dialogues/draft-100.json';
import tpl from '../characters/shorekeeper/dialogues/memory-templates.json';
import aemTpl from '../characters/aemeath/dialogues/memory-templates.json';
import lilyRaw from '../characters/lily/dialogues/draft-500.json';
import lilyTpl from '../characters/lily/dialogues/memory-templates.json';
import hsinRaw from '../characters/hsin/dialogues/draft-500.json';
import hsinTpl from '../characters/hsin/dialogues/memory-templates.json';
import cartRaw from '../characters/cartethyia/dialogues/draft-500.json';
import cartTpl from '../characters/cartethyia/dialogues/memory-templates.json';
import aemRaw from '../characters/aemeath/dialogues/draft-500.json';
import type { DialoguePattern } from '@/types/characterData';
import { CALL_NAMES, MEMORY_TEMPLATES, PATTERN_CONTENT } from '@/engines/dialogue';
import { renderTemplate, type MemoryTemplates } from '@/engines/dialogue/memoryLayer';
import { charChat } from './helpers/charChat';
import { SHOREKEEPER_BANNED, SHOREKEEPER_ORIGINAL_LINES } from './helpers/shorekeeperLint';
import { EMOTIONS, lintPatterns, ratios } from './helpers/patternLint';

declare const require: (id: string) => { readFileSync(path: string, enc: string): string };

const patterns = raw.patterns as unknown as DialoguePattern[];
const first100 = raw100.patterns as unknown as DialoguePattern[];
const meta = raw._meta as unknown as { status: string; buckets: Record<string, number> };
const TARGET: Record<string, number> = {
  '기본 인사 및 일상 대화': 73, '캐릭터 자신과 과거': 65, '원작 세계관 및 사건': 52, '다른 캐릭터와의 관계': 40, '취미·음식·관심사': 40,
  '감정 및 상태 표현': 65, '사용자와의 관계 형성': 50, '문맥 연결 및 후속 대화': 45, '시간 및 일상 이벤트': 30, '단체 대화': 25, '농담 및 기타': 15,
};

describe('파수인 패턴 500개 (draft-500.json)', () => {
  it('500개이며 분류별 수량이 목표와 같다', () => {
    expect(patterns).toHaveLength(500);
    expect(meta.buckets).toEqual(TARGET);
  });
  it('전부 draft이고 형식·중복·품질·원작 대사 복제·금지 호칭 검사를 통과한다', () => {
    expect(meta.status).toBe('draft');
    expect(patterns.every((p) => p.review === 'draft')).toBe(true);
    expect(lintPatterns(patterns, patterns, { characterId: 'shorekeeper', requireBasisTag: true, originalLines: SHOREKEEPER_ORIGINAL_LINES, banned: SHOREKEEPER_BANNED })).toEqual([]);
  });
  it('단체방 전용 패턴 25개 이상은 group 조건을 가진다', () => {
    const groupOnly = patterns.filter((p) => !p.scope.direct && p.scope.group);
    expect(groupOnly.length).toBeGreaterThanOrEqual(25);
    for (const p of groupOnly) expect(p.conditions.some((c) => c.startsWith('group:')), p.id).toBe(true);
  });
  it('응답 품질 지표: 감정 편중·상담원식·질문형 비율, "에헤헤" 과다', () => {
    const r = ratios(patterns);
    for (const e of EMOTIONS) expect(r.emotion[e]! / r.responses, e).toBeLessThan(0.34);
    expect(r.counselor).toBeLessThan(0.06);
    expect(r.question).toBeLessThan(0.3);
    const all = patterns.flatMap((p) => p.responses.map((x) => x.text));
    // 대표 소재·감탄사 반복 상한(응답 비율)
    const share = (re: RegExp) => all.filter((t) => re.test(t)).length / all.length;
    expect(share(/해안/)).toBeLessThan(0.05);
    expect(share(/(^|[^가-힣])별(이|을|은|들|빛)/)).toBeLessThan(0.04);
    expect(share(/결정/)).toBeLessThan(0.05);
    expect(share(/주파수/)).toBeLessThan(0.04);
    expect(share(/건반|피아노/)).toBeLessThan(0.04);
    expect(share(/^(음\.\.\.|음,|후후|어머)/)).toBeLessThan(0.1);
    expect(all.filter((t) => /분부대로|명령하신/.test(t))).toEqual([]);
    expect(all.filter((t) => /(?:^|\s)당신|방랑자님/.test(t))).toEqual([]);
  });
  it('초기 100개는 500개의 부분집합이며 내용이 같다', () => {
    expect(first100.length).toBe(100);
    const byId = new Map(patterns.map((p) => [p.id, p]));
    for (const p of first100) expect(JSON.stringify(byId.get(p.id)), p.id).toBe(JSON.stringify(p));
  });
  it('앱의 파수인 콘텐츠는 draft-500 하나이고 에이메스·카르티시아와 응답 문장을 공유하지 않는다', () => {
    expect(PATTERN_CONTENT.shorekeeper).toHaveLength(500);
    expect(Object.keys(PATTERN_CONTENT).sort()).toEqual(['aemeath', 'cartethyia', 'hsin', 'lily', 'shorekeeper']);
    const src = require('node:fs').readFileSync('src/engines/dialogue/content.ts', 'utf8');
    expect(src).toContain('shorekeeper/dialogues/draft-500.json');
    expect(src).not.toMatch(/shorekeeper\/dialogues\/draft-100/);
    const aem = new Set((aemRaw.patterns as unknown as DialoguePattern[]).flatMap((p) => p.responses.map((r) => r.text)));
    expect(patterns.flatMap((p) => p.responses.map((r) => r.text)).filter((t) => aem.has(t))).toEqual([]);
    const li = new Set((lilyRaw.patterns as unknown as DialoguePattern[]).flatMap((p) => p.responses.map((r) => r.text)));
    expect(patterns.flatMap((p) => p.responses.map((r) => r.text)).filter((t) => li.has(t))).toEqual([]);
    const hs = new Set((hsinRaw.patterns as unknown as DialoguePattern[]).flatMap((p) => p.responses.map((r) => r.text)));
    expect(patterns.flatMap((p) => p.responses.map((r) => r.text)).filter((t) => hs.has(t))).toEqual([]);
    const cart = new Set((cartRaw.patterns as unknown as DialoguePattern[]).flatMap((p) => p.responses.map((r) => r.text)));
    expect(patterns.flatMap((p) => p.responses.map((r) => r.text)).filter((t) => cart.has(t))).toEqual([]);
  });
  it('공통 엔진·기억·저장 코드에 캐릭터 이름이나 id가 하드코딩돼 있지 않다(콘텐츠 등록 파일 제외)', () => {
    const fs = require('node:fs') as unknown as { readdirSync(p: string): string[]; readFileSync(p: string, e: string): string };
    const hits: string[] = [];
    for (const dir of ['src/engines/dialogue', 'src/memory', 'src/storage', 'src/stores', 'src/lorebook']) {
      for (const f of fs.readdirSync(dir)) {
        if (!f.endsWith('.ts') || f === 'content.ts') continue;
        const t = fs.readFileSync(`${dir}/${f}`, 'utf8');
        // 주석은 제외하고 코드(문자열·정규식)에 캐릭터 id·이름이 있는지 본다
        const code = t.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').map((l) => l.replace(/\/\/.*$/, '')).join('\n');
        if (/cartethyia|aemeath|shorekeeper|카르티시아|에이메스|파수인/.test(code)) hits.push(`${dir}/${f}`);
      }
    }
    expect(hits).toEqual([]);
  });
});

describe('파수인 패턴 자체 검증: 입력 예시가 자기 패턴으로 연결된다', () => {
  const examplesOf = (p: DialoguePattern) => p.inputExamples.filter((e) => !e.startsWith('(') && !e.includes('{userName}'));
  const byId = new Map(patterns.map((p) => [p.id, p]));
  const prevOf = (p: DialoguePattern) => {
    const j = p.conditions.join(' ');
    const list = /(?:prev|recent)_pattern:(\S+)/.exec(j)?.[1]?.split('|')[0];
    const cat = /prev_category:([a-z|-]+)/.exec(j)?.[1]?.split('|')[0];
    const pick = list ? byId.get(list) : patterns.find((x) => x.category === (cat ?? 'daily') && x.scope.direct && x.responses.length >= 1 && !x.conditions.some((c) => /^(prev_|recent_)/.test(c)));
    return pick ?? patterns.find((x) => x.category === 'daily')!;
  };
  const targets = patterns.filter((p) => p.category !== 'fallback');
  it.each(targets.map((p) => [p.id, p] as const))('%s', (_id, p) => {
    const needsPrev = p.conditions.some((c) => /^(prev_|recent_)/.test(c) || c === 'rephrase' || c === 'repeat-prev' || c === 'rephrase-short');
    const group = p.conditions.find((c) => c.startsWith('group:'));
    const groupOnly = !p.scope.direct && p.scope.group;
    const wrong: string[] = [];
    for (const ex of examplesOf(p)) {
      const c = group || groupOnly
        ? charChat('shorekeeper', patterns, { callNames: ['파수인'], kind: 'group', participants: ['shorekeeper', 'aemeath'], targetId: group === 'group:targeted' ? 'shorekeeper' : group === 'group:other' ? 'aemeath' : null })
        : charChat('shorekeeper', patterns, { callNames: ['파수인'] });
      if (needsPrev) {
        const prev = prevOf(p);
        c.seedPrev(prev.responses[0]!.text, prev.id);
      }
      const asked = p.conditions.includes('utter:question') && !/[?？]$/.test(ex) ? ex + '?' : ex;
      const d = c.ask(asked)[0]!.debug!;
      if (d.patternId !== p.id) wrong.push(`「${ex}」→${d.patternId}`);
    }
    expect(wrong).toEqual([]);
  });
});

describe('파수인 기억 템플릿', () => {
  const t = tpl.templates as unknown as MemoryTemplates;
  it('에이메스·카르티시아와 같은 키 집합을 가지며 문장은 공유하지 않는다', () => {
    expect(Object.keys(t).sort()).toEqual(Object.keys(aemTpl.templates).sort());
    expect(Object.keys(t).sort()).toEqual(Object.keys(cartTpl.templates).sort());
    expect(Object.keys(t).sort()).toEqual(Object.keys(hsinTpl.templates).sort());
    expect(Object.keys(t).sort()).toEqual(Object.keys(lilyTpl.templates).sort());
    const a = new Set([...Object.values(aemTpl.templates as unknown as MemoryTemplates), ...Object.values(cartTpl.templates as unknown as MemoryTemplates), ...Object.values(hsinTpl.templates as unknown as MemoryTemplates), ...Object.values(lilyTpl.templates as unknown as MemoryTemplates)].flatMap((l) => l.map((x) => x.text)));
    expect(Object.values(t).flatMap((l) => l.map((x) => x.text)).filter((x) => a.has(x))).toEqual([]);
  });
  it('모든 템플릿은 슬롯을 채우면 변수가 남지 않고, "당신/의인"이 없다', () => {
    const slots = { value: '5월 10일', subject: '커피', list: '커피, 차', previous: '5월 9일', when: '내일', title: '시험', topic: '음악', term: '로야', kindLabel: '취미', to: '싫어하는', help: '119' };
    for (const [key, lines] of Object.entries(t)) for (const l of lines) {
      const out = renderTemplate(l.text, slots);
      expect(out, key).not.toBeNull();
      expect(out!, key).not.toMatch(/[{}]|당신|방랑자님/);
    }
  });
  it('엔진에 등록돼 있다', () => {
    expect(MEMORY_TEMPLATES.shorekeeper).toBeDefined();
    expect(CALL_NAMES.shorekeeper).toEqual(['파수인']);
  });
});
