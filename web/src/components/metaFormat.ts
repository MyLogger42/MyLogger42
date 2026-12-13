export type MetaKind = 'stacktrace' | 'json-string' | 'code' | 'object' | 'scalar';

export interface ClassifiedMeta {
  kind: MetaKind;
  formatted: string;
  raw: string;
  lineCount: number;
  language?: string;
}

const STACK_KEY_RE = /(^|[._-])(stack ?trace|stack|traceback|backtrace)($|[._-])/i;

const CODE_KEY_HINTS: Array<{ re: RegExp; language: string }> = [
  { re: /(^|[._-])(sql|query)($|[._-])/i, language: 'SQL' },
  { re: /(^|[._-])(graphql|gql)($|[._-])/i, language: 'GraphQL' },
  { re: /(^|[._-])(command|cmd|curl|shell)($|[._-])/i, language: 'Shell' },
  { re: /(^|[._-])(diff|patch)($|[._-])/i, language: 'Diff' },
  { re: /(^|[._-])(html)($|[._-])/i, language: 'HTML' },
  { re: /(^|[._-])(xml)($|[._-])/i, language: 'XML' },
  { re: /(^|[._-])(yaml|yml)($|[._-])/i, language: 'YAML' },
  { re: /(^|[._-])(code|script|stdout|stderr|body|payload|request|response)($|[._-])/i, language: 'Code' },
];

const STACK_FRAME_RE =
  /^\s*(at\s+.+|File\s+".+",\s+line\s+\d+|goroutine\s+\d+|Caused by:|Traceback \(most recent call last\):|\d+:\s+0x[0-9a-f]+)/;

const GO_FRAME_LOC_RE = /^\s*\S+\.go:\d+(\s+\+0x[0-9a-f]+)?\s*$/;

const LIBRARY_FRAME_RE =
  /(node_modules\/|node:internal\/|\(internal\/|<anonymous>|\/runtime\/|\bruntime\.|java\.(lang|util|io|net|security)\.|javax\.|jdk\.internal\.|sun\.reflect\.|org\.springframework\.|site-packages\/|dist-packages\/|\/usr\/lib\/|System\.Runtime\.)/;

export function normalizeMultiline(text: string): string {
  let s = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  // Unescape double-encoded newlines/tabs commonly produced by JSON loggers.
  if (!s.includes('\n') && /\\r\\n|\\n/.test(s)) {
    s = s.replace(/\\r\\n/g, '\n').replace(/\\n/g, '\n').replace(/\\t/g, '\t');
  }
  return s;
}

export function looksLikeStackTrace(text: string): boolean {
  const lines = text.split('\n');
  if (lines.length < 2) return false;
  let frameHits = 0;
  for (const line of lines) {
    if (STACK_FRAME_RE.test(line) || GO_FRAME_LOC_RE.test(line)) {
      frameHits += 1;
      if (frameHits >= 2) return true;
    }
  }
  return false;
}

function tryParseJsonString(text: string): string | null {
  const trimmed = text.trim();
  if (
    trimmed.length < 2 ||
    !((trimmed.startsWith('{') && trimmed.endsWith('}')) ||
      (trimmed.startsWith('[') && trimmed.endsWith(']')))
  ) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (parsed !== null && typeof parsed === 'object') {
      return JSON.stringify(parsed, null, 2);
    }
  } catch {
    return null;
  }
  return null;
}

function detectCodeLanguage(key: string): string | undefined {
  for (const hint of CODE_KEY_HINTS) {
    if (hint.re.test(key)) return hint.language;
  }
  return undefined;
}

function countLines(text: string): number {
  if (text.length === 0) return 0;
  return text.split('\n').length;
}

