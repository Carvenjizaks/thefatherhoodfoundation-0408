import { createHmac, timingSafeEqual } from "node:crypto"
import { cookies } from "next/headers"

const MGM_ADMIN_COOKIE = "mgm_admin_auth"
const MGM_ADMIN_TTL_SECONDS = 8 * 60 * 60

function signingKey(): string | null {
  return process.env.ADMIN_SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || null
}

export function verifyMgmAdminPassword(password: unknown): boolean {
  const expected = process.env.ADMIN_DASHBOARD_PASSWORD
  if (typeof password !== "string" || !expected) return false
  const suppliedBuffer = Buffer.from(password)
  const expectedBuffer = Buffer.from(expected)
  return suppliedBuffer.length === expectedBuffer.length && timingSafeEqual(suppliedBuffer, expectedBuffer)
}

export function createMgmAdminSessionToken(): string {
  const key = signingKey()
  if (!key) throw new Error("Missing server-side session signing key")
  const expires = Math.floor(Date.now() / 1000) + MGM_ADMIN_TTL_SECONDS
  const payload = expires.toString()
  const signature = createHmac("sha256", key).update(payload).digest("base64url")
  return payload + "." + signature
}

export function verifyMgmAdminSessionToken(token: string): boolean {
  try {
    const key = signingKey()
    if (!key) return false
    const [payload, signature, extra] = token.split(".")
    if (!payload || !signature || extra !== undefined) return false

    const expires = Number(payload)
    if (!Number.isSafeInteger(expires) || expires <= Math.floor(Date.now() / 1000)) return false

    const expected = createHmac("sha256", key).update(payload).digest()
    const actual = Buffer.from(signature, "base64url")
    return actual.length === expected.length && timingSafeEqual(actual, expected)
  } catch {
    return false
  }
}

export async function isMgmAdminRequest(): Promise<boolean> {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get(MGM_ADMIN_COOKIE)?.value
    return token ? verifyMgmAdminSessionToken(token) : false
  } catch {
    return false
  }
}
