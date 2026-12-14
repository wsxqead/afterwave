#!/usr/bin/env node
/**
 * 대화 패턴 JSON → 검토용 Markdown (ChatGPT/Gemini/사람 검수용). JSON이 원본이며 Markdown은 항상 여기서 생성한다.
 *   npm run export:review              draft-100(전체·신규·변경·재현도 불확실) + draft-30(기준본) 검토용 Markdown 생성
 *   npm run export:review -- --check   Markdown이 JSON과 일치하는지만 확인(다르면 종료코드 1)
 *   node scripts/export-review.mjs <input.json> [output.md]   (하나의 JSON만 전체 검토용으로 변환)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const CHECK = process.argv.includes('--check');
const dir = path.join(here, '..', 'characters', 'aemeath', 'dialogues');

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
  'praise-thanks': '감사·칭찬',
  fallback: '매칭 실패·재질문',
};
const esc = (s) => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const list = (a) => (a?.length ? a.map((x) => `\`${x}\``).join(', ') : '—');

export function render(data, input) {
  const { _meta: m, patterns } = data;
  const out = [];
  out.push(`# ${m.characterId} 대화 패턴 ${patterns.length}개 — 검토용 (자동 생성)`);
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
  const stem = path.basename(input, '.json');
  if (m.expansion500) out.push(`- Phase 1-6 신규 ${Object.values(m.expansion500).flat().length}개 분류: ${Object.entries(m.expansion500).map(([k, v]) => `${k} ${v.length}`).join(' · ')}`);
  else if (m.expansion250) out.push(`- Phase 1-5 신규 150개 분류: ${Object.entries(m.expansion250).map(([k, v]) => `${k} ${v.length}`).join(' · ')}`);
  else if (m.expansion) out.push(`- Phase 1-4 신규 70개 분류: ${Object.entries(m.expansion).map(([k, v]) => `${k} ${v.length}`).join(' · ')}`);
  if (stem !== 'draft-30') out.push(`- 함께 생성되는 자료: \`${stem}.new.md\`(신규) · \`${stem}.changes.md\`(변경한 기존 대사) · \`${stem}.uncertain.md\`(재현도 불확실)`);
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

const load = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const loadWithBase = () => ({ d100: load(path.join(dir, 'draft-100.json')), d30: load(path.join(dir, 'draft-30.json')) });
const load500 = () => ({ cur: load(path.join(dir, 'draft-500.json')), prev: load(path.join(dir, 'draft-250.json')) });
const load250 = () => ({ cur: load(path.join(dir, 'draft-250.json')), prev: load(path.join(dir, 'draft-100.json')) });


/** 신규 70개만 (분류별 묶음) */
function renderNew({ d100 }, key = 'expansion', file = 'draft-100.json', count = 70) {
  const out = [`# 에이메스 신규 대화 패턴 ${count}개 — 검토용 (자동 생성)`, ''];
  out.push(`> JSON(\`${file}\`)에서 자동 생성. 직접 수정 금지. 전부 draft(검수 전)이며 근거 수준은 패턴별 reviewNote의 태그([원작 확인]·[성향 기반 창작]·[Afterwave 가상 설정]·[AI 추정]·[재현도 불확실])를 보세요.`, '');
  if (d100._meta.expansion250Mapping && key === 'expansion250') {
    out.push('## 기존 500개 분류 체계와의 대응', '', '| 이번 확장 분류 | 500개 체계(docs/02) 대응 |', '| --- | --- |');
    for (const [k, v] of Object.entries(d100._meta.expansion250Mapping)) out.push(`| ${k} | ${v} |`);
    out.push('');
  }
  const byId = new Map(d100.patterns.map((p) => [p.id, p]));
  for (const [cls, ids] of Object.entries(d100._meta[key])) {
    out.push(`## ${cls} (${ids.length}개)`, '');
    for (const id of ids) {
      const p = byId.get(id);
      out.push(`### ${p.id} — ${esc(p.intent)}`, '');
      out.push(`- 입력 예시: ${p.inputExamples.map((x) => `「${x}」`).join(' ')}`);
      if (p.conditions.length) out.push(`- 조건: ${list(p.conditions)}`);
      out.push(`- 근거 수준: ${p.reviewNote}`, '');
      out.push('| # | 감정 | 응답 |', '| ---: | --- | --- |');
      p.responses.forEach((r, i) => out.push(`| ${i + 1} | ${r.emotion} | ${esc(r.text)} |`));
      out.push('');
    }
  }
  return out.join('\n');
}

