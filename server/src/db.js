import { createClient } from '@libsql/client';
import { DB_URL, DB_AUTH_TOKEN } from './config.js';

// Tous les montants sont des MILLIMES (entiers) : 12,500 DT = 12500.
const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
    amount INTEGER NOT NULL CHECK (amount > 0),
    category TEXT NOT NULL,
    date TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT ''
  );
  CREATE INDEX IF NOT EXISTS idx_tx_user_date ON transactions (user_id, date);
  CREATE TABLE IF NOT EXISTS budgets (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category TEXT NOT NULL,
    limit_amount INTEGER NOT NULL CHECK (limit_amount >= 0),
    PRIMARY KEY (user_id, category)
  );
  CREATE TABLE IF NOT EXISTS goals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    target_amount INTEGER NOT NULL CHECK (target_amount > 0),
    saved_amount INTEGER NOT NULL DEFAULT 0 CHECK (saved_amount >= 0)
  );
  CREATE TABLE IF NOT EXISTS groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS group_members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    is_me INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS shared_expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    description TEXT NOT NULL,
    amount INTEGER NOT NULL CHECK (amount > 0),
    paid_by INTEGER NOT NULL REFERENCES group_members(id),
    date TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS expense_shares (
    expense_id INTEGER NOT NULL REFERENCES shared_expenses(id) ON DELETE CASCADE,
    member_id INTEGER NOT NULL REFERENCES group_members(id),
    share INTEGER NOT NULL CHECK (share >= 0),
    PRIMARY KEY (expense_id, member_id)
  );
  CREATE TABLE IF NOT EXISTS settlements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    from_member INTEGER NOT NULL REFERENCES group_members(id),
    to_member INTEGER NOT NULL REFERENCES group_members(id),
    amount INTEGER NOT NULL CHECK (amount > 0),
    date TEXT NOT NULL
  );
`;

const normalize = (url) =>
  /^(libsql|https?|wss?|file):/.test(url) || url === ':memory:' ? url : `file:${url}`;

// Petit adaptateur : mêmes noms qu'avant (get / all / run) mais ASYNCHRONES.
//   await db.get(sql, [args])  -> une ligne (ou undefined)
//   await db.all(sql, [args])  -> tableau de lignes
//   await db.run(sql, [args])  -> { changes, lastInsertRowid }
function api(exec) {
  const all = async (sql, args = []) => {
    const rs = await exec.execute({ sql, args });
    return rs.rows.map((r) => Object.fromEntries(rs.columns.map((c, i) => [c, r[i]])));
  };
  return {
    all,
    get: async (sql, args = []) => (await all(sql, args))[0],
    run: async (sql, args = []) => {
      const rs = await exec.execute({ sql, args });
      return { changes: rs.rowsAffected, lastInsertRowid: Number(rs.lastInsertRowid ?? 0) };
    },
  };
}

export async function openDb(target = DB_URL, authToken = DB_AUTH_TOKEN) {
  const client = createClient({ url: normalize(target), authToken });
  await client.execute('PRAGMA foreign_keys = ON');
  await client.executeMultiple(SCHEMA);

  return {
    ...api(client),
    // await db.transaction(async (tx) => { await tx.run(...); ... })  -> commit auto, rollback si erreur
    async transaction(fn) {
      const tx = await client.transaction('write');
      try {
        const result = await fn(api(tx));
        await tx.commit();
        return result;
      } catch (e) {
        await tx.rollback();
        throw e;
      } finally {
        tx.close();
      }
    },
    close: () => client.close(),
  };
}
