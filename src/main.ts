/** Starts the server. It goes on until it is told to stop. */

import { make } from './app.ts'
import { Postgres } from './postgres.ts'
import { fromEnvironment } from './settings.ts'

const settings = fromEnvironment(process.argv.includes('--demo'))
const store = settings.database === '' ? undefined : await Postgres.open(settings.database)
const relay = make(settings, store)
// It writes no list of the calls: an address of a sign-in has a code in it.
console.log(`The server listens on http://${settings.host}:${settings.port}`)
await relay.serve(settings.port, settings.host)
await store?.close()
// Something of your own, such as a timer, could keep it up.
process.exit()
