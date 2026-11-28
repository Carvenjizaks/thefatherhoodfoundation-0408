import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto"
import { cookies } from "next/headers"
import { NextResponse } from "next/server"

const ADMIN_TOKEN_COOKIE = "ff_admin_token"
const ADMIN_TOKEN_TTL_MS = 24 * 60 * 60 * 1000

export interface AdminUser {
  userId: string
  email: string
  role: "owner" | "staff"
  name: string
}

function getSigningKey(): string | null {
  return process.env.ADMIN_SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || null
}

function constantTimeEqual(leftValue: string, rightValue: string): boolean {
  const left = Buffer.from(leftValue)
  const right = Buffer.from(rightValue)
  return left.length === right.length && timingSafeEqual(left, right)
}

export function hashAdminPassword(password: string): string {
  const salt = randomBytes(16)
  const derived = scryptSync(password, salt, 64)
  return "scrypt$" + salt.toString("base64url") + "$" + derived.toString("base64url")
}

export function verifyAdminPassword(storedPassword: string, suppliedPassword: string): boolean {
  if (storedPassword.startsWith("scrypt$")) {
    const parts = storedPassword.split("$")
    if (parts.length !== 3) return false
    try {
      const salt = Buffer.from(parts[1], "base64url")
      const expected = Buffer.from(parts[2], "base64url")
      if (salt.length < 16 || expected.length !== 64) return false
      const actual = scryptSync(suppliedPassword, salt, expected.length)
      return timingSafeEqual(actual, expected)
    } catch {
      return false
    }
  }

  // Existing accounts may still have a legacy plaintext value. New and reset
  // passwords are stored as scrypt hashes.
  return constantTimeEqual(storedPassword, suppliedPassword)
}

export function createAdminToken(user: AdminUser): string {
  const key = getSigningKey()
  if (!key) throw new Error("Missing server-side admin session signing key")

  const payload = Buffer.from(JSON.stringify({
    ...user,
    expiresAt: Date.now() + ADMIN_TOKEN_TTL_MS,
  })).toString("base64url")
  const signature = createHmac("sha256", key).update(payload).digest("base64url")
  return payload + "." + signature
}

export function decodeToken(token: string): AdminUser | null {
  try {
    const key = getSigningKey()
    if (!key) return null

    const parts = token.split(".")
    if (parts.length !== 2) return null
    const [payload, signature] = parts
    const expected = createHmac("sha256", key).update(payload).digest()
    const actual = Buffer.from(signature, "base64url")
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null

    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf-8"))
    if (
      typeof decoded.userId !== "string" ||
      typeof decoded.email !== "string" ||
      typeof decoded.name !== "string" ||
      (decoded.role !== "owner" && decoded.role !== "staff") ||
      typeof decoded.expiresAt !== "number" ||
      decoded.expiresAt <= Date.now()
    ) return null

    return {
      userId: decoded.userId,
      email: decoded.email,
      name: decoded.name,
      role: decoded.role,
    }
  } catch {
    return null
  }
}

export async function verifyAdminRequest(): Promise<boolean> {
  return (await getAdminUser()) !== null
}

export async function getAdminUser(): Promise<AdminUser | null> {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get(ADMIN_TOKEN_COOKIE)?.value
    if (token) {
      const user = decodeToken(token)
      if (user) return user
    }

    return null
  } catch {
    return null
  }
}

export async function isOwner(): Promise<boolean> {
  return (await getAdminUser())?.role === "owner"
}

export function unauthorizedResponse() {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
}