const diffList = (label, a, b, out) => {
  const add = b.filter((x) => !a.includes(x));
  const del = a.filter((x) => !b.includes(x));
  if (add.length) out.push(`- ${label} 추가: ${add.map((x) => `\`${x}\``).join(', ')}`);
  if (del.length) out.push(`- ${label} 삭제: ${del.map((x) => `\`${x}\``).join(', ')}`);
};

/** 기준본(draft-30)과 비교한 기존 30개의 변경 내용 */
function renderChanges({ d100, d30 }, names = { base: 'draft-30.json', cur: 'draft-100.json', phase: 'Phase 1-3', n: 30 }) {
  const out = [`# 변경한 기존 에이메스 패턴 — ${names.base} 대비 (자동 생성)`, ''];
  out.push(`> \`${names.base}\`(${names.phase} 고정 기준본)과 \`${names.cur}\`의 앞 ${names.n}개를 비교해 자동 생성. ID는 모두 유지되고 삭제된 패턴은 없습니다.`, '');
  const cur = new Map(d100.patterns.map((p) => [p.id, p]));
  let changed = 0;
  const body = [];
  for (const old of d30.patterns) {
    const now = cur.get(old.id);
    const lines = [];
    if (old.intent !== now.intent) lines.push(`- 의도: 「${old.intent}」 → 「${now.intent}」`);
    diffList('입력 예시', old.inputExamples, now.inputExamples, lines);
    diffList('키워드', old.keywords, now.keywords, lines);
    diffList('제외 키워드', old.excludeKeywords, now.excludeKeywords, lines);
    diffList('조건', old.conditions, now.conditions, lines);
    diffList('후속 주제', old.followUpTopics ?? [], now.followUpTopics ?? [], lines);
    const n = Math.max(old.responses.length, now.responses.length);
    for (let i = 0; i < n; i++) {
      const a = old.responses[i];
      const b = now.responses[i];
      if (!a) lines.push(`- 응답 ${i + 1} **추가** (${b.emotion}): ${esc(b.text)}`);
      else if (!b) lines.push(`- 응답 ${i + 1} **삭제**: ${esc(a.text)}`);
      else if (a.text !== b.text || a.emotion !== b.emotion)
        lines.push(`- 응답 ${i + 1}: ${a.emotion === b.emotion ? '' : `(감정 ${a.emotion} → ${b.emotion}) `}\n  - 이전: ${esc(a.text)}\n  - 이후: ${esc(b.text)}`);
    }
    if ((old.reviewNote ?? '') !== (now.reviewNote ?? '')) lines.push(`- 사유/메모: ${now.reviewNote}`);
    if (!lines.length) continue;
    changed++;
    body.push(`## ${old.id} — ${esc(now.intent)}`, '', ...lines, '');
  }
  out.push(`변경된 기존 패턴: **${changed}개 / ${names.n}개**`, '', ...body);
  return out.join('\n');
}

