import { cookies } from "next/headers"
import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/server"
import { createAdminToken, verifyAdminPassword, type AdminUser } from "@/lib/admin-auth"

function setAdminSession(token: string) {
  return cookies().then((cookieStore) => {
    cookieStore.set("ff_admin_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24,
      path: "/",
    })
  })
}

function toAdminUser(user: {
  id: string
  email: string
  first_name: string
  last_name: string
  role: string
}): AdminUser {
  return {
    userId: user.id,
    email: user.email,
    role: user.role === "owner" ? "owner" : "staff",
    name: (user.first_name + " " + user.last_name).trim(),
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const username = typeof body?.username === "string" ? body.username.trim() : ""
    const password = typeof body?.password === "string" ? body.password : ""
    if (!username || !password) {
      return NextResponse.json({ error: "Username and password are required" }, { status: 400 })
    }

    const supabase = createAdminClient()
    const { data: adminUser, error } = await supabase
      .from("admin_users")
      .select("id, email, first_name, last_name, role, is_active, password_hash")
      .eq("email", username)
      .eq("is_active", true)
      .maybeSingle()

    if (error) {
      console.error("Admin login lookup failed:", error.message)
    }

    if (adminUser && verifyAdminPassword(adminUser.password_hash, password)) {
      const user = toAdminUser(adminUser)
      await setAdminSession(createAdminToken(user))
      return NextResponse.json({
        success: true,
        user: {
          id: adminUser.id,
          email: adminUser.email,
          firstName: adminUser.first_name,
          lastName: adminUser.last_name,
          role: user.role,
        },
      })
    }

    // Keep an explicitly configured owner fallback for recovery, but never
    // supply default credentials from source code.
    const ownerUsername = process.env.ADMIN_USERNAME
    const ownerPassword = process.env.ADMIN_PASSWORD
    if (ownerUsername && ownerPassword && username === ownerUsername && verifyAdminPassword(ownerPassword, password)) {
      const user: AdminUser = {
        userId: "owner",
        email: ownerUsername,
        role: "owner",
        name: "Carven Izaks",
      }
      await setAdminSession(createAdminToken(user))
      return NextResponse.json({
        success: true,
        user: { id: "owner", email: ownerUsername, firstName: "Carven", lastName: "Izaks", role: "owner" },
      })
    }

    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 })
  } catch (error) {
    console.error("Admin login failed:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
