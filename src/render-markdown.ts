import { endpointFileName } from "./normalize.js";
import type { Endpoint, Parameter } from "./types.js";

export type MarkdownFile = {
  path: string;
  content: string;
};

export function renderEndpointMarkdown(endpoint: Endpoint): string {
  return [
    `# ${endpoint.method} ${endpoint.path}`,
    "",
    endpoint.description ?? endpoint.summary ?? "No description provided.",
    "",
    renderParameterSection("Path parameters", endpoint.pathParameters),
    "",
    renderParameterSection("Request parameters", endpoint.requestParameters),
    "",
    "## Returns",
    "",
    renderJsonOrText(endpoint.returns),
    "",
    "## Permissions",
    "",
    renderJsonOrText(endpoint.permissions),
    "",
    "## Raw schema",
    "",
    "```json",
    JSON.stringify(endpoint.raw, null, 2),
    "```",
    ""
  ].join("\n");
}

export function renderIndexMarkdown(endpoints: Endpoint[]): string {
  const rows = endpoints.map(
    (endpoint) =>
      `| ${endpoint.method} | \`${endpoint.path}\` | [${escapeTable(endpoint.summary ?? "")}](endpoints/${endpointFileName(endpoint)}) |`
  );
  return [
    "# Proxmox VE API Documentation",
    "",
    "Static documentation generated from Proxmox VE `apidoc.js`.",
    "",
    "| Method | Path | Summary |",
    "|---|---|---|",
    ...rows,
    ""
  ].join("\n");
}

export function renderSectionMarkdown(section: string, endpoints: Endpoint[]): string {
  const rows = endpoints.map(
    (endpoint) =>
      `| ${endpoint.method} | \`${endpoint.path}\` | [${escapeTable(endpoint.summary ?? "")}](endpoints/${endpointFileName(endpoint)}) |`
  );
  return [
    `# /${section}`,
    "",
    `Endpoints in the \`/${section}\` section.`,
    "",
    "| Method | Path | Summary |",
    "|---|---|---|",
    ...rows,
    ""
  ].join("\n");
}

function renderParameterSection(title: string, parameters: Parameter[]): string {
  if (parameters.length === 0) {
    return [`## ${title}`, "", "None."].join("\n");
  }

  const rows = parameters.map(
    (param) =>
      `| ${escapeTable(param.name)} | ${escapeTable(param.type ?? "")} | ${param.required ? "yes" : "no"} | ${escapeTable(
        param.description ?? ""
      )} |`
  );
  return [`## ${title}`, "", "| Name | Type | Required | Description |", "|---|---|---:|---|", ...rows].join("\n");
}

function renderJsonOrText(value: unknown): string {
  if (value === undefined || value === null) {
    return "Not specified.";
  }
  if (typeof value === "string") {
    return value;
  }
  return ["```json", JSON.stringify(value, null, 2), "```"].join("\n");
}

function escapeTable(value: string): string {
  return value.replace(/\|/g, "\\|").replace(/\n/g, " ");
}