/** 재현도 불확실 표기가 있는 패턴 */
function renderUncertain({ d100 }, note = '') {
  const out = ['# 캐릭터 재현도가 불확실한 대사 목록 (자동 생성)', ''];
  out.push('> reviewNote에 **[재현도 불확실]** 이 표기된 패턴입니다. 원작 근거가 없거나(또는 부족해) 에이메스다운지 사용자 검수가 특히 필요한 항목입니다. 표기가 없는 나머지 신규 패턴도 모두 [AI 추정]입니다.', '');
  const ps = d100.patterns.filter((p) => (p.reviewNote ?? '').includes('[재현도 불확실]'));
  out.push(`해당 패턴: **${ps.length}개**${note}`, '');
  for (const p of ps) {
    out.push(`## ${p.id} — ${esc(p.intent)}`, '', `- 사유: ${p.reviewNote}`);
    p.responses.forEach((r, i) => out.push(`- 응답 ${i + 1} (${r.emotion}): ${esc(r.text)}`));
    out.push('');
  }
  return out.join('\n');
}

const jobs = [];
if (args[0]) {
  const input = path.resolve(args[0]);
  jobs.push({ output: path.resolve(args[1] ?? input.replace(/\.json$/, '.review.md')), make: () => render(load(input), input) });
} else {
  const p100 = path.join(dir, 'draft-100.json');
  const p30 = path.join(dir, 'draft-30.json');
  jobs.push(
    { output: p100.replace(/\.json$/, '.review.md'), make: () => render(load(p100), p100) },
    { output: p100.replace(/\.json$/, '.new.md'), make: () => renderNew(loadWithBase()) },
    { output: p100.replace(/\.json$/, '.changes.md'), make: () => renderChanges(loadWithBase()) },
    { output: p100.replace(/\.json$/, '.uncertain.md'), make: () => renderUncertain(loadWithBase()) },
    { output: p30.replace(/\.json$/, '.review.md'), make: () => render(load(p30), p30) },
  );
  const p250 = path.join(dir, 'draft-250.json');
  jobs.push(
    { output: p250.replace(/\.json$/, '.review.md'), make: () => render(load(p250), p250) },
    { output: p250.replace(/\.json$/, '.new.md'), make: () => renderNew({ d100: load250().cur }, 'expansion250', 'draft-250.json', 150) },
    { output: p250.replace(/\.json$/, '.changes.md'), make: () => renderChanges({ d100: load250().cur, d30: load250().prev }, { base: 'draft-100.json', cur: 'draft-250.json', phase: 'Phase 1-4', n: 100 }) },
    { output: p250.replace(/\.json$/, '.uncertain.md'), make: () => renderUncertain({ d100: load250().cur }, ' (이 중 기존 100개에서 다시 검토한 항목은 reviewNote의 "Phase 1-5:" 부분 참조)') },
  );
  const p500 = path.join(dir, 'draft-500.json');
  jobs.push(
    { output: p500.replace(/\.json$/, '.review.md'), make: () => render(load(p500), p500) },
    { output: p500.replace(/\.json$/, '.new.md'), make: () => renderNew({ d100: load500().cur }, 'expansion500', 'draft-500.json', 250) },
    { output: p500.replace(/\.json$/, '.changes.md'), make: () => renderChanges({ d100: load500().cur, d30: load500().prev }, { base: 'draft-250.json', cur: 'draft-500.json', phase: 'Phase 1-5', n: 250 }) },
    { output: p500.replace(/\.json$/, '.uncertain.md'), make: () => renderUncertain({ d100: load500().cur }, ' (신규 250개와 수정한 기존 패턴 중 표기된 항목 포함)') },
  );
}

let bad = 0;
for (const job of jobs) {
  const md = job.make();
  if (CHECK) {
    const cur = fs.existsSync(job.output) ? fs.readFileSync(job.output, 'utf8') : '';
    if (cur !== md) {
      console.error(`[review] ${path.basename(job.output)}가 JSON과 다릅니다. npm run export:review 를 실행하세요.`);
      bad++;
    }
  } else {
    fs.writeFileSync(job.output, md);
    console.log(`[review] ${path.relative(process.cwd(), job.output)} 생성 (${md.length}자)`);
  }
}
if (CHECK) {
  if (bad) process.exit(1);
  console.log('[review] 최신 상태입니다.');
}
