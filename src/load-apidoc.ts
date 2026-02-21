import { readFile } from "node:fs/promises";
import vm from "node:vm";

type Sandbox = Record<string, unknown>;

export async function loadApidoc(inputPath: string): Promise<unknown> {
  const source = await readFile(inputPath, "utf8");
  const schemaOnlySource = extractKnownSchemaSource(source);
  const sandbox: Sandbox = {
    console: { log: () => undefined, warn: () => undefined, error: () => undefined }
  };
  sandbox.global = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;
  sandbox.self = sandbox;

  try {
    const context = vm.createContext(sandbox, {
      name: "pve-apidoc-sandbox",
      codeGeneration: { strings: false, wasm: false }
    });
    const script = new vm.Script(`${schemaOnlySource ?? source}\n${captureKnownSchemaVariables()}`, { filename: inputPath });
    script.runInContext(context, { timeout: 5000 });
  } catch (error) {
    throw new Error(`Failed to execute apidoc.js in sandbox: ${formatError(error)}`);
  }

  const explicitCandidates = Array.isArray(sandbox.__pveDocgenCandidates) ? sandbox.__pveDocgenCandidates : [];
  const sourceCandidates = explicitCandidates.length > 0 ? explicitCandidates : collectCandidates(sandbox);
  const candidates = sourceCandidates
    .map((candidate) => ({ candidate, score: scoreApiTree(candidate, 0) }))
    .filter(({ score }) => score >= 3)
    .sort((a, b) => b.score - a.score);
  const schema = candidates[0]?.candidate;

  if (!schema) {
    throw new Error(
      "Could not find a Proxmox API schema object in apidoc.js. Expected a JavaScript file that assigns the API tree to a global variable."
    );
  }

  return schema;
}

function extractKnownSchemaSource(source: string): string | undefined {
  for (const name of ["apiSchema", "pveapi", "pveApi", "apidoc", "apiDoc"]) {
    const match = new RegExp(`\\b(?:const|let|var)\\s+${name}\\s*=`).exec(source);
    if (!match) continue;

    const valueStart = skipWhitespace(source, match.index + match[0].length);
    const opener = source[valueStart];
    if (opener !== "[" && opener !== "{") continue;

    const valueEnd = findMatchingDelimiter(source, valueStart, opener, opener === "[" ? "]" : "}");
    if (valueEnd !== undefined) {
      return `const ${name} = ${source.slice(valueStart, valueEnd + 1)};`;
    }
  }

  return undefined;
}

function skipWhitespace(source: string, index: number): number {
  while (index < source.length && /\s/.test(source[index] ?? "")) {
    index += 1;
  }
  return index;
}

function findMatchingDelimiter(source: string, start: number, opener: string, closer: string): number | undefined {
  let depth = 0;
  let quote: string | undefined;
  let escaped = false;
  let lineComment = false;
  let blockComment = false;

  for (let index = start; index < source.length; index += 1) {
    const char = source[index];
    const next = source[index + 1];

    if (lineComment) {
      if (char === "\n") lineComment = false;
      continue;
    }

    if (blockComment) {
      if (char === "*" && next === "/") {
        blockComment = false;
        index += 1;
      }
      continue;
    }

    if (quote) {
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === quote) {
        quote = undefined;
      }
      continue;
    }

    if (char === "/" && next === "/") {
      lineComment = true;
      index += 1;
      continue;
    }

    if (char === "/" && next === "*") {
      blockComment = true;
      index += 1;
      continue;
    }

    if (char === '"' || char === "'" || char === "`") {
      quote = char;
      continue;
    }

    if (char === opener) {
      depth += 1;
    } else if (char === closer) {
      depth -= 1;
      if (depth === 0) {
        return index;
      }
    }
  }

  return undefined;
}

function collectCandidates(value: unknown, seen = new Set<unknown>()): unknown[] {
  if (!value || typeof value !== "object" || seen.has(value)) {
    return [];
  }
  seen.add(value);

  const candidates: unknown[] = [value];
  for (const child of Object.values(value as Record<string, unknown>)) {
    if (child && typeof child === "object") {
      candidates.push(...collectCandidates(child, seen));
    }
  }
  return candidates;
}

function scoreApiTree(value: unknown, depth: number, seen = new Set<unknown>()): number {
  if (!value || typeof value !== "object" || depth > 8 || seen.has(value)) {
    return 0;
  }
  seen.add(value);

  if (Array.isArray(value)) {
    return value.reduce((score, item) => score + Math.min(scoreApiTree(item, depth + 1, seen), 6), 0);
  }

  const record = value as Record<string, unknown>;
  let score = 0;

  if ("global" in record || "globalThis" in record || "window" in record || "self" in record) {
    score -= 10;
  }

  if (typeof record.path === "string") score += 1;
  if (record.children && typeof record.children === "object") score += 2;
  for (const method of ["GET", "POST", "PUT", "DELETE"] as const) {
    if (record[method] && typeof record[method] === "object") score += 2;
  }

  for (const child of Object.values(record)) {
    if (child && typeof child === "object") {
      score += Math.min(scoreApiTree(child, depth + 1, seen), 4);
    }
  }

  return score;
}

function captureKnownSchemaVariables(): string {
  return `
;globalThis.__pveDocgenCandidates = [];
try { if (typeof apiSchema !== "undefined") globalThis.__pveDocgenCandidates.push(apiSchema); } catch (_) {}
try { if (typeof pveapi !== "undefined") globalThis.__pveDocgenCandidates.push(pveapi); } catch (_) {}
try { if (typeof pveApi !== "undefined") globalThis.__pveDocgenCandidates.push(pveApi); } catch (_) {}
try { if (typeof apidoc !== "undefined") globalThis.__pveDocgenCandidates.push(apidoc); } catch (_) {}
try { if (typeof apiDoc !== "undefined") globalThis.__pveDocgenCandidates.push(apiDoc); } catch (_) {}
`;
}

function formatError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
