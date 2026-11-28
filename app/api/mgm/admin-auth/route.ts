import { NextRequest, NextResponse } from "next/server"
import { cookies } from "next/headers"
import { createMgmAdminSessionToken, verifyMgmAdminPassword } from "@/lib/mgm/admin-auth"

export async function POST(_request: NextRequest) {
  try {
    const body = await _request.json()
    if (!verifyMgmAdminPassword(body?.password)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const cookieStore = await cookies()
    cookieStore.set("mgm_admin_auth", createMgmAdminSessionToken(), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 8,
      path: "/",
    })

    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
