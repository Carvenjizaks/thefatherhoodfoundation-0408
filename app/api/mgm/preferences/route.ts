import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/server"

export async function POST(request: NextRequest) {
  try {
    const { token, role, husbandEmails, wifeEmails, coupleEmails } = await request.json()
    const tokenColumns: Record<string, string> = {
      husband: "husband_preference_token",
      wife: "wife_preference_token",
      couple: "couple_preference_token",
    }
    if (
      typeof token !== "string" || token.length < 16 || token.length > 256 ||
      typeof role !== "string" || !tokenColumns[role]
    ) return NextResponse.json({ error: "Invalid request" }, { status: 400 })

    const supabase = createAdminClient()
    const { data: sub } = await supabase
      .from("mgm_subscriptions")
      .select("id")
      .eq(tokenColumns[role], token)
      .eq("is_active", true)
      .maybeSingle()

    if (!sub) return NextResponse.json({ error: "Subscription not found" }, { status: 404 })

    const updates: Record<string, boolean> = {}
    if (role === "husband") {
      updates.receive_husband_emails = !!husbandEmails
      updates.receive_couple_emails = !!coupleEmails
    } else if (role === "wife") {
      updates.receive_wife_emails = !!wifeEmails
    } else if (role === "couple") {
      updates.receive_couple_emails = !!coupleEmails
      updates.receive_husband_emails = !!husbandEmails
      updates.receive_wife_emails = !!wifeEmails
    }

    if (Object.keys(updates).length === 0) return NextResponse.json({ error: "Invalid preferences" }, { status: 400 })
    const { error } = await supabase.from("mgm_subscriptions").update(updates).eq("id", sub.id)
    if (error) return NextResponse.json({ error: "Failed to update" }, { status: 500 })

    return NextResponse.json({ success: true })
  } catch (err) {
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
