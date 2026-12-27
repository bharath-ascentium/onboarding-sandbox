/**
 * Local replacement for the parts of CosmosHelper this app uses.
 * Documents are kept as JSON in a SQLite file under .local_data.
 */
import fs from "fs";
import path from "path";

type LocalDocument = Record<string, unknown> & { id: string };

// The project's Node 20 types don't include node:sqlite, so the few methods
// used here are described by hand
type Row = Record<string, unknown>;

interface SqliteDatabase {
  exec(sql: string): void;
  prepare(sql: string): {
    all(...values: string[]): Row[];
    get(...values: string[]): Row | undefined;
    run(...values: string[]): { changes: number | bigint };
  };
}

interface SqliteModule {
  DatabaseSync: new (file: string) => SqliteDatabase;
}

interface QuerySpec {
  query: string;
  parameters?: { name: string; value: unknown }[];
}

const DATA_DIR = path.join(process.cwd(), ".local_data");
const DB_FILE = path.join(DATA_DIR, "onboarding.sqlite");

// Kept on globalThis so hot reloads reuse the same connection
const globalStore = globalThis as typeof globalThis & {
  __localCosmosDb?: SqliteDatabase;
};

function getDatabase(): SqliteDatabase {
  if (globalStore.__localCosmosDb) return globalStore.__localCosmosDb;

  // Loaded at runtime because the production image uses Node 20, which has no
  // built-in SQLite. A normal import would break the live app.
  const sqlite = process.getBuiltinModule?.("node:sqlite") as
    | SqliteModule
    | undefined;
  if (!sqlite) {
    throw new Error("Local mode needs Node 22.13 or newer (built-in SQLite)");
  }

  fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  const db = new sqlite.DatabaseSync(DB_FILE);
  db.exec(`
    CREATE TABLE IF NOT EXISTS documents (
      container TEXT NOT NULL,
      id TEXT NOT NULL,
      body TEXT NOT NULL,
      PRIMARY KEY (container, id)
    )
  `);

  globalStore.__localCosmosDb = db;
  return db;
}

/**
 * Supports only the query shape used in this app:
 * SELECT * | c.field FROM c WHERE c.field = @param [AND ...]
 */
function parseQuery({ query, parameters = [] }: QuerySpec) {
  const match = query
    .trim()
    .match(/^SELECT\s+(\*|c\.\w+)\s+FROM\s+c\s+WHERE\s+(.+)$/i);
  if (!match) throw new Error(`Unsupported local query: ${query}`);

  const conditions = match[2].split(/\s+AND\s+/i).map((condition) => {
    const parts = condition.trim().match(/^c\.(\w+)\s*=\s*(@\w+)$/);
    const parameter = parts && parameters.find((p) => p.name === parts[2]);
    if (!parts || !parameter) {
      throw new Error(`Unsupported local query condition: ${condition}`);
    }
    return { field: parts[1], value: parameter.value };
  });

  return {
    field: match[1] === "*" ? null : match[1].slice(2),
    conditions,
  };
}

export class LocalCosmosStore {
  constructor(private readonly container: string) {}

  async queryItems<T>(querySpec: QuerySpec): Promise<T[]> {
    const { field, conditions } = parseQuery(querySpec);
    const rows = getDatabase()
      .prepare("SELECT body FROM documents WHERE container = ?")
      .all(this.container);

    return rows
      .map((row) => JSON.parse(String(row.body)) as LocalDocument)
      .filter((doc) => conditions.every((c) => doc[c.field] === c.value))
      .map((doc) => (field ? { [field]: doc[field] } : doc) as T);
  }

  async readItem(id: string) {
    const row = getDatabase()
      .prepare("SELECT body FROM documents WHERE container = ? AND id = ?")
      .get(this.container, id);
    return { resource: row ? JSON.parse(String(row.body)) : undefined };
  }

  async createItem(item: LocalDocument) {
    const body = JSON.stringify(item);
    getDatabase()
      .prepare("INSERT INTO documents (container, id, body) VALUES (?, ?, ?)")
      .run(this.container, item.id, body);
    return { resource: JSON.parse(body) };
  }

  async updateItem(id: string, item: LocalDocument) {
    const body = JSON.stringify(item);
    const { changes } = getDatabase()
      .prepare("UPDATE documents SET body = ? WHERE container = ? AND id = ?")
      .run(body, this.container, id);
    if (Number(changes) === 0) {
      throw new Error(`No local ${this.container} document with id ${id}`);
    }
    return { resource: JSON.parse(body) };
  }

  async upsertItem(item: LocalDocument) {
    const body = JSON.stringify(item);
    getDatabase()
      .prepare(
        "INSERT INTO documents (container, id, body) VALUES (?, ?, ?) ON CONFLICT (container, id) DO UPDATE SET body = excluded.body"
      )
      .run(this.container, item.id, body);
    return { resource: JSON.parse(body) };
  }
}
