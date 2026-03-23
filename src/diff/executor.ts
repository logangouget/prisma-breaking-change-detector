import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import type { DiffResult, Provider } from "../types.js";

export function detectProvider(schemaContent: string): Provider {
  const match = schemaContent.match(
    /provider\s*=\s*"(postgresql|postgres|mysql|sqlite|cockroachdb)"/,
  );
  if (!match) {
    throw new Error(
      'Could not detect database provider from schema. Expected provider = "postgresql" | "mysql" | "sqlite" in datasource block.',
    );
  }

  const raw = match[1];
  if (raw === "postgres" || raw === "cockroachdb") return "postgresql";
  return raw as Provider;
}

export function detectPrismaVersion(): { major: number; flags: "schema-datamodel" | "schema" } {
  try {
    const output = execSync("npx prisma --version", {
      encoding: "utf-8",
      timeout: 30_000,
    });
    const match = output.match(/prisma\s*:\s*(\d+)\./);
    const major = match ? parseInt(match[1], 10) : 0;

    // Prisma 5 and 6 use --from-schema-datamodel
    // Prisma 7+ uses --from-schema
    if (major >= 7) {
      return { major, flags: "schema" };
    }
    return { major, flags: "schema-datamodel" };
  } catch {
    // Default to schema-datamodel (most common currently)
    return { major: 0, flags: "schema-datamodel" };
  }
}

export function buildDiffCommand(
  oldSchemaPath: string,
  newSchemaPath: string,
  flagStyle: "schema-datamodel" | "schema",
): string {
  const fromFlag = flagStyle === "schema" ? "--from-schema" : "--from-schema-datamodel";
  const toFlag = flagStyle === "schema" ? "--to-schema" : "--to-schema-datamodel";

  return `npx prisma migrate diff ${fromFlag} ${oldSchemaPath} ${toFlag} ${newSchemaPath} --script`;
}

export function executeDiff(
  oldSchemaPath: string,
  newSchemaPath: string,
): DiffResult {
  const schemaContent = readFileSync(newSchemaPath, "utf-8");
  const provider = detectProvider(schemaContent);
  const { flags } = detectPrismaVersion();
  const command = buildDiffCommand(oldSchemaPath, newSchemaPath, flags);

  try {
    const sql = execSync(command, {
      encoding: "utf-8",
      timeout: 60_000,
      env: {
        ...process.env,
        // Prisma may need a dummy DATABASE_URL for schema parsing
        DATABASE_URL: process.env.DATABASE_URL ?? "postgresql://dummy:dummy@localhost:5432/dummy",
      },
    });

    return { sql: sql.trim(), provider };
  } catch (err: unknown) {
    if (err && typeof err === "object" && "status" in err) {
      const execErr = err as { status: number; stdout: string; stderr: string };
      // Exit code 2 with --exit-code means "diff not empty" — that's fine
      // But without --exit-code, non-zero means error
      if (execErr.stderr) {
        throw new Error(`prisma migrate diff failed:\n${execErr.stderr}`);
      }
      // Some versions output the script to stdout even on error exit
      if (execErr.stdout) {
        return { sql: execErr.stdout.trim(), provider };
      }
    }
    throw new Error(`Failed to run prisma migrate diff: ${err}`);
  }
}
