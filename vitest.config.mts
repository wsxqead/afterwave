import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Windows에서 cwd의 드라이브 문자 대소문자가 다르면(i: / I:) 모듈 인스턴스가 분리되므로 실제 경로로 정규화한다.
const root = realpathSync.native(process.cwd());

export default defineConfig({
  root,
  resolve: { alias: [{ find: /^@\//, replacement: fileURLToPath(new URL('./src/', import.meta.url)) }] },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
