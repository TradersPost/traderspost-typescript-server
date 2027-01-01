/** What the environment says. */

/**
 * Where a sign-in may go back to: the client of this app, in a browser on this computer and on a phone. The last is the `scheme` in
 * its app.json.
 */
const CLIENT_ADDRESSES = [
    'http://localhost/',
    'http://127.0.0.1/',
    'com.example.tradersposttypescriptserver://signed-in',
]

export interface Settings {
    host: string
    port: number
    api: string
    address: string
    clientAddresses: string[]
    /** Without a database sign-ins are in memory, and gone when the server stops. */
    database: string
    secret: string
    alwaysOn: boolean
}

/** With `demo` it talks to the pretend TradersPost server that `npm run demo` of the client starts. */
export function fromEnvironment(demo: boolean, environment: NodeJS.ProcessEnv = process.env): Settings {
    const { HOST, PORT, TRADERSPOST_BASE_URL, ADDRESS, CLIENT_ADDRESSES: clients, DATABASE_URL, SECRET } = environment
    const port = PORT || '8000'

    return {
        host: HOST || '127.0.0.1',
        port: Number(port),
        api: TRADERSPOST_BASE_URL || (demo ? 'http://127.0.0.1:8898' : 'https://api.traderspost.io'),
        address: ADDRESS || `http://127.0.0.1:${port}`,
        clientAddresses: clients?.trim() ? clients.trim().split(/\s+/) : CLIENT_ADDRESSES,
        database: DATABASE_URL || '',
        secret: SECRET || '',
        alwaysOn: environment.ALWAYS_ON === 'true',
    }
}
