/**
 * Your own code. Your server starts here.
 *
 * It must not hold up the others: while it computes for long, or reads a file with `readFileSync()`, nobody else is served. Use
 * `await`, as `postgres.ts` does, and await each promise: one that fails with nobody listening ends the server.
 */

import { type Allow, type Change, type Message, type Person, Relay, type Store } from '@traderspost/relay'
import { Scope } from '@traderspost/sdk'
import { Alerts } from './alerts.ts'
import type { Settings } from './settings.ts'

/**
 * What the client may call: it can read everything, and open the live data. Anything else is refused, orders too. Add what your
 * app needs, one line each, such as `{ method: 'POST', path: /\/v1\/connection-accounts\/[^/]+\/orders/ }`.
 */
export const ALLOWED: Allow[] = [
    { method: 'GET', path: /\/v1(\/[A-Za-z0-9%][A-Za-z0-9._~:=!%-]*)+/ },
    { method: 'POST', path: /\/v1\/streaming\/sessions/ },
]

/** What the client may ask for. Trading with real money is not in it. */
const SCOPES = [Scope.ReadAccount, Scope.ReadTrading, Scope.WriteTradingPaper, Scope.StreamMarket, Scope.StreamTrading]

const alerts = new Alerts()

/**
 * Called when your code begins for a person: when their app opens live data, or with ALWAYS_ON as soon as they signed in and after
 * each restart. What it subscribes to goes on until they close the app, or with ALWAYS_ON for as long as they are signed in.
 */
function start(who: Person): void {
    who.subscribe({ channels: ['orders', 'positions'] })
    // Prices for a strategy of your own come the same way, from the data of TradersPost or of a broker account:
    //
    //     who.subscribe({ channels: ['bars'], symbols: ['AAPL'], timeframe: '1m', sources: ['traderspost'] })
}

/**
 * Gets all of it, in order: orders, positions and prices. `who.client` is the SDK for the person. When `signal` is aborted, your
 * code has to stop: finish what it does, and begin nothing new.
 */
async function happened(who: Person, message: Message, _signal: AbortSignal): Promise<void> {
    await alerts.happened(who, message)
}

/**
 * Called before the client changes something, such as an order. Refuse it with `throw new Refused(...)`, or change its body.
 */
async function before(_change: Change): Promise<void> {}

/** A call of your own. */
function hello(_request: Request, who: Person): Response {
    return Response.json({ hello: who.name })
}

export function make(settings: Settings, store?: Store): Relay {
    const relay = new Relay({
        name: 'traderspost-typescript-server',
        api: settings.api,
        address: settings.address,
        clientAddresses: settings.clientAddresses,
        allowed: ALLOWED,
        scopes: SCOPES,
        store,
        secret: settings.secret,
        alwaysOn: settings.alwaysOn,
        start,
        happened,
        before,
    })
    relay.handle('GET /hello', hello)

    return relay
}
