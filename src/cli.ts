#!/usr/bin/env node
import { resolve } from "node:path";
import { loadApidoc } from "./load-apidoc.js";
import { normalizeApiTree } from "./normalize.js";
import type { CliOptions } from "./types.js";
import { writeOutput } from "./write-output.js";

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));

  if (options.verbose) {
    console.error(`Loading ${options.input}`);
  }

  const schema = await loadApidoc(options.input);
  const endpoints = normalizeApiTree(schema);

  if (endpoints.length === 0) {
    throw new Error("Parsed apidoc.js, but found no API endpoints. Check that the input is a Proxmox VE apidoc.js schema file.");
  }

  if (options.verbose) {
    console.error(`Normalized ${endpoints.length} endpoints`);
  }

  await writeOutput(endpoints, {
    outDir: options.out,
    clean: options.clean,
    verbose: options.verbose
  });
}

function parseArgs(args: string[]): CliOptions {
  let input: string | undefined;
  let out: string | undefined;
  let verbose = false;
  let clean = false;

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    switch (arg) {
      case "--input":
      case "-i":
        input = requireValue(args, ++index, arg);
        break;
      case "--out":
      case "-o":
        out = requireValue(args, ++index, arg);
        break;
      case "--verbose":
      case "-v":
        verbose = true;
        break;
      case "--clean":
        clean = true;
        break;
      case "--help":
      case "-h":
        printHelp();
        process.exit(0);
      default:
        throw new Error(`Unknown argument: ${arg}\n\n${helpText()}`);
    }
  }

  if (!input || !out) {
    throw new Error(`Missing required arguments.\n\n${helpText()}`);
  }

  return {
    input: resolve(input),
    out: resolve(out),
    verbose,
    clean
  };
}

function requireValue(args: string[], index: number, flag: string): string {
  const value = args[index];
  if (!value || value.startsWith("--")) {
    throw new Error(`Expected a value after ${flag}`);
  }
  return value;
}

function printHelp(): void {
  console.log(helpText());
}

function helpText(): string {
  return [
    "pve-docgen converts a local Proxmox VE apidoc.js file into static AI-friendly docs.",
    "",
    "Usage:",
    "  pve-docgen --input ./apidoc.js --out ./generated/pve-api-docs",
    "",
    "Options:",
    "  -i, --input <file>   Local apidoc.js file to parse",
    "  -o, --out <dir>      Output directory",
    "      --clean          Remove the output directory before writing",
    "  -v, --verbose        Print progress information",
    "  -h, --help           Show this help"
  ].join("\n");
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`pve-docgen: ${message}`);
  process.exit(1);
});
