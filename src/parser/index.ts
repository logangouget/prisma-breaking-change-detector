import type { DdlBlock, ParsedOperation, Provider } from "../types.js";
import { parseBlock as parsePostgres } from "./postgres.js";
import { parseBlock as parseMysql } from "./mysql.js";

export function parseBlock(block: DdlBlock, provider: Provider): ParsedOperation {
  switch (provider) {
    case "postgresql":
      return parsePostgres(block);
    case "mysql":
      return parseMysql(block);
    case "sqlite":
      // SQLite uses table recreation; not yet supported
      return { type: "NonBreaking" };
  }
}
