import type { DdlBlock, DdlOperationType } from "../types.js";

const KNOWN_TYPES: Record<string, DdlOperationType> = {
  CreateTable: "CreateTable",
  DropTable: "DropTable",
  AlterTable: "AlterTable",
  CreateEnum: "CreateEnum",
  DropEnum: "DropEnum",
  AlterEnum: "AlterEnum",
  DropForeignKey: "DropForeignKey",
  DropIndex: "DropIndex",
  CreateIndex: "CreateIndex",
  RedefineTables: "RedefineTables",
};

const BLOCK_HEADER = /^-- (\w+)/;

export function splitIntoBlocks(sql: string): DdlBlock[] {
  const lines = sql.split("\n");
  const blocks: DdlBlock[] = [];

  let currentComment = "";
  let currentType: DdlOperationType = "Unknown";
  let currentLines: string[] = [];

  function flush() {
    const rawSql = currentLines.join("\n").trim();
    if (rawSql && currentComment) {
      blocks.push({ type: currentType, rawSql, comment: currentComment });
    }
    currentLines = [];
    currentComment = "";
    currentType = "Unknown";
  }

  for (const line of lines) {
    const match = line.match(BLOCK_HEADER);
    if (match) {
      flush();
      currentComment = line;
      currentType = KNOWN_TYPES[match[1]] ?? "Unknown";
    } else {
      currentLines.push(line);
    }
  }

  flush();
  return blocks;
}
