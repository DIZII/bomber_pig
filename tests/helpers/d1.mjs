import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

/** A fresh in-memory database with the small part of the D1 interface the server uses. */
export async function createTestDatabase() {
  const sqlite = new DatabaseSync(":memory:");
  const migrations = new URL("../../server/migrations/", import.meta.url);
  for (const file of readdirSync(migrations).sort()) sqlite.exec(readFileSync(new URL(file, migrations), "utf8"));
  const prepare = (sql, values = []) => {
    const rows = () => sqlite.prepare(sql).all(...values);
    return {
      bind: (...next) => prepare(sql, next),
      all: async () => ({ results: rows() }),
      first: async () => rows()[0] ?? null,
      run: async () => ({ results: rows() }),
    };
  };
  return { prepare, batch: async (statements) => Promise.all(statements.map((statement) => statement.run())) };
}
