import type { BreakingChange, ParsedOperation, Report } from "../types.js";
import { allRules } from "./rules.js";

export function analyze(
  operations: { op: ParsedOperation; rawSql: string }[],
): BreakingChange[] {
  const changes: BreakingChange[] = [];

  for (const { op, rawSql } of operations) {
    for (const rule of allRules) {
      changes.push(...rule(op, rawSql));
    }
  }

  return changes;
}

export function buildReport(breakingChanges: BreakingChange[]): Report {
  const errors = breakingChanges.filter((c) => c.severity === "error").length;
  const warnings = breakingChanges.filter((c) => c.severity === "warning").length;

  let summary: string;
  if (breakingChanges.length === 0) {
    summary = "No breaking changes detected.";
  } else {
    const parts: string[] = [];
    if (errors > 0) parts.push(`${errors} error${errors > 1 ? "s" : ""}`);
    if (warnings > 0) parts.push(`${warnings} warning${warnings > 1 ? "s" : ""}`);
    summary = `Found ${parts.join(" and ")} in schema diff.`;
  }

  return {
    breakingChanges,
    hasBreakingChanges: breakingChanges.length > 0,
    summary,
  };
}
