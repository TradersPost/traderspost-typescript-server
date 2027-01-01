/**
 * Keeps the sign-ins in PostgreSQL. To keep them somewhere else, write the five functions of `Store` for it and give that in
 * `main.ts`.
 *
 * Values and claims are in one table. What it gets is encrypted already. The times are those of the database, which all processes
 * share.
 */

import type { Store } from '@traderspost/relay'
import { Pool } from 'pg'

const CONNECTIONS = 10
/** For one query, and for a connection, in milliseconds. */
const LONGEST = 10_000

export class Postgres implements Store {
    readonly #database: Pool

    private constructor(database: Pool) {
        this.#database = database
    }

    /** Connects, and makes the table. The address is such as `postgres://user:password@host:5432/name`. */
    static async open(address: string): Promise<Postgres> {
        const database = new Pool({
            connectionString: address,
            max: CONNECTIONS,
            connectionTimeoutMillis: LONGEST,
            query_timeout: LONGEST,
        })
        // A connection that nobody uses was lost. The next query makes another one.
        database.on('error', error => console.warn(`A connection to the database was lost: ${error.message}`))
        // In one transaction. The lock is for processes that start at the same time.
        await database.query(`
            SELECT pg_advisory_xact_lock(hashtext('traderspost_server'));
            CREATE TABLE IF NOT EXISTS traderspost_server
                (key text PRIMARY KEY, value bytea, holder text, ends timestamptz NOT NULL);
            CREATE INDEX IF NOT EXISTS traderspost_server_ends ON traderspost_server (ends)`)

        return new Postgres(database)
    }

    async close(): Promise<void> {
        await this.#database.end()
    }

    async get(key: string): Promise<Uint8Array | null> {
        const { rows } = await this.#database.query<{ value: Buffer }>(
            'SELECT value FROM traderspost_server WHERE key = $1 AND ends > now()',
            [key],
        )

        return rows[0]?.value ?? null
    }

    async put(key: string, value: Uint8Array, ends: Date): Promise<void> {
        await this.#database.query("DELETE FROM traderspost_server WHERE ends < now() - interval '1 minute'")
        await this.#database.query(
            `INSERT INTO traderspost_server (key, value, ends) VALUES ($1, $2, $3)
            ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, ends = EXCLUDED.ends`,
            [key, value, ends],
        )
    }

    async delete(key: string): Promise<boolean> {
        return await this.#saysYes('DELETE FROM traderspost_server WHERE key = $1 RETURNING ends > now() AS yes', [key])
    }

    async keys(prefix: string): Promise<string[]> {
        const { rows } = await this.#database.query<{ key: string }>(
            'SELECT key FROM traderspost_server WHERE starts_with(key, $1) AND ends > now()',
            [prefix],
        )

        return rows.map(({ key }) => key)
    }

    /** It is one statement, so that two processes cannot both get the key. */
    async claim(key: string, holder: string, seconds: number): Promise<boolean> {
        return await this.#saysYes(
            `INSERT INTO traderspost_server AS held (key, holder, ends)
            VALUES ('claim ' || $1::text, $2, now() + make_interval(secs => $3))
            ON CONFLICT (key) DO UPDATE SET holder = EXCLUDED.holder, ends = EXCLUDED.ends
            WHERE held.holder = EXCLUDED.holder OR held.ends <= now()
            RETURNING true AS yes`,
            [key, holder, seconds],
        )
    }

    async #saysYes(query: string, values: unknown[]): Promise<boolean> {
        const { rows } = await this.#database.query<{ yes: boolean }>(query, values)

        return rows[0]?.yes === true
    }
}
