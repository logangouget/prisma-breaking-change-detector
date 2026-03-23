import { describe, it, expect } from "vitest";
import { resolve } from "node:path";
import { executeDiff } from "../src/diff/executor.js";
import { splitIntoBlocks } from "../src/parser/sql-parser.js";
import { parseBlock } from "../src/parser/index.js";
import { analyze, buildReport } from "../src/rules/engine.js";
import type { BreakingChangeKind } from "../src/types.js";

const FIXTURES = resolve(import.meta.dirname, "fixtures");

function detectChanges(fixtureName: string): { kinds: BreakingChangeKind[]; hasBreaking: boolean } {
  const oldSchema = resolve(FIXTURES, fixtureName, "old.prisma");
  const newSchema = resolve(FIXTURES, fixtureName, "new.prisma");

  const { sql, provider } = executeDiff(oldSchema, newSchema);

  if (!sql || sql.includes("empty migration")) {
    return { kinds: [], hasBreaking: false };
  }

  const blocks = splitIntoBlocks(sql);
  const operations = blocks.map((block) => ({
    op: parseBlock(block, provider),
    rawSql: block.rawSql,
  }));

  const breakingChanges = analyze(operations);
  const report = buildReport(breakingChanges);

  return {
    kinds: breakingChanges.map((c) => c.kind),
    hasBreaking: report.hasBreakingChanges,
  };
}

describe("integration: end-to-end detection", () => {
  it("detects dropped table", () => {
    const result = detectChanges("drop-table");
    expect(result.hasBreaking).toBe(true);
    expect(result.kinds).toContain("TABLE_DROPPED");
    expect(result.kinds).toContain("FOREIGN_KEY_DROPPED");
  });

  it("detects dropped column", () => {
    const result = detectChanges("drop-column");
    expect(result.hasBreaking).toBe(true);
    expect(result.kinds).toContain("COLUMN_DROPPED");
  });

  it("detects type change", () => {
    const result = detectChanges("type-change");
    expect(result.hasBreaking).toBe(true);
    expect(result.kinds).toContain("COLUMN_TYPE_CHANGED");
  });

  it("detects column made required", () => {
    const result = detectChanges("set-not-null");
    expect(result.hasBreaking).toBe(true);
    expect(result.kinds).toContain("COLUMN_MADE_REQUIRED");
  });

  it("detects dropped enum", () => {
    const result = detectChanges("drop-enum");
    expect(result.hasBreaking).toBe(true);
    expect(result.kinds).toContain("ENUM_DROPPED");
  });

  it("detects altered enum (removed values)", () => {
    const result = detectChanges("alter-enum");
    expect(result.hasBreaking).toBe(true);
    expect(result.kinds).toContain("ENUM_VALUES_REMOVED");
  });

  it("detects dropped unique constraint", () => {
    const result = detectChanges("drop-unique");
    expect(result.hasBreaking).toBe(true);
    expect(result.kinds).toContain("UNIQUE_CONSTRAINT_DROPPED");
  });

  it("detects dropped foreign key", () => {
    const result = detectChanges("drop-fk");
    expect(result.hasBreaking).toBe(true);
    expect(result.kinds).toContain("FOREIGN_KEY_DROPPED");
  });

  it("reports no breaking changes for identical schemas", () => {
    const result = detectChanges("no-changes");
    expect(result.hasBreaking).toBe(false);
    expect(result.kinds).toEqual([]);
  });
});
