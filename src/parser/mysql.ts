import type {
  DdlBlock,
  ParsedOperation,
  AlterAction,
} from "../types.js";

function parseDropTable(sql: string): ParsedOperation | null {
  const match = sql.match(/DROP TABLE `([^`]+)`/);
  if (!match) return null;
  return { type: "DropTable", data: { table: match[1] } };
}

function parseAlterTable(sql: string): ParsedOperation | null {
  const tableMatch = sql.match(/ALTER TABLE `([^`]+)`/);
  if (!tableMatch) return null;

  const table = tableMatch[1];
  const actions: AlterAction[] = [];
  const body = sql.slice(tableMatch.index! + tableMatch[0].length);

  // DROP COLUMN
  for (const m of body.matchAll(/DROP COLUMN `([^`]+)`/g)) {
    actions.push({ action: "DROP_COLUMN", column: m[1] });
  }

  // MODIFY (MySQL uses MODIFY instead of ALTER COLUMN ... SET DATA TYPE)
  // MODIFY `col` TYPE [NOT NULL] [DEFAULT ...]
  for (const m of body.matchAll(
    /MODIFY `([^`]+)` ([^,;]+)/g,
  )) {
    const column = m[1];
    const definition = m[2].trim();
    const nullable = !definition.includes("NOT NULL");
    // Extract type: everything before NOT NULL / DEFAULT / end
    const newType = definition
      .replace(/NOT NULL/g, "")
      .replace(/DEFAULT\s+.*/g, "")
      .trim();

    actions.push({
      action: "MODIFY_COLUMN",
      column,
      nullable,
      newType,
    });
  }

  // DROP FOREIGN KEY (MySQL-specific syntax)
  for (const m of body.matchAll(/DROP FOREIGN KEY `([^`]+)`/g)) {
    // We handle this as an AlterTable action but the rule engine
    // will also check DropForeignKey blocks
    actions.push({ action: "DROP_COLUMN", column: `FK:${m[1]}` });
  }

  if (actions.length === 0) return null;
  return { type: "AlterTable", data: { table, actions } };
}

function parseDropForeignKey(sql: string): ParsedOperation | null {
  const match = sql.match(
    /ALTER TABLE `([^`]+)` DROP FOREIGN KEY `([^`]+)`/,
  );
  if (!match) return null;
  return {
    type: "DropForeignKey",
    data: { table: match[1], constraintName: match[2] },
  };
}

function parseDropIndex(sql: string): ParsedOperation | null {
  const match = sql.match(/DROP INDEX `([^`]+)`/);
  if (!match) return null;

  const indexName = match[1];
  const isUniqueConstraint = indexName.endsWith("_key");
  return { type: "DropIndex", data: { indexName, isUniqueConstraint } };
}

export function parseBlock(block: DdlBlock): ParsedOperation {
  switch (block.type) {
    case "DropTable":
      return parseDropTable(block.rawSql) ?? { type: "NonBreaking" };

    case "AlterTable":
      return parseAlterTable(block.rawSql) ?? { type: "NonBreaking" };

    case "DropForeignKey":
      return parseDropForeignKey(block.rawSql) ?? { type: "NonBreaking" };

    case "DropIndex":
      return parseDropIndex(block.rawSql) ?? { type: "NonBreaking" };

    // MySQL doesn't have PostgreSQL-style enum types (uses inline ENUMs)
    case "DropEnum":
    case "AlterEnum":
    case "CreateTable":
    case "CreateEnum":
    case "CreateIndex":
    case "RedefineTables":
    case "Unknown":
      return { type: "NonBreaking" };
  }
}
