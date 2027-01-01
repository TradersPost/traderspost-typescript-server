/** The store in memory and, with TEST_DATABASE_URL, the one in PostgreSQL. Add yours: all must do the same. */

import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { test } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'
import { MemoryStore, type Store } from '@traderspost/relay'
import { Postgres } from '../src/postgres.ts'

const address = process.env.TEST_DATABASE_URL ?? ''

test('the one in memory', async () => {
    await keepsWhatItShould(new MemoryStore())
    await claims(new MemoryStore())
})

test('the one in PostgreSQL', { skip: address === '' && 'TEST_DATABASE_URL is not set' }, async () => {
    // Processes that start at the same time.
    const stores = await Promise.all(Array.from({ length: 5 }, () => Postgres.open(address)))
    for (const store of stores.slice(0, 1)) {
        await keepsWhatItShould(store)
        await claims(store)
    }
    await Promise.all(stores.map(store => store.close()))
})

/** How many of 20 calls at the same time hear yes. */
async function yes(call: (i: number) => Promise<boolean>): Promise<number> {
    const answers = await Promise.all(Array.from({ length: 20 }, (_, i) => call(i)))

    return answers.filter(Boolean).length
}

async function keepsWhatItShould(store: Store): Promise<void> {
    const key = `test/${randomBytes(8).toString('hex')}/`
    const later = new Date(Date.now() + 3600_000)
    assert.equal(await store.get(`${key}a`), null)
    const value = Buffer.concat([randomBytes(2000), Buffer.from("\0'\\")])
    await store.put(`${key}a`, Buffer.from('one'), later)
    await store.put(`${key}a`, value, later)
    await store.put(`${key}old`, Buffer.from('gone'), new Date(Date.now() - 1000))
    assert.ok(value.equals((await store.get(`${key}a`)) ?? Buffer.alloc(0)))
    assert.equal(await store.get(`${key}old`), null)
    assert.deepEqual(await store.keys(key), [`${key}a`])
    assert.equal(await store.delete(`${key}old`), false)
    // Of many at the same time one takes it, and one gets the claim.
    assert.equal(await yes(() => store.delete(`${key}a`)), 1)
    assert.equal(await yes(i => store.claim(`${key}a`, `holder ${i}`, 3600)), 1)
    assert.equal(await store.get(`${key}a`), null) // a claim is not a value
}

/** A claim can be longer, given back and run out. */
async function claims(store: Store): Promise<void> {
    const key = `test/${randomBytes(8).toString('hex')}`
    for (const [holder, seconds, gets] of [
        ['one', 3600, true],
        ['two', 3600, false],
        ['two', 0, false],
        ['one', 3600, true],
        ['one', 0, true],
        ['two', 0.3, true],
        ['one', 3600, false],
    ] as const) {
        assert.equal(await store.claim(key, holder, seconds), gets, `${holder} ${seconds}`)
    }
    await sleep(400)
    assert.equal(await store.claim(key, 'one', 3600), true)
}
