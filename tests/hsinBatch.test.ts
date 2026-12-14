import { describe, expect, it } from 'vitest';
import type { DialoguePattern } from '@/types/characterData';
import { charChat } from './helpers/charChat';
import { lintPatterns, ratios } from './helpers/patternLint';
import { HSIN_ORIGINAL_LINES, HSIN_BANNED } from './helpers/hsinLint';

// 패턴 작성 중 임시 검사. LINT_BATCH=<characters/hsin/dialogues/batches/xxx.json> 일 때만 실행한다.
declare const process: { env: Record<string, string | undefined>; cwd(): string };
declare const require: (id: string) => { readFileSync(path: string, enc: string): string; readdirSync(path: string): string[] };
const target = process.env.LINT_BATCH;

describe.skipIf(!target)('여우의 별자리 패턴 배치 검사(작성용)', () => {
  const fs = require('node:fs');
  const dir = 'characters/hsin/dialogues/batches';
  const read = (f: string) => (JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8')) as { patterns: DialoguePattern[] }).patterns;
  const all = target ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')).flatMap(read) : [];
  const mine = target ? read(target.split('/').pop()!) : [];
  it('형식·중복·품질(린트)', () => {
    expect(lintPatterns(mine, all, { characterId: 'hsin', requireBasisTag: true, originalLines: HSIN_ORIGINAL_LINES, banned: HSIN_BANNED })).toEqual([]);
  });
  it('응답 지표(참고)', () => {
    const r = ratios(mine);
    console.log('감정', JSON.stringify(r.emotion), '질문형', r.question.toFixed(2), '상담원식', r.counselor.toFixed(2), '패턴', mine.length);
    expect(r.counselor).toBeLessThan(0.08);
  });
  it('자기 매칭(참고): 입력 예시가 자기 패턴으로 연결되는 비율', () => {
    const miss: string[] = [];
    let total = 0;
    for (const p of mine.filter((x) => x.category !== 'fallback')) {
      const needsPrev = p.conditions.some((c) => /^(prev_|recent_)/.test(c) || c === 'rephrase' || c === 'repeat-prev');
      const group = p.conditions.find((c) => c.startsWith('group:')) || (!p.scope.direct && p.scope.group);
      if (needsPrev) continue; // 후속·문맥 조건은 병합 후 통합 시험에서 확인
      for (const ex of p.inputExamples.filter((e) => !e.startsWith('(') && !e.includes('{userName}'))) {
        total++;
        const c = group ? charChat('hsin', all, { callNames: ['여우의 별자리'], kind: 'group', participants: ['hsin', 'lily'], targetId: typeof group === 'string' && group === 'group:targeted' ? 'hsin' : null }) : charChat('hsin', all, { callNames: ['여우의 별자리'] });
        const asked = p.conditions.includes('utter:question') && !/[?？]$/.test(ex) ? ex + '?' : ex;
        const d = c.ask(asked)[0]!.debug!;
        if (d.patternId !== p.id) miss.push(`${p.id} 「${ex}」→${d.patternId?.replace('hsin.', '')}(${d.score})`);
      }
    }
    console.log(`자기 매칭 ${total - miss.length}/${total}\n${miss.slice(0, 60).join('\n')}`);
    expect(true).toBe(true);
  });
});
