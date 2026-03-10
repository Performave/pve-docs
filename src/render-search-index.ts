import { aliasesForPath } from "./aliases.js";
import type { Endpoint, SearchIndexItem } from "./types.js";

export function renderSearchIndex(endpoints: Endpoint[]): SearchIndexItem[] {
  return endpoints.map((endpoint) => {
    const aliases = aliasesForPath(endpoint.path);
    return {
      id: endpoint.id,
      title: `${endpoint.method} ${endpoint.path}`,
      method: endpoint.method,
      path: endpoint.path,
      section: endpoint.section,
      summary: endpoint.summary,
      searchText: [endpoint.searchText, ...aliases].filter(Boolean).join("\n")
    };
  });
}
