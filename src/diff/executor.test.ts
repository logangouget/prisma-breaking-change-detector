import { describe, it, expect } from "vitest";
import { detectProvider, buildDiffCommand } from "./executor.js";

describe("detectProvider", () => {
  it('detects postgresql from provider = "postgresql"', () => {
    const schema = `
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}`;
    expect(detectProvider(schema)).toBe("postgresql");
  });

  it('detects postgresql from provider = "postgres"', () => {
    const schema = `
datasource db {
  provider = "postgres"
  url      = env("DATABASE_URL")
}`;
    expect(detectProvider(schema)).toBe("postgresql");
  });

  it('treats cockroachdb as postgresql', () => {
    const schema = `
datasource db {
  provider = "cockroachdb"
  url      = env("DATABASE_URL")
}`;
    expect(detectProvider(schema)).toBe("postgresql");
  });

  it("detects mysql", () => {
    const schema = `
datasource db {
  provider = "mysql"
  url      = env("DATABASE_URL")
}`;
    expect(detectProvider(schema)).toBe("mysql");
  });

  it("detects sqlite", () => {
    const schema = `
datasource db {
  provider = "sqlite"
  url      = "file:./dev.db"
}`;
    expect(detectProvider(schema)).toBe("sqlite");
  });

  it("throws for missing provider", () => {
    expect(() => detectProvider("generator client {}")).toThrow(
      /Could not detect database provider/,
    );
  });

  it("throws for unsupported provider", () => {
    const schema = `
datasource db {
  provider = "mongodb"
  url      = env("DATABASE_URL")
}`;
    expect(() => detectProvider(schema)).toThrow(
      /Could not detect database provider/,
    );
  });
});

describe("buildDiffCommand", () => {
  it("builds command with schema-datamodel flags (prisma 5/6)", () => {
    const cmd = buildDiffCommand("old.prisma", "new.prisma", "schema-datamodel");
    expect(cmd).toBe(
      "npx prisma migrate diff --from-schema-datamodel old.prisma --to-schema-datamodel new.prisma --script",
    );
  });

  it("builds command with schema flags (prisma 7+)", () => {
    const cmd = buildDiffCommand("old.prisma", "new.prisma", "schema");
    expect(cmd).toBe(
      "npx prisma migrate diff --from-schema old.prisma --to-schema new.prisma --script",
    );
  });
});
