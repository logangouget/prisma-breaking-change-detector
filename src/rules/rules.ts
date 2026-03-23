import type { BreakingChange, ParsedOperation } from "../types.js";

export type Rule = (op: ParsedOperation, rawSql: string) => BreakingChange[];

export const dropTableRule: Rule = (op, rawSql) => {
  if (op.type !== "DropTable") return [];
  return [
    {
      kind: "TABLE_DROPPED",
      severity: "error",
      table: op.data.table,
      details: `Table "${op.data.table}" was dropped. All data will be lost and queries against this table will fail.`,
      sql: rawSql,
    },
  ];
};

export const dropColumnRule: Rule = (op, rawSql) => {
  if (op.type !== "AlterTable") return [];
  return op.data.actions
    .filter((a) => a.action === "DROP_COLUMN" && !a.column.startsWith("FK:"))
    .map((a) => ({
      kind: "COLUMN_DROPPED" as const,
      severity: "error" as const,
      table: op.data.table,
      column: a.column,
      details: `Column "${a.column}" was dropped from table "${op.data.table}". Data in this column will be lost.`,
      sql: rawSql,
    }));
};

export const columnMadeRequiredRule: Rule = (op, rawSql) => {
  if (op.type !== "AlterTable") return [];
  return op.data.actions
    .filter((a) => a.action === "SET_NOT_NULL")
    .map((a) => ({
      kind: "COLUMN_MADE_REQUIRED" as const,
      severity: "error" as const,
      table: op.data.table,
      column: a.column,
      details: `Column "${a.column}" on table "${op.data.table}" was made required (NOT NULL). Existing rows with NULL values will cause the migration to fail.`,
      sql: rawSql,
    }));
};

export const columnTypeChangedRule: Rule = (op, rawSql) => {
  if (op.type !== "AlterTable") return [];

  const changes: BreakingChange[] = [];

  for (const a of op.data.actions) {
    if (a.action === "SET_DATA_TYPE") {
      changes.push({
        kind: "COLUMN_TYPE_CHANGED",
        severity: "error",
        table: op.data.table,
        column: a.column,
        details: `Column "${a.column}" on table "${op.data.table}" changed type to ${a.newType}. This may cause data loss or cast failures.`,
        sql: rawSql,
      });
    }
    if (a.action === "MODIFY_COLUMN") {
      changes.push({
        kind: "COLUMN_TYPE_CHANGED",
        severity: "error",
        table: op.data.table,
        column: a.column,
        details: `Column "${a.column}" on table "${op.data.table}" was modified to type ${a.newType}. This may cause data loss or cast failures.`,
        sql: rawSql,
      });
      if (!a.nullable) {
        changes.push({
          kind: "COLUMN_MADE_REQUIRED",
          severity: "error",
          table: op.data.table,
          column: a.column,
          details: `Column "${a.column}" on table "${op.data.table}" was made NOT NULL via MODIFY.`,
          sql: rawSql,
        });
      }
    }
  }

  return changes;
};

export const dropEnumRule: Rule = (op, rawSql) => {
  if (op.type !== "DropEnum") return [];
  return [
    {
      kind: "ENUM_DROPPED",
      severity: "error",
      enumName: op.data.enumName,
      details: `Enum "${op.data.enumName}" was dropped. All columns using this enum will break.`,
      sql: rawSql,
    },
  ];
};

export const alterEnumRule: Rule = (op, rawSql) => {
  if (op.type !== "AlterEnum") return [];
  return [
    {
      kind: "ENUM_VALUES_REMOVED",
      severity: "error",
      enumName: op.data.enumName,
      details: `Enum "${op.data.enumName}" was modified (values may have been removed). Existing rows with removed values will cause failures.`,
      sql: rawSql,
    },
  ];
};

export const dropUniqueConstraintRule: Rule = (op, rawSql) => {
  if (op.type !== "DropIndex") return [];
  if (!op.data.isUniqueConstraint) return [];
  return [
    {
      kind: "UNIQUE_CONSTRAINT_DROPPED",
      severity: "warning",
      constraintName: op.data.indexName,
      details: `Unique constraint "${op.data.indexName}" was dropped. Duplicate values may be inserted.`,
      sql: rawSql,
    },
  ];
};

export const dropForeignKeyRule: Rule = (op, rawSql) => {
  if (op.type !== "DropForeignKey") return [];
  return [
    {
      kind: "FOREIGN_KEY_DROPPED",
      severity: "warning",
      table: op.data.table,
      constraintName: op.data.constraintName,
      details: `Foreign key "${op.data.constraintName}" on table "${op.data.table}" was dropped. Referential integrity will no longer be enforced.`,
      sql: rawSql,
    },
  ];
};

export const allRules: Rule[] = [
  dropTableRule,
  dropColumnRule,
  columnMadeRequiredRule,
  columnTypeChangedRule,
  dropEnumRule,
  alterEnumRule,
  dropUniqueConstraintRule,
  dropForeignKeyRule,
];
