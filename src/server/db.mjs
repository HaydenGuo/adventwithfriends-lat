import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

function toPlainRow(row) {
  if (!row) return null;
  return { ...row };
}

function bindParams(params) {
  return params.map((value) => (value === undefined ? null : value));
}

function isRowReturningStatement(sql) {
  const trimmed = sql.trim().replace(/^\/\*[\s\S]*?\*\/\s*/g, '').toUpperCase();
  if (trimmed.startsWith('SELECT') || trimmed.startsWith('PRAGMA') || trimmed.startsWith('WITH')) {
    return true;
  }
  return /\bRETURNING\b/i.test(sql);
}

class SqlitePreparedStatement {
  constructor(db, sql, params = []) {
    this.db = db;
    this.sql = sql;
    this.params = params;
  }

  bind(...params) {
    return new SqlitePreparedStatement(this.db, this.sql, bindParams(params));
  }

  async first(colName) {
    const stmt = this.db.prepare(this.sql);
    const row = stmt.get(...this.params);
    if (!row) return null;
    const plain = toPlainRow(row);
    if (colName !== undefined) {
      return Object.prototype.hasOwnProperty.call(plain, colName) ? plain[colName] : null;
    }
    return plain;
  }

  async all() {
    const stmt = this.db.prepare(this.sql);
    const rows = stmt.all(...this.params).map(toPlainRow);
    return { results: rows, success: true };
  }

  async run() {
    const stmt = this.db.prepare(this.sql);
    const info = stmt.run(...this.params);
    return {
      success: true,
      meta: {
        changes: Number(info?.changes ?? 0),
        last_row_id: Number(info?.lastInsertRowid ?? 0),
      },
    };
  }

  _executeInBatch() {
    const stmt = this.db.prepare(this.sql);
    if (isRowReturningStatement(this.sql)) {
      const rows = stmt.all(...this.params).map(toPlainRow);
      return { results: rows, success: true };
    }
    const info = stmt.run(...this.params);
    return {
      results: [],
      success: true,
      meta: {
        changes: Number(info?.changes ?? 0),
        last_row_id: Number(info?.lastInsertRowid ?? 0),
      },
    };
  }
}

/**
 * Create a Cloudflare D1-compatible async adapter backed by Node 24's node:sqlite.
 */
export function createSqliteAdapter(dbPathOrMemory = ':memory:', migrationSql = '') {
  if (
    dbPathOrMemory &&
    dbPathOrMemory !== ':memory:' &&
    !dbPathOrMemory.startsWith('file:')
  ) {
    fs.mkdirSync(path.dirname(dbPathOrMemory), { recursive: true });
  }

  const db = new DatabaseSync(dbPathOrMemory);
  db.exec('PRAGMA foreign_keys = ON;');
  if (migrationSql && migrationSql.trim()) {
    db.exec(migrationSql);
  }

  return {
    prepare(sql) {
      return new SqlitePreparedStatement(db, sql);
    },
    async batch(statements) {
      const results = [];
      db.exec('BEGIN IMMEDIATE;');
      try {
        for (const stmt of statements) {
          results.push(stmt._executeInBatch());
        }
        db.exec('COMMIT;');
        return results;
      } catch (err) {
        try {
          db.exec('ROLLBACK;');
        } catch {
          // Ignore rollback error if transaction is already closed.
        }
        throw err;
      }
    },
    async exec(sql) {
      db.exec(sql);
      return { success: true };
    },
    close() {
      db.close();
    },
  };
}

/**
 * Resolve Cloudflare D1 binding from Worker env or fall back to local SQLite adapter.
 */
export function getDb(env, fallbackSqliteDb) {
  if (env && env.DB) return env.DB;
  if (fallbackSqliteDb) return fallbackSqliteDb;
  throw new Error('Database binding (env.DB) is not configured');
}