export function classifyMetaValue(key: string, value: unknown): ClassifiedMeta {
  if (value !== null && typeof value === 'object') {
    const formatted = JSON.stringify(value, null, 2);
    return {
      kind: 'object',
      formatted,
      raw: formatted,
      lineCount: countLines(formatted),
      language: 'JSON',
    };
  }

  if (typeof value !== 'string') {
    const s = String(value);
    return { kind: 'scalar', formatted: s, raw: s, lineCount: 1 };
  }

  const normalized = normalizeMultiline(value);
  const isMultiline = normalized.includes('\n');

  if (STACK_KEY_RE.test(key) && (isMultiline || normalized.length > 60)) {
    return {
      kind: 'stacktrace',
      formatted: normalized,
      raw: value,
      lineCount: countLines(normalized),
      language: 'Stack trace',
    };
  }

  if (isMultiline && looksLikeStackTrace(normalized)) {
    return {
      kind: 'stacktrace',
      formatted: normalized,
      raw: value,
      lineCount: countLines(normalized),
      language: 'Stack trace',
    };
  }

  const prettyJson = tryParseJsonString(value);
  if (prettyJson !== null) {
    return {
      kind: 'json-string',
      formatted: prettyJson,
      raw: value,
      lineCount: countLines(prettyJson),
      language: 'JSON',
    };
  }

  const codeLang = detectCodeLanguage(key);
  if (isMultiline || (codeLang !== undefined && normalized.length >= 40)) {
    return {
      kind: 'code',
      formatted: normalized,
      raw: value,
      lineCount: countLines(normalized),
      language: codeLang,
    };
  }

  return { kind: 'scalar', formatted: value, raw: value, lineCount: 1 };
}

export type StackLineKind = 'header' | 'cause' | 'frame' | 'frame-lib' | 'text';

export interface ParsedStackLine {
  kind: StackLineKind;
  text: string;
  // Optional structured pieces for frame highlighting.
  prefix?: string;
  fn?: string;
  location?: string;
}

export function parseStackLine(line: string, index: number): ParsedStackLine {
  const trimmed = line.trim();

  if (trimmed.length === 0) {
    return { kind: 'text', text: line };
  }

  if (/^Caused by:/i.test(trimmed)) {
    return { kind: 'cause', text: line };
  }

  if (
    index === 0 ||
    /^Traceback \(most recent call last\):/.test(trimmed) ||
    /^goroutine \d+/.test(trimmed) ||
    /^panic:/.test(trimmed) ||
    /^[A-Za-z_][\w.$]*(Error|Exception|Panic|Fault)\b/.test(trimmed)
  ) {
    // Make sure a Java/JS frame that happens to mention "Error" isn't treated as a header.
    if (!/^\s*at\s+/.test(line) && !/^\s*File\s+"/.test(line)) {
      return { kind: 'header', text: line };
    }
  }

  const isLib = LIBRARY_FRAME_RE.test(line);

  // JS/TS/Java/C#: "    at funcName (file.ts:12:34)" or "    at file.ts:12:34"
  const atWithParens = /^(\s*at\s+)(.+?)\s*(\([^()]+\))\s*$/.exec(line);
  if (atWithParens) {
    return {
      kind: isLib ? 'frame-lib' : 'frame',
      text: line,
      prefix: atWithParens[1],
      fn: atWithParens[2],
      location: ` ${atWithParens[3]}`,
    };
  }

  const atBare = /^(\s*at\s+)(.+)$/.exec(line);
  if (atBare) {
    return {
      kind: isLib ? 'frame-lib' : 'frame',
      text: line,
      prefix: atBare[1],
      location: atBare[2],
    };
  }

  // Python: '  File "app.py", line 42, in handler'
  const pyFrame = /^(\s*File\s+)("[^"]+",\s+line\s+\d+)(,\s+in\s+.+)?$/.exec(line);
  if (pyFrame) {
    return {
      kind: isLib ? 'frame-lib' : 'frame',
      text: line,
      prefix: pyFrame[1],
      location: pyFrame[2],
      fn: pyFrame[3],
    };
  }

  // Go: "\t/path/to/file.go:42 +0x1a"
  if (GO_FRAME_LOC_RE.test(line)) {
    return {
      kind: isLib ? 'frame-lib' : 'frame',
      text: line,
      location: line,
    };
  }

  if (isLib) {
    return { kind: 'frame-lib', text: line };
  }

  return { kind: 'text', text: line };
}
