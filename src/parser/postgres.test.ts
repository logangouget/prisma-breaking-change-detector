import { describe, it, expect } from "vitest";
import { parseBlock } from "./postgres.js";
import type { DdlBlock } from "../types.js";

function block(type: DdlBlock["type"], rawSql: string): DdlBlock {
  return { type, rawSql, comment: `-- ${type}` };
}

describe("postgres parseBlock", () => {
  describe("DropTable", () => {
    it("parses DROP TABLE", () => {
      const result = parseBlock(block("DropTable", 'DROP TABLE "Post" CASCADE;'));
      expect(result).toEqual({
        type: "DropTable",
        data: { table: "Post" },
      });
    });
  });

  describe("AlterTable", () => {
    it("parses DROP COLUMN", () => {
      const result = parseBlock(
        block("AlterTable", 'ALTER TABLE "User" DROP COLUMN "age";'),
      );
      expect(result).toEqual({
        type: "AlterTable",
        data: {
          table: "User",
          actions: [{ action: "DROP_COLUMN", column: "age" }],
        },
      });
    });

    it("parses SET NOT NULL", () => {
      const result = parseBlock(
        block("AlterTable", 'ALTER TABLE "User" ALTER COLUMN "name" SET NOT NULL;'),
      );
      expect(result).toEqual({
        type: "AlterTable",
        data: {
          table: "User",
          actions: [{ action: "SET_NOT_NULL", column: "name" }],
        },
      });
    });

    it("parses SET DATA TYPE", () => {
      const result = parseBlock(
        block(
          "AlterTable",
          'ALTER TABLE "User" ALTER COLUMN "count" SET DATA TYPE TEXT;',
        ),
      );
      expect(result).toEqual({
        type: "AlterTable",
        data: {
          table: "User",
          actions: [{ action: "SET_DATA_TYPE", column: "count", newType: "TEXT" }],
        },
      });
    });

    it("parses multiple actions in one ALTER TABLE", () => {
      const sql = `ALTER TABLE "User" DROP COLUMN "age",
ALTER COLUMN "name" SET NOT NULL,
ALTER COLUMN "email" SET DATA TYPE TEXT;`;

      const result = parseBlock(block("AlterTable", sql));
      expect(result.type).toBe("AlterTable");
      if (result.type !== "AlterTable") return;

      expect(result.data.table).toBe("User");
      expect(result.data.actions).toHaveLength(3);
      expect(result.data.actions[0]).toEqual({ action: "DROP_COLUMN", column: "age" });
      expect(result.data.actions[1]).toEqual({ action: "SET_NOT_NULL", column: "name" });
      expect(result.data.actions[2]).toEqual({
        action: "SET_DATA_TYPE",
        column: "email",
        newType: "TEXT",
      });
    });

    it("parses ADD COLUMN as non-breaking action", () => {
      const result = parseBlock(
        block("AlterTable", 'ALTER TABLE "User" ADD COLUMN "bio" TEXT;'),
      );
      expect(result.type).toBe("AlterTable");
      if (result.type !== "AlterTable") return;
      expect(result.data.actions[0]).toEqual({ action: "ADD_COLUMN", column: "bio" });
    });

    it("parses DROP DEFAULT", () => {
      const result = parseBlock(
        block("AlterTable", 'ALTER TABLE "User" ALTER COLUMN "role" DROP DEFAULT;'),
      );
      expect(result.type).toBe("AlterTable");
      if (result.type !== "AlterTable") return;
      expect(result.data.actions[0]).toEqual({ action: "DROP_DEFAULT", column: "role" });
    });

    it("returns NonBreaking for unrecognized ALTER TABLE", () => {
      const result = parseBlock(
        block("AlterTable", 'ALTER TABLE "User" RENAME TO "Member";'),
      );
      expect(result).toEqual({ type: "NonBreaking" });
    });
  });

  describe("DropEnum", () => {
    it("parses DROP TYPE", () => {
      const result = parseBlock(block("DropEnum", 'DROP TYPE "Role";'));
      expect(result).toEqual({
        type: "DropEnum",
        data: { enumName: "Role" },
      });
    });
  });

  describe("AlterEnum", () => {
    it("parses AlterEnum block and extracts enum name", () => {
      const sql = `CREATE TYPE "Role_new" AS ENUM ('USER', 'ADMIN');
ALTER TABLE "User" ALTER COLUMN "role" TYPE "Role_new" USING ("role"::text::"Role_new");
ALTER TYPE "Role_new" RENAME TO "Role";
DROP TYPE "Role_old";`;

      const result = parseBlock(block("AlterEnum", sql));
      expect(result.type).toBe("AlterEnum");
      if (result.type !== "AlterEnum") return;
      expect(result.data.enumName).toBe("Role");
    });

    it("handles enum without standard rename pattern", () => {
      const sql = `CREATE TYPE "Status_new" AS ENUM ('ACTIVE', 'INACTIVE');`;
      const result = parseBlock(block("AlterEnum", sql));
      expect(result.type).toBe("AlterEnum");
      if (result.type !== "AlterEnum") return;
      expect(result.data.enumName).toBe("Status");
    });
  });

  describe("DropIndex", () => {
    it("detects unique constraint drop (_key suffix)", () => {
      const result = parseBlock(
        block("DropIndex", 'DROP INDEX "User_email_key";'),
      );
      expect(result).toEqual({
        type: "DropIndex",
        data: { indexName: "User_email_key", isUniqueConstraint: true },
      });
    });

    it("detects regular index drop (_idx suffix)", () => {
      const result = parseBlock(
        block("DropIndex", 'DROP INDEX "User_name_idx";'),
      );
      expect(result).toEqual({
        type: "DropIndex",
        data: { indexName: "User_name_idx", isUniqueConstraint: false },
      });
    });
  });

  describe("DropForeignKey", () => {
    it("parses DROP CONSTRAINT for foreign key", () => {
      const result = parseBlock(
        block(
          "DropForeignKey",
          'ALTER TABLE "Post" DROP CONSTRAINT "Post_authorId_fkey";',
        ),
      );
      expect(result).toEqual({
        type: "DropForeignKey",
        data: { table: "Post", constraintName: "Post_authorId_fkey" },
      });
    });
  });

  describe("non-breaking block types", () => {
    it("returns NonBreaking for CreateTable", () => {
      const result = parseBlock(
        block("CreateTable", 'CREATE TABLE "Post" ("id" SERIAL NOT NULL);'),
      );
      expect(result).toEqual({ type: "NonBreaking" });
    });

    it("returns NonBreaking for CreateIndex", () => {
      const result = parseBlock(
        block("CreateIndex", 'CREATE INDEX "User_name_idx" ON "User"("name");'),
      );
      expect(result).toEqual({ type: "NonBreaking" });
    });

    it("returns NonBreaking for CreateEnum", () => {
      const result = parseBlock(
        block("CreateEnum", `CREATE TYPE "Status" AS ENUM ('ACTIVE', 'INACTIVE');`),
      );
      expect(result).toEqual({ type: "NonBreaking" });
    });
  });
});
