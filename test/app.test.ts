import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isAllowed } from '@traderspost/relay'
import { ALLOWED, make } from '../src/app.ts'
import { fromEnvironment } from '../src/settings.ts'

/** What the client may call, and what is next to it. */
test('the client may read and not trade', () => {
    for (const [method, path, may] of [
        ['GET', '/v1/connection-accounts/a/positions/BTC%2FUSD', true],
        ['GET', '/v1/connection-accounts/a/positions/BRK.B', true],
        ['POST', '/v1/streaming/sessions', true],
        ['POST', '/v1/connection-accounts/a/orders', false],
        ['DELETE', '/v1/strategies/a', false],
        ['GET', '/v1/../oauth/token', false],
    ] as const) {
        assert.equal(isAllowed(ALLOWED, method, path), may, `${method} ${path}`)
    }
})

test('the environment says how it runs', () => {
    const usual = fromEnvironment(false, { DATABASE_URL: '' })
    assert.deepEqual([usual.port, usual.api, usual.alwaysOn], [8000, 'https://api.traderspost.io', false])
    assert.equal(fromEnvironment(true, {}).api, 'http://127.0.0.1:8898')
    const other = fromEnvironment(false, { PORT: '81', CLIENT_ADDRESSES: ' https://a.test/ b://c ', ALWAYS_ON: 'true' })
    assert.deepEqual(
        [other.address, other.clientAddresses, other.alwaysOn],
        ['http://127.0.0.1:81', ['https://a.test/', 'b://c'], true],
    )
    make(other)
})
