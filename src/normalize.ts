import { aliasesForPath } from "./aliases.js";
import type { Endpoint, HttpMethod, Parameter } from "./types.js";

const methods: HttpMethod[] = ["GET", "POST", "PUT", "DELETE"];

export function normalizeApiTree(apiTree: unknown): Endpoint[] {
  const endpoints: Endpoint[] = [];
  for (const root of Array.isArray(apiTree) ? apiTree : [apiTree]) {
    walk(root, [], endpoints);
  }
  return endpoints.sort((a, b) => `${a.path} ${a.method}`.localeCompare(`${b.path} ${b.method}`));
}

function walk(node: unknown, inheritedParts: string[], endpoints: Endpoint[]): void {
  if (!isRecord(node)) return;

  const pathPart = getNodePathPart(node);
  const currentParts = appendPathPart(inheritedParts, pathPart);
  const path = toApiPath(currentParts);
  const methodSchemas = getMethodSchemas(node);

  for (const [method, schema] of methodSchemas) {
    endpoints.push(normalizeEndpoint(method, path, schema));
  }

  for (const child of getChildren(node)) {
    walk(child, currentParts, endpoints);
  }
}

function normalizeEndpoint(method: HttpMethod, path: string, raw: unknown): Endpoint {
  const schema = isRecord(raw) ? raw : {};
  const allParams = normalizeParameters(schema.parameters);
  const pathNames = new Set([...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]));
  const pathParameters = allParams.filter((param) => pathNames.has(param.name));
  const requestParameters = allParams.filter((param) => !pathNames.has(param.name));
  const section = getSection(path);
  const summary = stringValue(schema.name) ?? stringValue(schema.title) ?? stringValue(schema.description);
  const description = stringValue(schema.description) ?? stringValue(schema.name);
  const aliases = aliasesForPath(path);
  const searchText = [
    method,
    path,
    section,
    summary,
    description,
    ...pathParameters.map(parameterSearchText),
    ...requestParameters.map(parameterSearchText),
    ...aliases
  ]
    .filter(Boolean)
    .join("\n");

  return {
    id: endpointId(method, path),
    method,
    path,
    section,
    summary,
    description,
    pathParameters,
    requestParameters,
    returns: schema.returns,
    permissions: schema.permissions ?? schema.permission,
    raw,
    searchText
  };
}

function getMethodSchemas(node: Record<string, unknown>): Array<[HttpMethod, unknown]> {
  const found: Array<[HttpMethod, unknown]> = [];
  const info = isRecord(node.info) ? node.info : undefined;

  for (const method of methods) {
    const direct = node[method] ?? node[method.toLowerCase()];
    const nested = info?.[method] ?? info?.[method.toLowerCase()];
    const schema = direct ?? nested;
    if (schema && isRecord(schema)) {
      found.push([method, schema]);
    }
  }

  return found;
}

function getChildren(node: Record<string, unknown>): unknown[] {
  const children = node.children ?? node.items;
  if (Array.isArray(children)) {
    return children;
  }
  if (isRecord(children)) {
    return Object.entries(children).map(([key, child]) => {
      if (isRecord(child) && !child.path && !child.name && !child.text) {
        return { ...child, path: key };
      }
      return child;
    });
  }
  return [];
}

function getNodePathPart(node: Record<string, unknown>): string | undefined {
  const raw = stringValue(node.path) ?? stringValue(node.name) ?? stringValue(node.text);
  if (!raw || raw === "/" || raw === "api2" || raw === "json") {
    return undefined;
  }
  return raw;
}

function appendPathPart(parts: string[], rawPart?: string): string[] {
  if (!rawPart) return parts;
  const partParts = rawPart.split("/").filter(Boolean);
  if (partParts.length === 0) return parts;

  if (rawPart.startsWith("/")) {
    return partParts.map(normalizePathPart);
  }

  const duplicate = parts.length > 0 && parts[parts.length - 1] === normalizePathPart(partParts[0]);
  return [...parts, ...partParts.slice(duplicate ? 1 : 0).map(normalizePathPart)];
}

function normalizePathPart(part: string): string {
  if (part.startsWith("{") && part.endsWith("}")) return part;
  if (part.startsWith(":")) return `{${part.slice(1)}}`;
  if (/^[A-Z_]+$/.test(part) || /^<.+>$/.test(part)) {
    return `{${part.replace(/[<>]/g, "").toLowerCase()}}`;
  }
  return part;
}

function normalizeParameters(raw: unknown): Parameter[] {
  if (!isRecord(raw)) return [];
  const properties = isRecord(raw.properties) ? raw.properties : raw;
  const optional = new Set(Array.isArray(raw.optional) ? raw.optional.map(String) : []);
  const required = new Set(Array.isArray(raw.required) ? raw.required.map(String) : []);

  return Object.entries(properties)
    .filter(([, value]) => isRecord(value))
    .map(([name, value]) => normalizeParameter(name, value as Record<string, unknown>, optional, required))
    .sort((a, b) => Number(b.required) - Number(a.required) || a.name.localeCompare(b.name));
}

function normalizeParameter(
  name: string,
  schema: Record<string, unknown>,
  optional: Set<string>,
  required: Set<string>
): Parameter {
  return {
    name,
    type: stringValue(schema.type),
    required: required.has(name) || (!optional.has(name) && schema.optional !== 1 && schema.optional !== true),
    description: stringValue(schema.description) ?? stringValue(schema.verbose_description),
    enum: Array.isArray(schema.enum) ? schema.enum.map(String) : undefined,
    default: schema.default,
    minimum: numberValue(schema.minimum) ?? numberValue(schema.min),
    maximum: numberValue(schema.maximum) ?? numberValue(schema.max),
    format: stringValue(schema.format)
  };
}

function getSection(path: string): string {
  return path.split("/").filter(Boolean)[0] ?? "root";
}

function endpointId(method: HttpMethod, path: string): string {
  return `${method} ${path}`;
}

export function endpointFileName(endpoint: Pick<Endpoint, "method" | "path">): string {
  const parts = endpoint.path
    .split("/")
    .filter(Boolean)
    .map((part) => part.replace(/[{}]/g, ""))
    .map((part) => part.replace(/[^A-Za-z0-9]+/g, "_"))
    .filter(Boolean);
  return `${endpoint.method}_${parts.join("_") || "root"}.md`;
}

function toApiPath(parts: string[]): string {
  return `/${parts.filter(Boolean).join("/")}`;
}

function parameterSearchText(parameter: Parameter): string {
  return [parameter.name, parameter.type, parameter.description, parameter.enum?.join(" ")].filter(Boolean).join(" ");
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function numberValue(value: unknown): number | undefined {
  return typeof value === "number" ? value : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
