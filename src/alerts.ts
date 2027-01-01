/** An example of your own code: it tells of every fill. With ALWAYS_ON it does so when no app is open too. */

import type { Message, Person } from '@traderspost/relay'

type OrderMessage = Extract<Message, { type: 'order' }>
type Order = OrderMessage['data']['order']
type Context = OrderMessage['context']

/** Where an alert goes. Here it is only printed. A mail, a text message or a chat goes in its place. */
async function print(_who: Person, text: string): Promise<void> {
    console.log(text)
}

export class Alerts {
    readonly #notify: (who: Person, text: string) => Promise<void>
    /** How much of each order was filled when it was last heard of. */
    readonly #filled = new Map<string, string>()
    /** The accounts whose orders were heard of before. */
    readonly #known = new Set<string>()

    constructor(notify = print) {
        this.#notify = notify
    }

    async happened(who: Person, message: Message): Promise<void> {
        if (message.type === 'order') {
            const { order, fill } = message.data
            if (this.#isNews(who, message.context, order)) {
                await this.#notify(who, describe(order, fill?.quantity, fill?.price))
            }
        } else if (message.type === 'snapshot' && message.channel === 'orders') {
            // The first one says what was there before. A later one comes after an interruption, and tells what was missed.
            const account = accountOf(who, message.context)
            const missed = this.#known.has(account)
            if (message.part === message.parts) {
                this.#known.add(account)
            }
            for (const order of message.data.orders ?? []) {
                if (this.#isNews(who, message.context, order) && missed) {
                    await this.#notify(who, describe(order))
                }
            }
        }
    }

    /** Whether more of the order is filled than was known. */
    #isNews(who: Person, context: Context, order: Order): boolean {
        if (!order.id) {
            return false
        }
        const key = `${accountOf(who, context)} ${order.id}`
        const filled = order.filledQuantity ?? ''
        const before = this.#filled.get(key)
        this.#filled.set(key, filled)

        return filled !== before && /[1-9]/.test(filled)
    }
}

const accountOf = (who: Person, context: Context): string =>
    `${who.accountId} ${context.connectionAccountId} ${context.mode}`

/** With the quantity and price of one execution, or else of all of them so far. */
function describe(order: Order, quantity?: string | null, price?: string | null): string {
    const at = price ?? order.averageFillPrice

    return `Filled: ${order.side} ${quantity ?? order.filledQuantity} ${order.symbol}${at ? ` at ${at}` : ''}.`
}
