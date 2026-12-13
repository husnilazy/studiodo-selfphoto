import "server-only";
import { SCHEMA, SCHEMA_VERSION } from "@/db/schema";

// Satu antarmuka untuk dua mesin:
//  - DATABASE_URL terisi  -> PostgreSQL sungguhan (Neon) lewat `pg`
//  - kosong               -> PGlite (Postgres tertanam) di folder .data, untuk development lokal
export type Q = <T = any>(sql: string, params?: any[]) => Promise<T[]>;

type Engine = {
  q: Q;
  tx: <T>(fn: (q: Q) => Promise<T>) => Promise<T>;
  /** Jalankan skema + catat versinya, dijaga agar hanya satu server yang melakukannya pada satu waktu. */
  migrate: () => Promise<void>;
};

const SET_VERSION = "insert into settings (key, value) values ('schema_v', $1::jsonb) on conflict (key) do update set value = excluded.value";
const GET_VERSION = "select value from settings where key = 'schema_v'";

const g = globalThis as unknown as { __db?: Promise<Engine> };

async function createPg(url: string): Promise<Engine> {
  const pg = (await import("pg")).default;
  pg.types.setTypeParser(20, (v: string) => Number(v)); // int8
  pg.types.setTypeParser(1700, (v: string) => Number(v)); // numeric
  pg.types.setTypeParser(1082, (v: string) => v); // date -> 'YYYY-MM-DD'
  const local = /localhost|127\.0\.0\.1/.test(url);
  const pool = new pg.Pool({
    connectionString: url,
    max: 3,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 30_000,
    keepAlive: true,
    ssl: local ? undefined : { rejectUnauthorized: false },
  });
  const q: Q = async (sql, params) => (await pool.query(sql, params)).rows;
  return {
    q,
    migrate: async () => {
      const c = await pool.connect();
      try {
        await c.query("begin");
        // Server lain yang sedang memperbarui ditunggu dulu (kunci lepas saat commit/rollback), lalu versinya dicek ulang.
        // Tanpa ini dua server yang baru menyala menjalankan skema bersamaan dan salah satunya gagal karena deadlock.
        await c.query("select pg_advisory_xact_lock(7000, 0)");
        const exists = (await c.query("select to_regclass('settings') is not null as ok")).rows[0].ok;
        const done = exists && (await c.query(GET_VERSION)).rows[0]?.value === SCHEMA_VERSION;
        if (!done) {
          await c.query(SCHEMA);
          await c.query(SET_VERSION, [JSON.stringify(SCHEMA_VERSION)]);
        }
        await c.query("commit");
      } catch (e) {
        await c.query("rollback").catch(() => {});
        throw e;
      } finally {
        c.release();
      }
    },
    tx: async (fn) => {
      const c = await pool.connect();
      try {
        await c.query("begin");
        const r = await fn(async (sql, params) => (await c.query(sql, params)).rows);
        await c.query("commit");
        return r;
      } catch (e) {
        await c.query("rollback").catch(() => {});
        throw e;
      } finally {
        c.release();
      }
    },
  };
}

async function createLite(): Promise<Engine> {
  const { PGlite, types } = await import("@electric-sql/pglite");
  await (await import("node:fs/promises")).mkdir("./.data", { recursive: true });
  const db = new PGlite("./.data/pglite", {
    parsers: {
      [types.INT8]: (v: string) => Number(v),
      [types.NUMERIC]: (v: string) => Number(v),
      [types.DATE]: (v: string) => v,
    },
  });
  await db.waitReady;
  const q: Q = async (sql, params) => (await db.query(sql, params)).rows as any[];
  return {
    q,
    // PGlite hanya satu proses, jadi tidak perlu dikunci.
    migrate: async () => {
      await db.exec(SCHEMA);
      await q(SET_VERSION, [JSON.stringify(SCHEMA_VERSION)]);
    },
    tx: (fn) => db.transaction((t) => fn(async (sql, params) => (await t.query(sql, params)).rows as any[])),
  };
}

async function boot(): Promise<Engine> {
  const url = process.env.DATABASE_URL?.trim();
  const e = url ? await createPg(url) : await createLite();
  // Skema idempotent, tapi hanya dijalankan bila versinya berubah (1 query saat cold start, bukan puluhan).
  let current = false;
  try {
    const r = await e.q<{ value: string }>(GET_VERSION);
    current = r[0]?.value === SCHEMA_VERSION;
  } catch { /* tabel belum ada: database baru */ }
  if (!current) await e.migrate();
  return e;
}

function engine(): Promise<Engine> {
  if (!g.__db) g.__db = boot().catch((err) => { g.__db = undefined; throw err; });
  return g.__db;
}

export const q: Q = async (sql, params) => (await engine()).q(sql, params);
export async function tx<T>(fn: (q: Q) => Promise<T>): Promise<T> {
  return (await engine()).tx(fn);
}
export async function one<T = any>(sql: string, params?: any[]): Promise<T | null> {
  const r = await q<T>(sql, params);
  return r[0] ?? null;
}
