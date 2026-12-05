// Display names for models, shown on the agents' nameplates ("Opus 5.5", "GPT-6 Astra").

const cap = (w: string) => (w ? w[0]!.toUpperCase() + w.slice(1) : w);
const digits = (s: string) => s.length > 0 && [...s].every((c) => c >= '0' && c <= '9');
const CLAUDE_FAMILIES = new Set(['opus', 'sonnet', 'haiku', 'fable']);

/** `claude-opus-5-5[1m]` -> `claude-opus-5-5` */
function withoutSuffix(model: string): string {
  const open = model.indexOf('[');
  return open >= 0 && model.endsWith(']') ? model.slice(0, open) : model;
}

/** `claude-haiku-4-5-20251001` -> "Haiku 4.5"; `opus` -> "Opus"; undefined when it is not a Claude id. */
function claudeLabel(model: string): string | undefined {
  let id = withoutSuffix(model).toLowerCase();
  if (id.startsWith('claude-')) id = id.slice(7);
  const tokens = id.split('-');
  const family = tokens[0]!;
  if (!CLAUDE_FAMILIES.has(family)) return undefined;
  let major: string | undefined;
  let minor: string | undefined;
  if (tokens.length === 1) {
    // family only
  } else if (tokens.length === 2 && digits(tokens[1]!)) {
    major = tokens[1]!;
  } else if (tokens.length === 3 && digits(tokens[1]!) && digits(tokens[2]!)) {
    major = tokens[1]!;
    if (tokens[2]!.length <= 2) minor = tokens[2]!;
    else if (tokens[2]!.length !== 8) return undefined;
  } else if (tokens.length === 4 && digits(tokens[1]!) && digits(tokens[2]!) && digits(tokens[3]!)) {
    if (tokens[2]!.length > 2 || tokens[3]!.length !== 8) return undefined;
    major = tokens[1]!;
    minor = tokens[2]!;
  } else {
    return undefined;
  }
  return [cap(family), major ? `${major}${minor ? `.${minor}` : ''}` : ''].filter(Boolean).join(' ');
}

/** `gpt-5.1-codex-mini` -> "GPT-5.1 Codex Mini" */
function gptLabel(model: string): string | undefined {
  const lower = model.toLowerCase();
  if (!lower.startsWith('gpt-')) return undefined;
  const rest = lower.slice(4);
  const dash = rest.indexOf('-');
  const head = dash < 0 ? rest : rest.slice(0, dash);
  if (!head || ![...head].every((c) => (c >= '0' && c <= '9') || c === '.')) return undefined;
  const tail = dash < 0 ? '' : rest.slice(dash + 1);
  if (dash >= 0 && !tail) return undefined;
  return [`GPT-${head}`, ...tail.split('-').filter(Boolean).map(cap)].join(' ');
}

/** `o4-mini` -> "o4 Mini" */
function oSeriesLabel(model: string): string | undefined {
  const lower = model.toLowerCase();
  const dash = lower.indexOf('-');
  const head = dash < 0 ? lower : lower.slice(0, dash);
  if (!/^o\d+$/.test(head)) return undefined;
  const tail = dash < 0 ? '' : lower.slice(dash + 1);
  if (dash >= 0 && !tail) return undefined;
  return [head, ...tail.split('-').filter(Boolean).map(cap)].join(' ');
}

/**
 * "claude-opus-5-5" -> "Opus 5.5", "claude-haiku-4-5-20251001" -> "Haiku 4.5", "opus" -> "Opus",
 * "gpt-6-astra" -> "GPT-6 Astra", "gpt-5.1-codex-mini" -> "GPT-5.1 Codex Mini", "o4-mini" -> "o4 Mini".
 * Anything unrecognised is shown as it is (trimmed).
 */
export function modelLabel(model: string | undefined): string | undefined {
  const m = model?.trim();
  if (!m || m === 'default') return undefined;
  return claudeLabel(m) ?? gptLabel(m) ?? oSeriesLabel(m) ?? m.slice(0, 24);
}
