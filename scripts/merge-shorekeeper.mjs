#!/usr/bin/env node
/**
 * 파수인 패턴 배치(characters/shorekeeper/dialogues/batches/*.json)를 합쳐 draft-100.json(초기 100개)과
 * draft-500.json(전체)을 만든다. 배치 파일이 원본이고, 두 파일은 이 스크립트가 만든 산출물이다.
 *  - draft-100: 분류별로 고르게 뽑은 초기 검증용 100개(앱에 연결해 확인한 뒤 500개로 확장)
 *  - draft-500: 분류별 목표 수량을 검사하고 합친 전체. 앱이 읽는 파일은 draft-500.json 하나뿐이다.
 * 사용: node scripts/merge-shorekeeper.mjs [--check]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'characters/shorekeeper/dialogues');
const files = fs.readdirSync(path.join(dir, 'batches')).filter((f) => f.endsWith('.json')).sort();
const all = files.flatMap((f) => JSON.parse(fs.readFileSync(path.join(dir, 'batches', f), 'utf8')).patterns.map((p) => ({ ...p, _batch: f.split('-')[0] })));

/** 분류(user 버킷) 목표. 버킷 = 사용자 요구표의 11개 분류. */
const BUCKETS = {
  '기본 인사 및 일상 대화': { target: 73, match: (p) => p.category === 'greeting' || p.category === 'daily' },
  '캐릭터 자신과 과거': { target: 65, match: (p) => p.category === 'self' },
  '원작 세계관 및 사건': { target: 52, match: (p) => p.category === 'lore' },
  '다른 캐릭터와의 관계': { target: 40, match: (p) => p.category === 'others' && p.scope.direct },
  '취미·음식·관심사': { target: 40, match: (p) => p.category === 'interest' || p.category === 'life' },
  '감정 및 상태 표현': { target: 65, match: (p) => p.category === 'emotion' || p.category === 'comfort' },
  '사용자와의 관계 형성': { target: 50, match: (p) => p.category === 'relationship' || p.category === 'praise-thanks' },
  '문맥 연결 및 후속 대화': { target: 45, match: (p) => p.category === 'followup' },
  '시간 및 일상 이벤트': { target: 30, match: (p) => p.category === 'daily-time' },
  '단체 대화': { target: 25, match: (p) => p.category === 'others' && !p.scope.direct },
  '농담 및 기타': { target: 15, match: (p) => p.category === 'joke' || p.category === 'fallback' },
};
const counts = {};
const problems = [];
for (const [name, b] of Object.entries(BUCKETS)) {
  const list = all.filter(b.match);
  counts[name] = list.length;
  if (list.length !== b.target) problems.push(`${name}: ${list.length}/${b.target}`);
}
const ids = new Set(all.map((p) => p.id));
if (ids.size !== all.length) problems.push('ID 중복');
console.log(JSON.stringify(counts, null, 1), `합계 ${all.length}`);
if (problems.length) console.log('수량 불일치:', problems.join(' | '));
if (process.argv.includes('--check')) process.exit(problems.length ? 1 : 0);

const clean = ({ _batch, ...p }) => p;
const order = Object.keys(BUCKETS);
const bucketOf = (p) => order.find((n) => BUCKETS[n].match(p));
const sorted = [...all].sort((a, b) => order.indexOf(bucketOf(a)) - order.indexOf(bucketOf(b)) || a.id.localeCompare(b.id));

// 초기 100개: 분류 비율(약 20%)에 맞춰 각 버킷에서 고르게(등간격) 뽑는다. 폴백 2개는 항상 포함.
const take = {};
for (const n of order) take[n] = Math.round(BUCKETS[n].target * 0.2);
const diff = 100 - Object.values(take).reduce((a, b) => a + b, 0);
take['감정 및 상태 표현'] += diff;
const first100 = [];
for (const n of order) {
  const list = sorted.filter((p) => bucketOf(p) === n);
  const must = list.filter((p) => p.category === 'fallback');
  const rest = list.filter((p) => p.category !== 'fallback');
  const k = rest.length ? Math.max(0, take[n] - must.length) : 0;
  const picked = Array.from({ length: k }, (_, i) => rest[Math.min(rest.length - 1, Math.floor(((i + 0.5) * rest.length) / k))]);
  first100.push(...must, ...new Set(picked));
}
const meta = (extra) => ({ characterId: 'shorekeeper', status: 'draft', schema: 'src/types/characterData.ts DialoguePattern (초안)', createdAt: '2026-12-15', basis: 'research/characters/shorekeeper/research.md · speech-analysis.md · pattern-writing-guide.md', note: '개발 검증 목적의 초안이며 사용자 검수 완료가 아니다. 원작 대사를 복제하지 않고 새로 작성. 기준 시점은 재회 이후의 파수인(잠정).8 스토리 초반 영혼 열차의 파수인(잠정). 근거 표기: [원작 확인: S##] / [성향 기반 창작] / [Afterwave 가상 설정] / [AI 추정] / [재현도 불확실].', ...extra });
fs.writeFileSync(path.join(dir, 'draft-100.json'), JSON.stringify({ _meta: meta({ stage: 'initial-100', ids: first100.map((p) => p.id) }), patterns: first100.map(clean) }, null, 2) + '\n');
if (!problems.length || process.argv.includes('--partial')) fs.writeFileSync(path.join(dir, 'draft-500.json'), JSON.stringify({ _meta: meta({ stage: 'final-500', buckets: counts }), patterns: sorted.map(clean) }, null, 2) + '\n');
console.log(`draft-100: ${first100.length}개${problems.length ? '' : ', draft-500: ' + sorted.length + '개'}`);
