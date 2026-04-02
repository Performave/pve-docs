import { rm, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { endpointFileName } from "./normalize.js";
import { renderLlmsFullTxt, renderLlmsTxt, groupBySection } from "./render-llms.js";
import { renderEndpointMarkdown, renderIndexMarkdown, renderSectionMarkdown } from "./render-markdown.js";
import { renderSearchIndex } from "./render-search-index.js";
import type { Endpoint } from "./types.js";

export type WriteOptions = {
  outDir: string;
  clean: boolean;
  verbose?: boolean;
};

export async function writeOutput(endpoints: Endpoint[], options: WriteOptions): Promise<void> {
  if (options.clean) {
    await rm(options.outDir, { recursive: true, force: true });
  }

  const markdownDir = join(options.outDir, "markdown");
  const endpointsDir = join(markdownDir, "endpoints");
  await mkdir(endpointsDir, { recursive: true });

  await writeFile(join(options.outDir, "endpoints.json"), `${JSON.stringify(endpoints, null, 2)}\n`, "utf8");
  await writeFile(join(options.outDir, "endpoints.ndjson"), `${endpoints.map((endpoint) => JSON.stringify(endpoint)).join("\n")}\n`, "utf8");
  await writeFile(join(options.outDir, "search-index.json"), `${JSON.stringify(renderSearchIndex(endpoints), null, 2)}\n`, "utf8");
  await writeFile(join(options.outDir, "llms.txt"), renderLlmsTxt(endpoints), "utf8");
  await writeFile(join(options.outDir, "llms-full.txt"), renderLlmsFullTxt(endpoints), "utf8");
  await writeFile(join(markdownDir, "index.md"), renderIndexMarkdown(endpoints), "utf8");

  for (const [section, sectionEndpoints] of groupBySection(endpoints)) {
    await writeFile(join(markdownDir, `${section}.md`), renderSectionMarkdown(section, sectionEndpoints), "utf8");
  }

  for (const endpoint of endpoints) {
    await writeFile(join(endpointsDir, endpointFileName(endpoint)), renderEndpointMarkdown(endpoint), "utf8");
  }

  if (options.verbose) {
    console.error(`Wrote ${endpoints.length} endpoints to ${options.outDir}`);
  }
}
