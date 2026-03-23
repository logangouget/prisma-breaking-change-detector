import type { BreakingChange, OutputFormat, Report } from "../types.js";

const RESET = "\x1b[0m";
const RED = "\x1b[31m";
const YELLOW = "\x1b[33m";
const GREEN = "\x1b[32m";
const BOLD = "\x1b[1m";
const DIM = "\x1b[2m";

function severityColor(severity: BreakingChange["severity"]): string {
  return severity === "error" ? RED : YELLOW;
}

function severityLabel(severity: BreakingChange["severity"]): string {
  return severity === "error" ? "ERROR" : "WARN ";
}

function formatText(report: Report): string {
  if (!report.hasBreakingChanges) {
    return `${GREEN}${BOLD}✓ ${report.summary}${RESET}\n`;
  }

  const lines: string[] = [];
  lines.push(`${RED}${BOLD}Breaking changes detected${RESET}\n`);

  for (const change of report.breakingChanges) {
    const color = severityColor(change.severity);
    const label = severityLabel(change.severity);
    lines.push(`${color}${BOLD}[${label}]${RESET} ${change.kind}`);

    if (change.table) {
      lines.push(`  Table: ${change.table}`);
    }
    if (change.column) {
      lines.push(`  Column: ${change.column}`);
    }
    if (change.enumName) {
      lines.push(`  Enum: ${change.enumName}`);
    }
    if (change.constraintName) {
      lines.push(`  Constraint: ${change.constraintName}`);
    }
    lines.push(`  ${DIM}${change.details}${RESET}`);
    lines.push("");
  }

  lines.push(`${BOLD}${report.summary}${RESET}`);
  return lines.join("\n") + "\n";
}

function formatJson(report: Report): string {
  return JSON.stringify(report, null, 2);
}

function formatGithub(report: Report): string {
  if (!report.hasBreakingChanges) {
    return `::notice::${report.summary}`;
  }

  const lines: string[] = [];
  for (const change of report.breakingChanges) {
    const level = change.severity === "error" ? "error" : "warning";
    const title = change.kind;
    const msg = change.details.replace(/\n/g, "%0A");
    lines.push(`::${level} title=${title}::${msg}`);
  }
  return lines.join("\n");
}

export function formatReport(report: Report, format: OutputFormat): string {
  switch (format) {
    case "text":
      return formatText(report);
    case "json":
      return formatJson(report);
    case "github":
      return formatGithub(report);
  }
}
