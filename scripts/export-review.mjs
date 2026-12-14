#!/usr/bin/env node
/**
 * 대화 패턴 JSON → 검토용 Markdown (ChatGPT/Gemini/사람 검수용). JSON이 원본이며 Markdown은 항상 여기서 생성한다.
 *   npm run export:review              characters/aemeath/dialogues/draft-30.json → draft-30.review.md
 *   npm run export:review -- --check   Markdown이 JSON과 일치하는지만 확인(다르면 종료코드 1)
 *   node scripts/export-review.mjs <input.json> [output.md]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const CHECK = process.argv.includes('--check');
const input = path.resolve(args[0] ?? path.join(here, '..', 'characters', 'aemeath', 'dialogues', 'draft-30.json'));
const output = path.resolve(args[1] ?? input.replace(/\.json$/, '.review.md'));

const CATEGORY_LABEL = {
  greeting: '인사·첫 만남',
  'daily-time': '일상(시간대)',
  daily: '일상',
  life: '음식·생활',
  interest: '음악·관심사',
  comfort: '고민·위로',
  joke: '장난',
  emotion: '감정',
  self: '캐릭터 자신',
  lore: '원작 설정',
  relationship: '관계',
  followup: '후속 대화',
  fallback: '매칭 실패·재질문',
};
const esc = (s) => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const list = (a) => (a?.length ? a.map((x) => `\`${x}\``).join(', ') : '—');

export function render(data) {
  const { _meta: m, patterns } = data;
  const out = [];
  out.push(`# ${m.characterId} 대표 대화 패턴 — 검토용 (자동 생성)`);
  out.push('');
  out.push(
    '> **이 파일은 JSON에서 자동 생성됩니다. 직접 수정하지 마세요.** 수정은 JSON에서 하고 `npm run export:review`로 다시 생성합니다.',
  );
  out.push(
    `> 원본: \`characters/${m.characterId}/dialogues/${path.basename(input)}\` · 상태: **${m.status}** (검수 완료 아님, 앱에는 개발 검증용으로 시험 연결됨)`,
  );
  out.push('');
  out.push(`- 패턴 ${patterns.length}개 / 응답 후보 ${patterns.reduce((s, p) => s + p.responses.length, 0)}개`);
  out.push(`- 비고: ${m.note}`);
  out.push(
    `- 템플릿 변수: ${
      Object.entries(m.templateVariables ?? {})
        .map(([k, v]) => `\`{${k}}\` = ${v}`)
        .join('; ') || '없음'
    }`,
  );
  out.push(
    '- 근거 표기: `basis`는 연구 문서 위치/출처 ID, `reviewNote`에 **[AI 추정]** 또는 근거 수준이 적혀 있습니다. 근거가 `speech-analysis.md`만이면 말투 분석(자료 등급 B, 일부 AI 추정)에 기댄 것입니다.',
  );
  out.push('');
  out.push('## 검토 요청 사항');
  out.push('1. 에이메스(한국어판)의 말투로 자연스러운가? (해요체, 1인칭 저/전, 가벼운 어조)');
  out.push('2. 원작 설정과 충돌하거나 단정하는 표현이 있는가?');
  out.push('3. 응답 후보 사이에 톤 차이가 충분한가? 과한 감탄/장난은 없는가?');
  out.push('4. 사용자 입력 예시가 부족하거나 잘못 매칭될 만한 표현은?');
  out.push('');
  out.push('## 목록');
  out.push('| ID | 분류 | 의도 | 응답 수 | 범위 |');
  out.push('| --- | --- | --- | ---: | --- |');
  for (const p of patterns)
    out.push(
      `| ${p.id} | ${CATEGORY_LABEL[p.category] ?? p.category} | ${esc(p.intent)} | ${p.responses.length} | ${p.scope.direct ? '개인' : ''}${p.scope.direct && p.scope.group ? '·' : ''}${p.scope.group ? '단체' : ''} |`,
    );
  out.push('');
  for (const p of patterns) {
    out.push(`## ${p.id} — ${esc(p.intent)}`);
    out.push('');
    out.push(
      `- 분류: ${CATEGORY_LABEL[p.category] ?? p.category} (\`${p.category}\`) · 검수 상태: **${p.review}** · 범위: 개인 ${p.scope.direct ? 'O' : 'X'} / 단체 ${p.scope.group ? 'O' : 'X'}`,
    );
    out.push(`- 사용자 입력 예시: ${p.inputExamples.map((x) => `「${x}」`).join(' ')}`);
    out.push(`- 키워드: ${list(p.keywords)} · 제외 키워드: ${list(p.excludeKeywords)}`);
    out.push(`- 문맥 조건: ${list(p.conditions)}`);
    if (p.followUpTopics?.length) out.push(`- 후속 주제: ${p.followUpTopics.join(', ')}`);
    if (p.memoryRule) out.push(`- 기억 규칙: ${p.memoryRule}`);
    out.push(`- 원작 근거(basis): ${p.basis.map((b) => `\`${b}\``).join(', ')}`);
    if (p.reviewNote) out.push(`- 메모/추정 여부: ${p.reviewNote}`);
    out.push('');
    out.push('| # | 감정 | 응답 |');
    out.push('| ---: | --- | --- |');
    p.responses.forEach((r, i) => out.push(`| ${i + 1} | ${r.emotion} | ${esc(r.text)} |`));
    out.push('');
  }
  return out.join('\n');
}

const md = render(JSON.parse(fs.readFileSync(input, 'utf8')));
if (CHECK) {
  const cur = fs.existsSync(output) ? fs.readFileSync(output, 'utf8') : '';
  if (cur !== md) {
    console.error(`[review] ${path.basename(output)}가 JSON과 다릅니다. npm run export:review 를 실행하세요.`);
    process.exit(1);
  }
  console.log('[review] 최신 상태입니다.');
} else {
  fs.writeFileSync(output, md);
  console.log(`[review] ${path.relative(process.cwd(), output)} 생성 (${md.length}자)`);
}
