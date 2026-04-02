import { endpointFileName } from "./normalize.js";
import { renderEndpointMarkdown, renderIndexMarkdown, renderSectionMarkdown } from "./render-markdown.js";
import type { Endpoint } from "./types.js";

export function renderLlmsTxt(endpoints: Endpoint[]): string {
  const sections = groupBySection(endpoints);
  const lines = [
    "# Proxmox VE API Docs",
    "",
    "Static AI-readable documentation generated from local Proxmox VE apidoc.js. This is documentation only; it does not call the API.",
    "",
    "## Sections"
  ];

  for (const [section, sectionEndpoints] of sections) {
    lines.push(`- /${section}: ${sectionEndpoints.length} endpoints`);
  }

  lines.push("", "## Common endpoints");
  for (const endpoint of endpoints.filter(isCommonEndpoint).slice(0, 80)) {
    lines.push(`- ${endpoint.method} ${endpoint.path}${endpoint.summary ? `: ${endpoint.summary}` : ""}`);
  }

  lines.push("", "## Files", "- endpoints.json: normalized endpoint records", "- endpoints.ndjson: one normalized endpoint per line", "- search-index.json: compact search records with semantic aliases", "- markdown/: per-section and per-endpoint Markdown files");
  return `${lines.join("\n")}\n`;
}

export function renderLlmsFullTxt(endpoints: Endpoint[]): string {
  const sections = groupBySection(endpoints);
  const chunks = [renderIndexMarkdown(endpoints)];

  for (const [section, sectionEndpoints] of sections) {
    chunks.push(`---\n\n${renderSectionMarkdown(section, sectionEndpoints)}`);
  }

  for (const endpoint of endpoints) {
    chunks.push(`---\n\n<!-- markdown/endpoints/${endpointFileName(endpoint)} -->\n\n${renderEndpointMarkdown(endpoint)}`);
  }

  return `${chunks.join("\n\n")}\n`;
}

export function groupBySection(endpoints: Endpoint[]): Map<string, Endpoint[]> {
  const grouped = new Map<string, Endpoint[]>();
  for (const endpoint of endpoints) {
    const items = grouped.get(endpoint.section) ?? [];
    items.push(endpoint);
    grouped.set(endpoint.section, items);
  }
  return new Map([...grouped.entries()].sort(([a], [b]) => a.localeCompare(b)));
}

function isCommonEndpoint(endpoint: Endpoint): boolean {
  return (
    endpoint.path === "/version" ||
    endpoint.path === "/nodes" ||
    endpoint.path.includes("/qemu") ||
    endpoint.path.includes("/lxc") ||
    endpoint.path.includes("/storage") ||
    endpoint.path.includes("status/start") ||
    endpoint.path.includes("status/stop") ||
    endpoint.path.includes("clone")
  );
}
