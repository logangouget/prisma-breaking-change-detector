import { describe, it, expect } from "vitest";
import { parseBlock } from "./mysql.js";
import type { DdlBlock } from "../types.js";

function block(type: DdlBlock["type"], rawSql: string): DdlBlock {
  return { type, rawSql, comment: `-- ${type}` };
}

describe("mysql parseBlock", () => {
  it("parses DROP TABLE with backticks", () => {
    const result = parseBlock(block("DropTable", "DROP TABLE `Post`;"));
    expect(result).toEqual({ type: "DropTable", data: { table: "Post" } });
  });

  it("parses DROP COLUMN with backticks", () => {
    const result = parseBlock(
      block("AlterTable", "ALTER TABLE `User` DROP COLUMN `age`;"),
    );
    expect(result).toEqual({
      type: "AlterTable",
      data: {
        table: "User",
        actions: [{ action: "DROP_COLUMN", column: "age" }],
      },
    });
  });

  it("parses MODIFY column", () => {
    const result = parseBlock(
      block("AlterTable", "ALTER TABLE `User` MODIFY `name` VARCHAR(255) NOT NULL;"),
    );
    expect(result.type).toBe("AlterTable");
    if (result.type !== "AlterTable") return;
    expect(result.data.actions[0]).toEqual({
      action: "MODIFY_COLUMN",
      column: "name",
      nullable: false,
      newType: "VARCHAR(255)",
    });
  });

  it("parses MODIFY column that is nullable", () => {
    const result = parseBlock(
      block("AlterTable", "ALTER TABLE `User` MODIFY `bio` TEXT;"),
    );
    expect(result.type).toBe("AlterTable");
    if (result.type !== "AlterTable") return;
    expect(result.data.actions[0]).toEqual({
      action: "MODIFY_COLUMN",
      column: "bio",
      nullable: true,
      newType: "TEXT",
    });
  });

  it("parses DROP FOREIGN KEY", () => {
    const result = parseBlock(
      block(
        "DropForeignKey",
        "ALTER TABLE `Post` DROP FOREIGN KEY `Post_authorId_fkey`;",
      ),
    );
    expect(result).toEqual({
      type: "DropForeignKey",
      data: { table: "Post", constraintName: "Post_authorId_fkey" },
    });
  });

  it("parses DROP INDEX with _key suffix as unique constraint", () => {
    const result = parseBlock(
      block("DropIndex", "DROP INDEX `User_email_key` ON `User`;"),
    );
    expect(result).toEqual({
      type: "DropIndex",
      data: { indexName: "User_email_key", isUniqueConstraint: true },
    });
  });

  it("returns NonBreaking for CreateTable", () => {
    const result = parseBlock(
      block("CreateTable", "CREATE TABLE `Post` (`id` INT NOT NULL AUTO_INCREMENT);"),
    );
    expect(result).toEqual({ type: "NonBreaking" });
  });
});
