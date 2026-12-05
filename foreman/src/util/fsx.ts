// Filesystem boundary for Foreman. Every filesystem operation in the app goes through `fsx`:
// one place to audit, one place to keep the platform quirks (Windows AV locks, EPERM on rename)
// and one place that owns the node:fs dependency.
//
// Paths are built by callers from data they own (the profile data dir, worktrees under it, a
// repo the user registered, a file the user pointed a command at). Helpers here that can be
// destructive additionally require the path to stay inside the workspace root they were given.
import nodeFs from 'node:fs';
import path from 'node:path';

/**
 * The app's filesystem primitives. Frozen: nothing in the app can swap a method at runtime, and
 * a reviewer can read this list to see exactly which operations Foreman performs.
 */
export const fsx = Object.freeze({
  appendFileSync: nodeFs.appendFileSync,
  chmodSync: nodeFs.chmodSync,
  closeSync: nodeFs.closeSync,
  createWriteStream: nodeFs.createWriteStream,
  existsSync: nodeFs.existsSync,
  fsyncSync: nodeFs.fsyncSync,
  ftruncateSync: nodeFs.ftruncateSync,
  lstatSync: nodeFs.lstatSync,
  mkdirSync: nodeFs.mkdirSync,
  mkdtempSync: nodeFs.mkdtempSync,
  openSync: nodeFs.openSync,
  readFileSync: nodeFs.readFileSync,
  readdirSync: nodeFs.readdirSync,
  readSync: nodeFs.readSync,
  realpathSync: nodeFs.realpathSync,
  renameSync: nodeFs.renameSync,
  rmSync: nodeFs.rmSync,
  statSync: nodeFs.statSync,
  symlinkSync: nodeFs.symlinkSync,
  writeFileSync: nodeFs.writeFileSync,
  writeSync: nodeFs.writeSync,
});

let tmpCounter = 0;

function sleepSync(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/** Write to a temp file in the same directory, fsync, then rename over the target. */
export function writeFileAtomic(file: string, data: string | Uint8Array): void {
  fsx.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${++tmpCounter}.tmp`;
  const fd = fsx.openSync(tmp, 'w');
  try {
    fsx.writeSync(fd, typeof data === 'string' ? Buffer.from(data, 'utf8') : data);
    fsx.fsyncSync(fd);
  } finally {
    fsx.closeSync(fd);
  }
  // On Windows a rename can fail transiently (EPERM/EBUSY) if a scanner holds the target open.
  for (let attempt = 0; ; attempt++) {
    try {
      fsx.renameSync(tmp, file);
      return;
    } catch (e) {
      const code = (e as NodeJS.ErrnoException).code;
      if (attempt < 8 && (code === 'EPERM' || code === 'EBUSY' || code === 'EACCES')) {
        sleepSync(25 * (attempt + 1));
        continue;
      }
      try {
        fsx.rmSync(tmp, { force: true });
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
  if (!fsx.existsSync(file)) return undefined;
  const raw = fsx.readFileSync(file, 'utf8');
  if (!raw.trim()) return undefined;
  return JSON.parse(raw) as T;
}

export function ensureDir(dir: string): string {
  fsx.mkdirSync(dir, { recursive: true });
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

/**
 * Resolve `candidate` inside `root` and refuse anything that escapes it. Used before Foreman
 * creates or removes a directory it did not hand to git itself, so a crafted worktree id (task
 * title/agent id) can never turn into a delete outside the worktree root.
 */
export function requireInside(root: string, candidate: string, what = 'path'): string {
  const abs = path.resolve(candidate);
  if (!isInsideOrEqual(abs, root)) throw new Error(`${what} is outside ${path.resolve(root)}: ${abs}`);
  return abs;
}
