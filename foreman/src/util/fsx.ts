// Small filesystem helpers: atomic writes that survive crashes mid-write (and Windows AV locks).
import fs from 'node:fs';
import path from 'node:path';

let tmpCounter = 0;

function sleepSync(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/** Write to a temp file in the same directory, fsync, then rename over the target. */
export function writeFileAtomic(file: string, data: string | Uint8Array): void {
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- dynamic path is intentional and constrained by caller/workspace boundary
  fs.mkdirSync(path.dirname(file), { recursive: true }); // nosemgrep -- dynamic path is intentional and constrained by caller/workspace boundary
  const tmp = `${file}.${process.pid}.${++tmpCounter}.tmp`;
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- dynamic path is intentional and constrained by caller/workspace boundary
  const fd = fs.openSync(tmp, 'w'); // nosemgrep -- dynamic path is intentional and constrained by caller/workspace boundary
  try {
    fs.writeSync(fd, typeof data === 'string' ? Buffer.from(data, 'utf8') : data);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  // On Windows a rename can fail transiently (EPERM/EBUSY) if a scanner holds the target open.
  for (let attempt = 0; ; attempt++) {
    try {
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- dynamic path is intentional and constrained by caller/workspace boundary
      fs.renameSync(tmp, file); // nosemgrep -- dynamic path is intentional and constrained by caller/workspace boundary
      return;
    } catch (e) {
      const code = (e as NodeJS.ErrnoException).code;
      if (attempt < 8 && (code === 'EPERM' || code === 'EBUSY' || code === 'EACCES')) {
        sleepSync(25 * (attempt + 1));
        continue;
      }
      try {
        fs.rmSync(tmp, { force: true });
      } catch {
        /* ignore */
      }
      throw e;
    }
  }
}

export function writeJsonAtomic(file: string, value: unknown): void {
  writeFileAtomic(file, JSON.stringify(value, null, 2) + '\n');
}

export function readJson<T>(file: string): T | undefined {
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- dynamic path is intentional and constrained by caller/workspace boundary
  if (!fs.existsSync(file)) return undefined; // nosemgrep -- dynamic path is intentional and constrained by caller/workspace boundary
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- dynamic path is intentional and constrained by caller/workspace boundary
  const raw = fs.readFileSync(file, 'utf8'); // nosemgrep -- dynamic path is intentional and constrained by caller/workspace boundary
  if (!raw.trim()) return undefined;
  return JSON.parse(raw) as T;
}

export function ensureDir(dir: string): string {
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- dynamic path is intentional and constrained by caller/workspace boundary
  fs.mkdirSync(dir, { recursive: true }); // nosemgrep -- dynamic path is intentional and constrained by caller/workspace boundary
  return dir;
}

/** True if `child` is `parent` or inside it (case-insensitive on Windows). */
export function isInsideOrEqual(child: string, parent: string): boolean {
  const norm = (p: string) => {
    let r = path.resolve(p);
    if (process.platform === 'win32') r = r.toLowerCase();
    return r.replace(/[\/]+$/, '');
  };
  const c = norm(child);
  const p = norm(parent);
  if (c === p) return true;
  const rel = path.relative(p, c);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}
