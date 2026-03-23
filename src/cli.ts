import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { executeDiff } from "./diff/executor.js";
import { splitIntoBlocks } from "./parser/sql-parser.js";
import { parseBlock } from "./parser/index.js";
import { analyze, buildReport } from "./rules/engine.js";
import { formatReport } from "./reporter/reporter.js";
import type { OutputFormat } from "./types.js";

interface CliArgs {
  oldSchema: string;
  newSchema: string;
  format: OutputFormat;
}

function printUsage(): void {
  console.log(`Usage: prisma-breaking-change-detector <old-schema> <new-schema> [options]

Options:
  --format <text|json|github>  Output format (default: text)
  --help                       Show this help message

Exit codes:
  0  No breaking changes
  1  Breaking changes detected
  2  Execution error`);
}

function parseArgs(argv: string[]): CliArgs | null {
  const args = argv.slice(0); // copy
  let format: OutputFormat = "text";
  const positional: string[] = [];

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--help" || arg === "-h") {
      printUsage();
      return null;
    }
    if (arg === "--format") {
      const val = args[++i];
      if (val !== "text" && val !== "json" && val !== "github") {
        console.error(`Invalid format: ${val}. Expected text, json, or github.`);
        return null;
      }
      format = val;
    } else if (!arg.startsWith("-")) {
      positional.push(arg);
    } else {
      console.error(`Unknown option: ${arg}`);
      return null;
    }
  }

  if (positional.length !== 2) {
    console.error("Expected exactly 2 positional arguments: <old-schema> <new-schema>");
    printUsage();
    return null;
  }

  return {
    oldSchema: resolve(positional[0]),
    newSchema: resolve(positional[1]),
    format,
  };
}

export async function run(argv: string[]): Promise<number> {
  const args = parseArgs(argv);
  if (!args) return 2;

  if (!existsSync(args.oldSchema)) {
    console.error(`File not found: ${args.oldSchema}`);
    return 2;
  }
  if (!existsSync(args.newSchema)) {
    console.error(`File not found: ${args.newSchema}`);
    return 2;
  }

  try {
    const { sql, provider } = executeDiff(args.oldSchema, args.newSchema);

    if (!sql) {
      const report = buildReport([]);
      console.log(formatReport(report, args.format));
      return 0;
    }

    const blocks = splitIntoBlocks(sql);
    const operations = blocks.map((block) => ({
      op: parseBlock(block, provider),
      rawSql: block.rawSql,
    }));

    const breakingChanges = analyze(operations);
    const report = buildReport(breakingChanges);

    console.log(formatReport(report, args.format));
    return report.hasBreakingChanges ? 1 : 0;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Error: ${message}`);
    return 2;
  }
}
