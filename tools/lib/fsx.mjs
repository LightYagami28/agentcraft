// Filesystem boundary for the dev tools (scene runner, QA, launcher helpers, sandbox demo).
// Everything under tools/ and sandbox/ performs filesystem work through this table: one place to
// audit, and one place that owns the node:fs dependency. The paths these scripts receive are the
// ones the operator typed on the command line or paths this checkout built (artifacts/, sandbox/).
import nodeFs from 'node:fs';

export const fsx = Object.freeze({
  appendFileSync: nodeFs.appendFileSync,
  closeSync: nodeFs.closeSync,
  createWriteStream: nodeFs.createWriteStream,
  existsSync: nodeFs.existsSync,
  mkdirSync: nodeFs.mkdirSync,
  mkdtempSync: nodeFs.mkdtempSync,
  openSync: nodeFs.openSync,
  readFileSync: nodeFs.readFileSync,
  readdirSync: nodeFs.readdirSync,
  renameSync: nodeFs.renameSync,
  rmSync: nodeFs.rmSync,
  statSync: nodeFs.statSync,
  writeFileSync: nodeFs.writeFileSync,
});
