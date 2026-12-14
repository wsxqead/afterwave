#!/usr/bin/env node
/**
 * local-assets/characters 폴더의 각 이미지에서 "실제 캐릭터가 차지하는 영역"(투명 여백 제외 경계 상자)을 측정해
 * src/features/assets/artMeta.ts 를 생성한다. 원본 이미지는 읽기만 하고 수정하지 않는다.
 *  - 외부 패키지 없음: 로컬 Chrome/Edge(headless)로 캔버스에서 알파 채널을 스캔한다.
 *  - 브라우저 경로: 환경변수 BROWSER_PATH 또는 Windows 기본 Edge/Chrome 경로.
 *  - 이미지를 교체했다면 다시 실행한다: node scripts/measure-art.mjs
 *  - 출력 파일은 이미지 자체가 아니라 숫자(비율)만 담는다.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const project = path.join(here, '..');
const root = path.join(project, 'local-assets', 'characters');
const OUT = path.join(project, 'src', 'features', 'assets', 'artMeta.ts');
const CANDIDATES = [
  process.env.BROWSER_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].filter(Boolean);
const browser = CANDIDATES.find((p) => fs.existsSync(p));
if (!browser) {
  console.error('[measure-art] Chrome/Edge를 찾지 못했습니다. BROWSER_PATH를 지정하세요.');
  process.exit(1);
}

const files = [];
for (const c of fs.readdirSync(root)) {
  const dir = path.join(root, c);
  if (!fs.statSync(dir).isDirectory()) continue;
  for (const f of fs.readdirSync(dir)) if (/^(portrait|bust|full-body|splash)\.(png|webp|jpg|jpeg)$/i.test(f)) files.push(`${c}/${f}`);
}

const server = http.createServer((req, res) => {
  if (req.url === '/') {
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end('<!doctype html><title>m</title>');
    return;
  }
  const p = path.join(root, decodeURIComponent(req.url.slice(1)));
  if (!p.startsWith(root) || !fs.existsSync(p)) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, { 'content-type': p.endsWith('.webp') ? 'image/webp' : 'image/png', 'access-control-allow-origin': '*' });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;

const port = 9555;
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'afterwave-measure-'));
const proc = spawn(browser, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', '--disable-gpu', origin + '/'], { stdio: 'ignore' });
let target;
for (let i = 0; i < 60 && !target; i++) {
  try {
    target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page' && t.url.startsWith(origin));
  } catch {
    // 브라우저가 아직 준비되지 않음 — 다시 시도
  }
  if (!target) await new Promise((r) => setTimeout(r, 250));
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pending = new Map();
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) pending.get(m.id)(m);
};
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });

await new Promise((r) => setTimeout(r, 800));
const expr = `(async () => {
  const out = {};
  for (const f of ${JSON.stringify(files)}) {
    const blob = await (await fetch(${JSON.stringify(origin)} + '/' + f)).blob();
    const bmp = await createImageBitmap(blob);
    const c = new OffscreenCanvas(bmp.width, bmp.height);
    const g = c.getContext('2d');
    g.drawImage(bmp, 0, 0);
    const { data, width, height } = g.getImageData(0, 0, bmp.width, bmp.height);
    let x0 = width, y0 = height, x1 = -1, y1 = -1;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    out[f] = { w: width, h: height, x0: x0 / width, y0: y0 / height, x1: (x1 + 1) / width, y1: (y1 + 1) / height };
  }
  return JSON.stringify(out);
})()`;
const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
const raw = r.result?.result?.value;
const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
ws.close();
proc.kill();
server.close();
if (!data) {
  console.error('[measure-art] 측정 실패', JSON.stringify(r).slice(0, 300));
  process.exit(1);
}

if (data.message) { console.error('[measure-art] 브라우저 오류:', data.message); process.exit(1); }
const KIND = { portrait: 'portrait', bust: 'bust', 'full-body': 'fullBody', splash: 'splash' };
const byChar = {};
for (const [f, m] of Object.entries(data)) {
  const [c, name] = f.split('/');
  const kind = KIND[name.replace(/\.\w+$/, '')];
  (byChar[c] ||= {})[kind] = m;
}
const r4 = (n) => Number(n.toFixed(4));
const lines = [];
for (const c of Object.keys(byChar).sort()) {
  lines.push(`  ${JSON.stringify(c)}: {`);
  for (const k of ['portrait', 'bust', 'fullBody', 'splash']) {
    const m = byChar[c][k];
    if (m) lines.push(`    ${k}: { w: ${m.w}, h: ${m.h}, x0: ${r4(m.x0)}, y0: ${r4(m.y0)}, x1: ${r4(m.x1)}, y1: ${r4(m.y1)} },`);
  }
  lines.push('  },');
}
fs.writeFileSync(
  OUT,
  `// 이미지 표시 메타데이터(숫자만 포함). \`node scripts/measure-art.mjs\`로 생성 — 직접 수정하지 마세요.
// 각 이미지에서 투명하지 않은 영역(실제 캐릭터)의 경계 상자를 이미지 크기에 대한 비율(0~1)로 기록한다.
// 투명 여백이 큰 이미지(예: 릴리 전신)를 캐릭터 영역 기준으로 크기·위치를 맞추는 데 쓴다. 원본 이미지는 수정하지 않는다.
import type { ArtMetaMap } from './types';

export const artMeta: ArtMetaMap = {
${lines.join('\n')}
};
`,
);
console.log(`[measure-art] ${files.length}장 측정 → ${path.relative(project, OUT)}`);
