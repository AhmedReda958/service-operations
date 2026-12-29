import "server-only"

import { randomBytes } from "node:crypto"
import { DatabaseSync } from "node:sqlite"
import { betterAuth } from "better-auth"
import { getMigrations } from "better-auth/db/migration"
import { demoAccounts, demoPassword } from "../demo-accounts"

export const appOrigin = new URL(
  process.env.BETTER_AUTH_URL ?? "http://localhost:3000"
).origin

function createAuth() {
  return betterAuth({
    database: new DatabaseSync(":memory:"),
    baseURL: appOrigin,
    secret:
      process.env.BETTER_AUTH_SECRET ?? randomBytes(32).toString("base64url"),
    emailAndPassword: { enabled: true, autoSignIn: false },
    session: { expiresIn: 60 * 60, disableSessionRefresh: true },
    advanced: { cookiePrefix: "relay" },
    rateLimit: { enabled: true },
  })
}

async function setup() {
  const auth = createAuth()
  const migrations = await getMigrations(auth.options)
  await migrations.runMigrations()
  for (const account of demoAccounts) {
    await auth.api.signUpEmail({
      body: {
        email: account.email,
        name: account.name,
        password: demoPassword,
      },
    })
  }
  return auth
}

const processState = globalThis as typeof globalThis & {
  relayAuth?: ReturnType<typeof setup>
}
export function getAuth() {
  return (processState.relayAuth ??= setup().catch((error) => {
    delete processState.relayAuth
    throw error
  }))
}

export async function getOperator(headers: Headers) {
  const auth = await getAuth()
  const session = await auth.api.getSession({ headers })
  return (
    demoAccounts.find((account) => account.email === session?.user.email) ??
    null
  )
}
