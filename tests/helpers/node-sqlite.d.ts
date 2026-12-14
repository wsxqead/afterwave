// @types/node 없이 테스트에서 쓰는 node:sqlite의 최소 선언
declare module 'node:sqlite' {
  export class DatabaseSync {
    constructor(path: string);
    exec(sql: string): void;
    prepare(sql: string): { run(...p: unknown[]): unknown; all(...p: unknown[]): unknown[] };
    close(): void;
  }
}
