import { describe, it, expect } from "vitest";
import { analyze, buildReport } from "./engine.js";
import type { ParsedOperation } from "../types.js";

describe("analyze", () => {
  it("returns empty array for no operations", () => {
    expect(analyze([])).toEqual([]);
  });

  it("returns empty array for only non-breaking operations", () => {
    const ops: { op: ParsedOperation; rawSql: string }[] = [
      { op: { type: "NonBreaking" }, rawSql: "" },
    ];
    expect(analyze(ops)).toEqual([]);
  });

  it("collects breaking changes from multiple operations", () => {
    const ops: { op: ParsedOperation; rawSql: string }[] = [
      { op: { type: "DropTable", data: { table: "Post" } }, rawSql: "DROP TABLE" },
      {
        op: {
          type: "AlterTable",
          data: {
            table: "User",
            actions: [{ action: "DROP_COLUMN", column: "age" }],
          },
        },
        rawSql: "ALTER TABLE",
      },
    ];
    const result = analyze(ops);
    expect(result).toHaveLength(2);
    expect(result[0].kind).toBe("TABLE_DROPPED");
    expect(result[1].kind).toBe("COLUMN_DROPPED");
  });

  it("collects multiple changes from a single AlterTable", () => {
    const ops: { op: ParsedOperation; rawSql: string }[] = [
      {
        op: {
          type: "AlterTable",
          data: {
            table: "User",
            actions: [
              { action: "DROP_COLUMN", column: "age" },
              { action: "SET_NOT_NULL", column: "name" },
            ],
          },
        },
        rawSql: "ALTER TABLE",
      },
    ];
    const result = analyze(ops);
    expect(result).toHaveLength(2);
    expect(result[0].kind).toBe("COLUMN_DROPPED");
    expect(result[1].kind).toBe("COLUMN_MADE_REQUIRED");
  });
});

describe("buildReport", () => {
  it("reports no breaking changes", () => {
    const report = buildReport([]);
    expect(report.hasBreakingChanges).toBe(false);
    expect(report.summary).toBe("No breaking changes detected.");
  });

  it("summarizes errors and warnings", () => {
    const report = buildReport([
      {
        kind: "TABLE_DROPPED",
        severity: "error",
        table: "Post",
        details: "dropped",
        sql: "",
      },
      {
        kind: "UNIQUE_CONSTRAINT_DROPPED",
        severity: "warning",
        constraintName: "x",
        details: "dropped",
        sql: "",
      },
    ]);
    expect(report.hasBreakingChanges).toBe(true);
    expect(report.summary).toBe("Found 1 error and 1 warning in schema diff.");
  });

  it("pluralizes correctly", () => {
    const report = buildReport([
      { kind: "TABLE_DROPPED", severity: "error", details: "", sql: "" },
      { kind: "COLUMN_DROPPED", severity: "error", details: "", sql: "" },
    ]);
    expect(report.summary).toBe("Found 2 errors in schema diff.");
  });
});
