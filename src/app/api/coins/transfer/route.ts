import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { userFromToken, adjustCoins } from "@/lib/coins";
import { rateLimit, clientKeyFromRequest } from "@/lib/rateLimit";
import { sendEmail, wrapEmail } from "@/lib/email";
import { getSiteUrl } from "@/lib/env";

export const dynamic = "force-dynamic";

/**
 * Transfer T-Coins to another learner by their referral code.
 * Debits the sender and credits the recipient, both recorded in the ledger.
 */
export async function POST(req: Request) {
  try {
    const rl = rateLimit(clientKeyFromRequest(req, "coins-transfer"), 15, 60_000);
    if (!rl.allowed) return NextResponse.json({ error: "Too many requests." }, { status: 429 });

    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "").trim();
    const senderId = await userFromToken(token);
    if (!senderId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const code = String(body.code || "").trim().toUpperCase();
    const amount = Math.floor(Number(body.amount));
    if (!code) return NextResponse.json({ error: "Recipient code is required" }, { status: 400 });
    if (!Number.isFinite(amount) || amount <= 0) return NextResponse.json({ error: "Enter a valid amount" }, { status: 400 });

    const { data: recipient } = await supabaseAdmin
      .from("students")
      .select("id, full_name, email")
      .eq("referral_code", code)
      .maybeSingle();
    if (!recipient) return NextResponse.json({ error: "No learner found with that code" }, { status: 404 });
    if ((recipient as any).id === senderId) return NextResponse.json({ error: "You can't send coins to yourself" }, { status: 400 });

    const debit = await adjustCoins(senderId, -amount, "transfer_out", `Sent ${amount} T-Coins`, (recipient as any).id);
    if (!debit.ok) return NextResponse.json({ error: debit.error || "Not enough T-Coins" }, { status: 400 });

    const credit = await adjustCoins((recipient as any).id, amount, "transfer_in", `Received ${amount} T-Coins`, senderId);
    if (!credit.ok) {
      // Roll back the debit if the credit failed.
      await adjustCoins(senderId, amount, "refund", "Refund — transfer failed");
      return NextResponse.json({ error: "Transfer failed" }, { status: 500 });
    }

    await supabaseAdmin.from("notifications").insert({
      user_id: (recipient as any).id,
      title: "💰 You received T-Coins!",
      message: `Someone sent you ${amount} T-Coins. Spend them on a new course!`,
      type: "success",
      link: "/dashboard/wallet",
    });

    if ((recipient as any).email) {
      await sendEmail({
        to: (recipient as any).email,
        subject: `You received ${amount} T-Coins!`,
        html: wrapEmail(
          `T-Coins Received`,
          `<p>Hi ${(recipient as any).full_name || "Learner"},</p>
           <p>Great news! Someone just sent you <strong>${amount} T-Coins</strong>.</p>
           <p>Your wallet has been credited. You can spend them on new courses and bundles in the catalog.</p>
           <div style="margin:24px 0">
             <a href="${getSiteUrl()}/dashboard/wallet" style="background:#111;color:#fff;padding:12px 20px;text-decoration:none;border-radius:6px;font-weight:600">Open Wallet</a>
           </div>`
        ),
      });
    }

    return NextResponse.json({ success: true, amount, balance: debit.balance, recipient: (recipient as any).full_name || "Learner" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
