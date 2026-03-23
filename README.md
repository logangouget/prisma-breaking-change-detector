# Prisma Breaking Change Detector

Detects breaking schema changes in Prisma by comparing two `.prisma` files using `prisma migrate diff` and analyzing the resulting SQL DDL output.

## How It Works

```
old.prisma + new.prisma
        │
        ▼
  prisma migrate diff --script
        │
        ▼
  SQL DDL output
        │
        ▼
  Parse & classify breaking changes
        │
        ▼
  Report (text / json / github)
```

## Usage

```bash
npx tsx src/index.ts <old-schema> <new-schema> [--format text|json|github]
```

**Examples:**

```bash
# Human-readable output (default)
npx tsx src/index.ts old.prisma new.prisma

# JSON for CI pipelines
npx tsx src/index.ts old.prisma new.prisma --format json

# GitHub Actions annotations
npx tsx src/index.ts old.prisma new.prisma --format github
```

**Exit codes:**

| Code | Meaning |
|------|---------|
| 0 | No breaking changes |
| 1 | Breaking changes detected |
| 2 | Execution error |

## Detected Breaking Changes

| Kind | Severity | Description |
|------|----------|-------------|
| `TABLE_DROPPED` | error | A model/table was removed |
| `COLUMN_DROPPED` | error | A field/column was removed |
| `COLUMN_TYPE_CHANGED` | error | A field's type was changed |
| `COLUMN_MADE_REQUIRED` | error | A field changed from optional to required |
| `ENUM_DROPPED` | error | An enum type was removed |
| `ENUM_VALUES_REMOVED` | error | Values were removed from an enum |
| `UNIQUE_CONSTRAINT_DROPPED` | warning | A unique constraint was removed |
| `FOREIGN_KEY_DROPPED` | warning | A foreign key relation was removed |

## Supported Providers

- **PostgreSQL** — full support
- **MySQL** — full support
- **SQLite** — not yet supported (uses table recreation pattern)

## Development

```bash
npm install
npm test           # run all tests
npm run test:watch # watch mode
npm run build      # compile TypeScript
```

### Project Structure

```
src/
  index.ts                # CLI entry point
  cli.ts                  # Argument parsing + orchestration
  types.ts                # Shared type definitions
  diff/executor.ts        # Runs prisma migrate diff
  parser/
    sql-parser.ts         # Splits DDL into blocks by comment headers
    postgres.ts           # PostgreSQL DDL parser
    mysql.ts              # MySQL DDL parser
    index.ts              # Provider dispatch
  rules/
    rules.ts              # Breaking change rule definitions
    engine.ts             # Rule engine + report builder
  reporter/reporter.ts    # Output formatting (text/json/github)
test/
  fixtures/               # Prisma schema pairs for each change type
  integration.test.ts     # End-to-end tests with real prisma binary
```

### Requirements

- Node.js >= 18
- `prisma` >= 5.0 (peer dependency)
