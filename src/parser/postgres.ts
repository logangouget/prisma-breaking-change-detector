import type {
  DdlBlock,
  ParsedOperation,
  AlterAction,
} from "../types.js";

function unquote(s: string): string {
  return s.replace(/^"(.*)"$/, "$1");
}

function parseDropTable(sql: string): ParsedOperation | null {
  const match = sql.match(/DROP TABLE "([^"]+)"/);
  if (!match) return null;
  return { type: "DropTable", data: { table: match[1] } };
}

function parseAlterTableActions(sql: string): ParsedOperation | null {
  const tableMatch = sql.match(/ALTER TABLE "([^"]+)"/);
  if (!tableMatch) return null;

  const table = tableMatch[1];
  const actions: AlterAction[] = [];

  // Match individual ALTER actions after the table name
  const body = sql.slice(tableMatch.index! + tableMatch[0].length);

  // DROP COLUMN
  for (const m of body.matchAll(/DROP COLUMN "([^"]+)"/g)) {
    actions.push({ action: "DROP_COLUMN", column: m[1] });
  }

  // SET NOT NULL
  for (const m of body.matchAll(
    /ALTER COLUMN "([^"]+)" SET NOT NULL/g,
  )) {
    actions.push({ action: "SET_NOT_NULL", column: m[1] });
  }

  // DROP NOT NULL
  for (const m of body.matchAll(
    /ALTER COLUMN "([^"]+)" DROP NOT NULL/g,
  )) {
    actions.push({ action: "DROP_NOT_NULL", column: m[1] });
  }

  // SET DATA TYPE
  for (const m of body.matchAll(
    /ALTER COLUMN "([^"]+)" SET DATA TYPE ([^,;\n]+)/g,
  )) {
    actions.push({
      action: "SET_DATA_TYPE",
      column: m[1],
      newType: m[2].trim(),
    });
  }

  // ADD COLUMN
  for (const m of body.matchAll(/ADD COLUMN "([^"]+)"/g)) {
    actions.push({ action: "ADD_COLUMN", column: m[1] });
  }

  // DROP DEFAULT
  for (const m of body.matchAll(
    /ALTER COLUMN "([^"]+)" DROP DEFAULT/g,
  )) {
    actions.push({ action: "DROP_DEFAULT", column: m[1] });
  }

  // SET DEFAULT
  for (const m of body.matchAll(
    /ALTER COLUMN "([^"]+)" SET DEFAULT/g,
  )) {
    actions.push({ action: "SET_DEFAULT", column: m[1] });
  }

  if (actions.length === 0) return null;
  return { type: "AlterTable", data: { table, actions } };
}

function parseDropEnum(sql: string): ParsedOperation | null {
  const match = sql.match(/DROP TYPE "([^"]+)"/);
  if (!match) return null;
  return { type: "DropEnum", data: { enumName: match[1] } };
}

function parseAlterEnum(sql: string): ParsedOperation | null {
  // AlterEnum blocks create a new type, migrate columns, rename old, drop old.
  // We detect removed values by comparing the new CREATE TYPE values to
  // the old type name (which we extract from RENAME).

  // Extract new enum values from CREATE TYPE "X_new" AS ENUM (...)
  const createMatch = sql.match(
    /CREATE TYPE "([^"]+)" AS ENUM \(([^)]*)\)/,
  );
  if (!createMatch) return null;

  const newValues = createMatch[2]
    .split(",")
    .map((v) => v.trim().replace(/^'|'$/g, ""))
    .filter(Boolean);

  // Extract original enum name from RENAME TO
  const renameMatch = sql.match(
    /ALTER TYPE "([^"]+)_new" RENAME TO "([^"]+)"/,
  );
  const enumName = renameMatch ? renameMatch[2] : createMatch[1].replace(/_new$/, "");

  // We can't know removed values from the DDL alone without the old schema,
  // but the presence of an AlterEnum block with CREATE TYPE means values changed.
  // The rule engine should flag this. We return the new values so the rule
  // can report them.
  //
  // Actually, we CAN detect removed values if the old CREATE TYPE is embedded
  // (it's not in standard AlterEnum blocks). So we'll just flag the enum as altered.
  // The caller should compare with context if needed.

  return {
    type: "AlterEnum",
    data: { enumName, removedValues: [] },
  };
}

function parseDropIndex(sql: string): ParsedOperation | null {
  const match = sql.match(/DROP INDEX "([^"]+)"/);
  if (!match) return null;

  const indexName = match[1];
  // Prisma names unique constraint indexes with _key suffix
  const isUniqueConstraint = indexName.endsWith("_key");

  return { type: "DropIndex", data: { indexName, isUniqueConstraint } };
}

function parseDropForeignKey(sql: string): ParsedOperation | null {
  const match = sql.match(
    /ALTER TABLE "([^"]+)" DROP CONSTRAINT "([^"]+)"/,
  );
  if (!match) return null;

  return {
    type: "DropForeignKey",
    data: { table: match[1], constraintName: match[2] },
  };
}

export function parseBlock(block: DdlBlock): ParsedOperation {
  switch (block.type) {
    case "DropTable":
      return parseDropTable(block.rawSql) ?? { type: "NonBreaking" };

    case "AlterTable":
      return parseAlterTableActions(block.rawSql) ?? { type: "NonBreaking" };

    case "DropEnum":
      return parseDropEnum(block.rawSql) ?? { type: "NonBreaking" };

    case "AlterEnum":
      return parseAlterEnum(block.rawSql) ?? { type: "NonBreaking" };

    case "DropIndex":
      return parseDropIndex(block.rawSql) ?? { type: "NonBreaking" };

    case "DropForeignKey":
      return parseDropForeignKey(block.rawSql) ?? { type: "NonBreaking" };

    case "CreateTable":
    case "CreateEnum":
    case "CreateIndex":
    case "RedefineTables":
    case "Unknown":
      return { type: "NonBreaking" };
  }
}
