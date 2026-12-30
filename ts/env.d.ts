// Ambient minimal Node declarations for zero-dependency strict TypeScript checks.

declare const Buffer: {
  from(input: string, encoding?: 'utf8' | 'utf-8'): Uint8Array<ArrayBuffer> & {
    toString(encoding?: 'utf8' | 'utf-8'): string;
    equals(other: Uint8Array): boolean;
  };
  from(input: ArrayBuffer | ArrayLike<number>): Uint8Array<ArrayBuffer> & {
    toString(encoding?: 'utf8' | 'utf-8'): string;
    equals(other: Uint8Array): boolean;
  };
};

declare const process: {
  argv: string[];
  env: Record<string, string | undefined>;
  cwd(): string;
  exit(code?: number): never;
  stderr: { write(chunk: string): boolean };
  stdout: { write(chunk: string): boolean };
};

declare module 'node:assert/strict' {
  function ok(value: unknown, message?: string | Error): asserts value;
  function equal<T>(actual: unknown, expected: T, message?: string | Error): asserts actual is T;
  function notEqual(actual: unknown, expected: unknown, message?: string | Error): void;
  function deepEqual<T>(actual: unknown, expected: T, message?: string | Error): asserts actual is T;
  function match(string: string, regexp: RegExp, message?: string | Error): void;
  function doesNotMatch(string: string, regexp: RegExp, message?: string | Error): void;
  const assert: {
    (value: unknown, message?: string | Error): asserts value;
    ok: typeof ok;
    equal: typeof equal;
    notEqual: typeof notEqual;
    deepEqual: typeof deepEqual;
    match: typeof match;
    doesNotMatch: typeof doesNotMatch;
  };
  export default assert;
}

declare module 'node:child_process' {
  export interface ExecFileSyncOptions {
    cwd?: string;
    input?: string | Uint8Array;
    encoding?: 'utf-8' | 'utf8';
    stdio?: 'pipe' | 'inherit' | Array<'pipe' | 'inherit' | 'ignore'>;
    env?: Record<string, string | undefined>;
  }
  export function execFileSync(
    file: string,
    args?: readonly string[],
    options?: ExecFileSyncOptions & { encoding: 'utf-8' | 'utf8' },
  ): string;
  export function execFileSync(
    file: string,
    args?: readonly string[],
    options?: ExecFileSyncOptions,
  ): Uint8Array;
}

declare module 'node:fs' {
  export interface Dirent {
    name: string;
    isDirectory(): boolean;
    isFile(): boolean;
  }
  export function existsSync(path: string): boolean;
  export function mkdirSync(path: string, options?: { recursive?: boolean }): string | undefined;
  export function readdirSync(path: string): string[];
  export function readdirSync(path: string, options: { withFileTypes: true }): Dirent[];
  export function readFileSync(path: string, encoding: 'utf-8' | 'utf8'): string;
  export function readFileSync(path: string): Uint8Array & { equals(other: Uint8Array): boolean };
  export function statSync(path: string): { size: number; isFile(): boolean; isDirectory(): boolean };
  export function writeFileSync(path: string, data: string | Uint8Array, encoding?: 'utf-8' | 'utf8'): void;
}

declare module 'node:path' {
  export function basename(p: string, suffix?: string): string;
  export function dirname(p: string): string;
  export function extname(p: string): string;
  export function join(...paths: string[]): string;
  export function resolve(...paths: string[]): string;
  export function relative(from: string, to: string): string;
  const path: {
    basename: typeof basename;
    dirname: typeof dirname;
    extname: typeof extname;
    join: typeof join;
    resolve: typeof resolve;
    relative: typeof relative;
  };
  export default path;
}

declare module 'node:test' {
  export interface TestContext {
    name: string;
  }
  export function describe(name: string, fn: () => void): void;
  export function test(name: string, fn: (t: TestContext) => void | Promise<void>): Promise<void>;
  export default test;
}

declare module 'node:url' {
  export function fileURLToPath(url: string | URL): string;
}
