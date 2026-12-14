#!/usr/bin/env node
/**
 * local-assets/ 를 스캔해 Metro 호환 정적 참조 모듈(src/generated/localAssets.ts)을 생성한다.
 *  - 파일이 없어도(디렉터리 자체가 없어도) 항상 유효한 모듈을 만든다 → 깨끗한 환경에서도 번들 가능.
 *  - 생성 모듈과 local-assets/ 이미지는 Git에서 제외된다.
 * 사용: npm run assets          (다른 npm 스크립트의 pre-hook으로도 자동 실행)
 *       node scripts/gen-local-assets.mjs --root <dir> --out <file> [--quiet]
 * 규칙 문서: local-assets/README.md
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const opt = (name, def) => {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : def;
};
const QUIET = argv.includes('--quiet');
const PROJECT = path.resolve(opt('--project', path.join(here, '..')));
const ROOT = path.resolve(opt('--root', path.join(PROJECT, 'local-assets')));
const OUT = path.resolve(opt('--out', path.join(PROJECT, 'src', 'generated', 'localAssets.ts')));

/** 확장자 우선순위 (앞쪽 우선). 같은 이름의 파일이 여럿이면 앞쪽만 사용하고 나머지는 경고한다. */
export const EXT_PRIORITY = ['png', 'webp', 'jpg', 'jpeg'];
/** 파일명(확장자 제외) → 자산 종류. 대소문자 무시. */
export const KIND_ALIASES = {
  portrait: 'portrait',
  bust: 'bust',
  splash: 'splash',
  'full-body': 'fullBody',
  fullbody: 'fullBody',
  full_body: 'fullBody',
  sprite: 'fullBody',
  background: 'background',
  bg: 'background',
};
export const EMOTIONS = ['neutral', 'happy', 'smile', 'surprised', 'sad', 'worried', 'serious', 'embarrassed', 'angry', 'thoughtful'];

const log = (...a) => !QUIET && console.log('[assets]', ...a);
const warn = (...a) => console.warn('[assets] 경고:', ...a);

function listFiles(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
}

/** 한 디렉터리 안의 후보 파일 중 확장자 우선순위가 가장 높은 것을 이름별로 고른다. */
function pickByName(dir, resolveName) {
  const picked = new Map(); // key -> {file, rank}
  for (const e of listFiles(dir)) {
    if (!e.isFile()) continue;
    const m = /^(.+)\.([A-Za-z0-9]+)$/.exec(e.name);
    if (!m) continue;
    const key = resolveName(m[1].toLowerCase());
    const rank = EXT_PRIORITY.indexOf(m[2].toLowerCase());
    if (!key || rank < 0) {
      if (!/^(readme|manifest|\.gitkeep)/i.test(e.name) && !/\.(json|md|txt)$/i.test(e.name))
        warn(`무시됨(이름/확장자 규칙 불일치): ${path.relative(ROOT, path.join(dir, e.name))}`);
      continue;
    }
    const full = path.join(dir, e.name);
    if (fs.statSync(full).size === 0) {
      warn(`무시됨(빈 파일): ${path.relative(ROOT, full)}`);
      continue;
    }
    const prev = picked.get(key);
    if (!prev) picked.set(key, { file: full, rank });
    else if (rank < prev.rank) {
      warn(`${key}: ${path.basename(prev.file)} 대신 ${e.name} 사용 (확장자 우선순위)`);
      picked.set(key, { file: full, rank });
    } else warn(`${key}: ${e.name} 무시 (${path.basename(prev.file)} 우선)`);
  }
  return picked;
}

export function scan(root = ROOT) {
  const result = {}; // id -> { kind: file, expressions: {emotion: file} }
  const charsDir = path.join(root, 'characters');
  for (const d of listFiles(charsDir)) {
    if (!d.isDirectory()) continue;
    if (!/^[a-z0-9-]+$/.test(d.name)) {
      warn(`무시됨(캐릭터 폴더명은 소문자/숫자/하이픈): ${d.name}`);
      continue;
    }
    const base = path.join(charsDir, d.name);
    const entry = {};
    for (const [key, { file }] of pickByName(base, (n) => KIND_ALIASES[n])) entry[key] = file;
    const exprDir = path.join(base, 'expressions');
    const expr = {};
    for (const [key, { file }] of pickByName(exprDir, (n) => (EMOTIONS.includes(n) ? n : null))) expr[key] = file;
    if (Object.keys(expr).length) entry.expressions = expr;
    if (Object.keys(entry).length) result[d.name] = entry;
  }
  return result;
}

export function render(found, outFile = OUT) {
  const rel = (f) => path.relative(path.dirname(outFile), f).split(path.sep).join('/');
  const q = (f) => `require(${JSON.stringify(rel(f))})`;
  const lines = [];
  for (const id of Object.keys(found).sort()) {
    const e = found[id];
    lines.push(`  ${JSON.stringify(id)}: {`);
    for (const k of ['portrait', 'bust', 'splash', 'fullBody', 'background']) if (e[k]) lines.push(`    ${k}: ${q(e[k])},`);
    if (e.expressions) {
      lines.push('    expressions: {');
      for (const em of EMOTIONS) if (e.expressions[em]) lines.push(`      ${em}: ${q(e.expressions[em])},`);
      lines.push('    },');
    }
    lines.push('  },');
  }
  return `/* eslint-disable */
// 자동 생성 파일 — 직접 수정하지 마세요. \`npm run assets\`로 갱신합니다. (Git 제외)
// 원본: local-assets/ (개인 리소스, Git 제외). 규칙: local-assets/README.md
import type { LocalAssetMap } from '../features/assets/types';

export const localAssets: LocalAssetMap = {
${lines.join('\n')}${lines.length ? '\n' : ''}};
`;
}

function main() {
  const found = scan();
  const text = render(found);
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const prev = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : null;
  if (prev !== text) fs.writeFileSync(OUT, text); // 변경 없으면 다시 쓰지 않아 Metro 재번들을 피한다
  const n = Object.values(found).reduce(
    (s, e) => s + Object.keys(e).filter((k) => k !== 'expressions').length + Object.keys(e.expressions ?? {}).length,
    0,
  );
  log(`${Object.keys(found).length}명 / 이미지 ${n}장 ${prev === text ? '(변경 없음)' : '→ ' + path.relative(PROJECT, OUT) + ' 갱신'}`);
  for (const id of Object.keys(found).sort()) {
    const e = found[id];
    log(
      `  ${id}: ${
        Object.keys(e)
          .filter((k) => k !== 'expressions')
          .join(', ') || '-'
      }${e.expressions ? ' | expressions: ' + Object.keys(e.expressions).join(', ') : ''}`,
    );
  }
  if (Object.keys(found).length === 0) log('local-assets/에 이미지가 없습니다. 모든 화면은 placeholder로 표시됩니다.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
