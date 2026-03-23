export type Severity = "error" | "warning";

export type Provider = "postgresql" | "mysql" | "sqlite";

export type BreakingChangeKind =
  | "TABLE_DROPPED"
  | "COLUMN_DROPPED"
  | "COLUMN_TYPE_CHANGED"
  | "COLUMN_MADE_REQUIRED"
  | "ENUM_DROPPED"
  | "ENUM_VALUES_REMOVED"
  | "UNIQUE_CONSTRAINT_DROPPED"
  | "FOREIGN_KEY_DROPPED";

export interface BreakingChange {
  kind: BreakingChangeKind;
  severity: Severity;
  table?: string;
  column?: string;
  enumName?: string;
  constraintName?: string;
  details: string;
  sql: string;
}

export type DdlOperationType =
  | "CreateTable"
  | "DropTable"
  | "AlterTable"
  | "CreateEnum"
  | "DropEnum"
  | "AlterEnum"
  | "DropForeignKey"
  | "DropIndex"
  | "CreateIndex"
  | "RedefineTables"
  | "Unknown";

export interface DdlBlock {
  type: DdlOperationType;
  rawSql: string;
  comment: string;
}

export type AlterAction =
  | { action: "DROP_COLUMN"; column: string }
  | { action: "SET_NOT_NULL"; column: string }
  | { action: "DROP_NOT_NULL"; column: string }
  | { action: "SET_DATA_TYPE"; column: string; newType: string }
  | { action: "ADD_COLUMN"; column: string }
  | { action: "DROP_DEFAULT"; column: string }
  | { action: "SET_DEFAULT"; column: string }
  | { action: "MODIFY_COLUMN"; column: string; nullable: boolean; newType: string };

export interface ParsedAlterTable {
  table: string;
  actions: AlterAction[];
}

export interface ParsedDropTable {
  table: string;
}

export interface ParsedDropEnum {
  enumName: string;
}

export interface ParsedAlterEnum {
  enumName: string;
  removedValues: string[];
}

export interface ParsedDropIndex {
  indexName: string;
  isUniqueConstraint: boolean;
}

export interface ParsedDropForeignKey {
  table: string;
  constraintName: string;
}

export type ParsedOperation =
  | { type: "DropTable"; data: ParsedDropTable }
  | { type: "AlterTable"; data: ParsedAlterTable }
  | { type: "DropEnum"; data: ParsedDropEnum }
  | { type: "AlterEnum"; data: ParsedAlterEnum }
  | { type: "DropIndex"; data: ParsedDropIndex }
  | { type: "DropForeignKey"; data: ParsedDropForeignKey }
  | { type: "NonBreaking" };

export type OutputFormat = "text" | "json" | "github";

export interface Report {
  breakingChanges: BreakingChange[];
  hasBreakingChanges: boolean;
  summary: string;
}

export interface DiffResult {
  sql: string;
  provider: Provider;
}
