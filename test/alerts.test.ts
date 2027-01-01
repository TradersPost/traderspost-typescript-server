import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Message, Person } from '@traderspost/relay'
import { createClient } from '@traderspost/sdk'
import { Alerts } from '../src/alerts.ts'

test('a fill is told once, also when it was missed', async () => {
    const told: string[] = []
    const alerts = new Alerts(async (_, text) => {
        told.push(text)
    })
    const who: Person = {
        accountId: 'one',
        name: 'Test',
        client: createClient({ token: 'none' }),
        subscribe: () => undefined,
    }
    const context = { connectionAccountId: 'a', mode: 'paper' }
    const order = (id: string, filledQuantity: string): object => ({
        id,
        symbol: 'AAPL',
        side: 'buy',
        filledQuantity,
        averageFillPrice: '200',
    })
    // Only what the alerts look at.
    const hear = (message: object): Promise<void> => alerts.happened(who, message as Message)
    const snapshot = (...orders: object[]): Promise<void> =>
        hear({ type: 'snapshot', channel: 'orders', context, part: 1, parts: 1, data: { orders } })
    const changed = (order: object, fill?: object): Promise<void> =>
        hear({ type: 'order', channel: 'orders', context, data: { order, fill } })

    await snapshot(order('before', '5'), order('works', '0'))
    await changed(order('works', '0'))
    await changed(order('works', '3'), { quantity: '3', price: '199' })
    await changed(order('works', '3')) // the same once more
    await snapshot(order('before', '5'), order('works', '10'))
    await snapshot(order('before', '5'), order('works', '10'))

    assert.deepEqual(told, ['Filled: buy 3 AAPL at 199.', 'Filled: buy 10 AAPL at 200.'])
})
