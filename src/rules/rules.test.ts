import { describe, it, expect } from "vitest";
import {
  dropTableRule,
  dropColumnRule,
  columnMadeRequiredRule,
  columnTypeChangedRule,
  dropEnumRule,
  alterEnumRule,
  dropUniqueConstraintRule,
  dropForeignKeyRule,
} from "./rules.js";
import type { ParsedOperation } from "../types.js";

const SQL = "-- test sql";

describe("rules", () => {
  describe("dropTableRule", () => {
    it("detects dropped table", () => {
      const op: ParsedOperation = { type: "DropTable", data: { table: "Post" } };
      const result = dropTableRule(op, SQL);
      expect(result).toHaveLength(1);
      expect(result[0].kind).toBe("TABLE_DROPPED");
      expect(result[0].severity).toBe("error");
      expect(result[0].table).toBe("Post");
    });

    it("ignores non-DropTable operations", () => {
      const op: ParsedOperation = { type: "NonBreaking" };
      expect(dropTableRule(op, SQL)).toEqual([]);
    });
  });

  describe("dropColumnRule", () => {
    it("detects dropped column", () => {
      const op: ParsedOperation = {
        type: "AlterTable",
        data: {
          table: "User",
          actions: [{ action: "DROP_COLUMN", column: "age" }],
        },
      };
      const result = dropColumnRule(op, SQL);
      expect(result).toHaveLength(1);
      expect(result[0].kind).toBe("COLUMN_DROPPED");
      expect(result[0].table).toBe("User");
      expect(result[0].column).toBe("age");
    });

    it("detects multiple dropped columns", () => {
      const op: ParsedOperation = {
        type: "AlterTable",
        data: {
          table: "User",
          actions: [
            { action: "DROP_COLUMN", column: "age" },
            { action: "DROP_COLUMN", column: "bio" },
          ],
        },
      };
      expect(dropColumnRule(op, SQL)).toHaveLength(2);
    });

    it("ignores ADD_COLUMN", () => {
      const op: ParsedOperation = {
        type: "AlterTable",
        data: {
          table: "User",
          actions: [{ action: "ADD_COLUMN", column: "bio" }],
        },
      };
      expect(dropColumnRule(op, SQL)).toEqual([]);
    });
  });

  describe("columnMadeRequiredRule", () => {
    it("detects SET NOT NULL", () => {
      const op: ParsedOperation = {
        type: "AlterTable",
        data: {
          table: "User",
          actions: [{ action: "SET_NOT_NULL", column: "name" }],
        },
      };
      const result = columnMadeRequiredRule(op, SQL);
      expect(result).toHaveLength(1);
      expect(result[0].kind).toBe("COLUMN_MADE_REQUIRED");
      expect(result[0].severity).toBe("error");
    });
  });

  describe("columnTypeChangedRule", () => {
    it("detects SET DATA TYPE", () => {
      const op: ParsedOperation = {
        type: "AlterTable",
        data: {
          table: "User",
          actions: [{ action: "SET_DATA_TYPE", column: "count", newType: "TEXT" }],
        },
      };
      const result = columnTypeChangedRule(op, SQL);
      expect(result).toHaveLength(1);
      expect(result[0].kind).toBe("COLUMN_TYPE_CHANGED");
    });

    it("detects MODIFY_COLUMN (MySQL)", () => {
      const op: ParsedOperation = {
        type: "AlterTable",
        data: {
          table: "User",
          actions: [
            { action: "MODIFY_COLUMN", column: "name", nullable: false, newType: "VARCHAR(255)" },
          ],
        },
      };
      const result = columnTypeChangedRule(op, SQL);
      // Should detect both TYPE_CHANGED and MADE_REQUIRED
      expect(result).toHaveLength(2);
      expect(result[0].kind).toBe("COLUMN_TYPE_CHANGED");
      expect(result[1].kind).toBe("COLUMN_MADE_REQUIRED");
    });

    it("MODIFY_COLUMN nullable does not add MADE_REQUIRED", () => {
      const op: ParsedOperation = {
        type: "AlterTable",
        data: {
          table: "User",
          actions: [
            { action: "MODIFY_COLUMN", column: "bio", nullable: true, newType: "TEXT" },
          ],
        },
      };
      const result = columnTypeChangedRule(op, SQL);
      expect(result).toHaveLength(1);
      expect(result[0].kind).toBe("COLUMN_TYPE_CHANGED");
    });
  });

  describe("dropEnumRule", () => {
    it("detects dropped enum", () => {
      const op: ParsedOperation = { type: "DropEnum", data: { enumName: "Role" } };
      const result = dropEnumRule(op, SQL);
      expect(result).toHaveLength(1);
      expect(result[0].kind).toBe("ENUM_DROPPED");
      expect(result[0].enumName).toBe("Role");
    });
  });

  describe("alterEnumRule", () => {
    it("detects altered enum", () => {
      const op: ParsedOperation = {
        type: "AlterEnum",
        data: { enumName: "Role", removedValues: [] },
      };
      const result = alterEnumRule(op, SQL);
      expect(result).toHaveLength(1);
      expect(result[0].kind).toBe("ENUM_VALUES_REMOVED");
    });
  });

  describe("dropUniqueConstraintRule", () => {
    it("detects unique constraint drop", () => {
      const op: ParsedOperation = {
        type: "DropIndex",
        data: { indexName: "User_email_key", isUniqueConstraint: true },
      };
      const result = dropUniqueConstraintRule(op, SQL);
      expect(result).toHaveLength(1);
      expect(result[0].kind).toBe("UNIQUE_CONSTRAINT_DROPPED");
      expect(result[0].severity).toBe("warning");
    });

    it("ignores regular index drop", () => {
      const op: ParsedOperation = {
        type: "DropIndex",
        data: { indexName: "User_name_idx", isUniqueConstraint: false },
      };
      expect(dropUniqueConstraintRule(op, SQL)).toEqual([]);
    });
  });

  describe("dropForeignKeyRule", () => {
    it("detects foreign key drop", () => {
      const op: ParsedOperation = {
        type: "DropForeignKey",
        data: { table: "Post", constraintName: "Post_authorId_fkey" },
      };
      const result = dropForeignKeyRule(op, SQL);
      expect(result).toHaveLength(1);
      expect(result[0].kind).toBe("FOREIGN_KEY_DROPPED");
      expect(result[0].severity).toBe("warning");
    });
  });
});
