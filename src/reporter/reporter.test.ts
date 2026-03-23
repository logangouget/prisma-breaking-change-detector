import { describe, it, expect } from "vitest";
import { formatReport } from "./reporter.js";
import type { Report } from "../types.js";

const emptyReport: Report = {
  breakingChanges: [],
  hasBreakingChanges: false,
  summary: "No breaking changes detected.",
};

const reportWithChanges: Report = {
  breakingChanges: [
    {
      kind: "TABLE_DROPPED",
      severity: "error",
      table: "Post",
      details: 'Table "Post" was dropped.',
      sql: 'DROP TABLE "Post" CASCADE;',
    },
    {
      kind: "UNIQUE_CONSTRAINT_DROPPED",
      severity: "warning",
      constraintName: "User_email_key",
      details: 'Unique constraint "User_email_key" was dropped.',
      sql: 'DROP INDEX "User_email_key";',
    },
  ],
  hasBreakingChanges: true,
  summary: "Found 1 error and 1 warning in schema diff.",
};

describe("formatReport", () => {
  describe("text format", () => {
    it("shows success for no breaking changes", () => {
      const output = formatReport(emptyReport, "text");
      expect(output).toContain("No breaking changes detected.");
    });

    it("shows breaking changes with details", () => {
      const output = formatReport(reportWithChanges, "text");
      expect(output).toContain("TABLE_DROPPED");
      expect(output).toContain("Table: Post");
      expect(output).toContain("UNIQUE_CONSTRAINT_DROPPED");
      expect(output).toContain("Constraint: User_email_key");
    });

    it("includes severity labels", () => {
      const output = formatReport(reportWithChanges, "text");
      expect(output).toContain("ERROR");
      expect(output).toContain("WARN");
    });
  });

  describe("json format", () => {
    it("outputs valid JSON", () => {
      const output = formatReport(reportWithChanges, "json");
      const parsed = JSON.parse(output);
      expect(parsed.hasBreakingChanges).toBe(true);
      expect(parsed.breakingChanges).toHaveLength(2);
    });

    it("includes all fields", () => {
      const output = formatReport(reportWithChanges, "json");
      const parsed = JSON.parse(output);
      expect(parsed.breakingChanges[0].kind).toBe("TABLE_DROPPED");
      expect(parsed.breakingChanges[0].severity).toBe("error");
      expect(parsed.breakingChanges[0].table).toBe("Post");
      expect(parsed.summary).toContain("1 error");
    });

    it("handles empty report", () => {
      const output = formatReport(emptyReport, "json");
      const parsed = JSON.parse(output);
      expect(parsed.hasBreakingChanges).toBe(false);
      expect(parsed.breakingChanges).toEqual([]);
    });
  });

  describe("github format", () => {
    it("outputs notice for no breaking changes", () => {
      const output = formatReport(emptyReport, "github");
      expect(output).toBe("::notice::No breaking changes detected.");
    });

    it("outputs error and warning annotations", () => {
      const output = formatReport(reportWithChanges, "github");
      expect(output).toContain("::error title=TABLE_DROPPED::");
      expect(output).toContain("::warning title=UNIQUE_CONSTRAINT_DROPPED::");
    });
  });
});
