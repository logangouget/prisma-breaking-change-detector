import { describe, it, expect } from "vitest";
import { splitIntoBlocks } from "./sql-parser.js";

describe("splitIntoBlocks", () => {
  it("returns empty array for empty input", () => {
    expect(splitIntoBlocks("")).toEqual([]);
  });

  it("returns empty array for whitespace-only input", () => {
    expect(splitIntoBlocks("   \n\n  ")).toEqual([]);
  });

  it("parses a single DropTable block", () => {
    const sql = `-- DropTable
DROP TABLE "Post" CASCADE;`;

    const blocks = splitIntoBlocks(sql);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].type).toBe("DropTable");
    expect(blocks[0].comment).toBe("-- DropTable");
    expect(blocks[0].rawSql).toBe('DROP TABLE "Post" CASCADE;');
  });

  it("parses multiple blocks", () => {
    const sql = `-- DropForeignKey
ALTER TABLE "Post" DROP CONSTRAINT "Post_authorId_fkey";

-- DropTable
DROP TABLE "Post" CASCADE;

-- AlterTable
ALTER TABLE "User" DROP COLUMN "age";`;

    const blocks = splitIntoBlocks(sql);
    expect(blocks).toHaveLength(3);
    expect(blocks[0].type).toBe("DropForeignKey");
    expect(blocks[1].type).toBe("DropTable");
    expect(blocks[2].type).toBe("AlterTable");
  });

  it("handles multi-line SQL within a block", () => {
    const sql = `-- AlterTable
ALTER TABLE "User" DROP COLUMN "age",
ALTER COLUMN "name" SET NOT NULL,
ALTER COLUMN "email" SET DATA TYPE TEXT;`;

    const blocks = splitIntoBlocks(sql);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].type).toBe("AlterTable");
    expect(blocks[0].rawSql).toContain("DROP COLUMN");
    expect(blocks[0].rawSql).toContain("SET NOT NULL");
  });

  it("handles AlterEnum block with multiple statements", () => {
    const sql = `-- AlterEnum
CREATE TYPE "Role_new" AS ENUM ('USER', 'ADMIN');
ALTER TABLE "User" ALTER COLUMN "role" TYPE "Role_new" USING ("role"::text::"Role_new");
ALTER TYPE "Role" RENAME TO "Role_old";
ALTER TYPE "Role_new" RENAME TO "Role";
DROP TYPE "Role_old";`;

    const blocks = splitIntoBlocks(sql);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].type).toBe("AlterEnum");
    expect(blocks[0].rawSql).toContain("Role_new");
  });

  it("maps unknown comment headers to Unknown type", () => {
    const sql = `-- SomethingNew
SELECT 1;`;

    const blocks = splitIntoBlocks(sql);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].type).toBe("Unknown");
  });

  it("handles CreateTable and CreateIndex blocks", () => {
    const sql = `-- CreateTable
CREATE TABLE "Post" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Post_title_key" ON "Post"("title");`;

    const blocks = splitIntoBlocks(sql);
    expect(blocks).toHaveLength(2);
    expect(blocks[0].type).toBe("CreateTable");
    expect(blocks[1].type).toBe("CreateIndex");
  });

  it("handles MySQL backtick identifiers", () => {
    const sql = `-- DropTable
DROP TABLE \`Post\`;

-- AlterTable
ALTER TABLE \`User\` DROP COLUMN \`age\`;`;

    const blocks = splitIntoBlocks(sql);
    expect(blocks).toHaveLength(2);
    expect(blocks[0].rawSql).toContain("`Post`");
  });

  it("ignores lines before the first block header", () => {
    const sql = `some preamble text

-- DropTable
DROP TABLE "Post" CASCADE;`;

    const blocks = splitIntoBlocks(sql);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].type).toBe("DropTable");
  });
});
