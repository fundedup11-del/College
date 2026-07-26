import "server-only";

/**
 * T-Coin server helpers (service-role only).
 *
 * All balance changes go through here so they are tamper-proof and always
 * recorded in the coin_transactions ledger. A DB trigger blocks any client-side
 * edit of students.t_coins, so these run with the service-role client.
 */
import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getSupabaseUrl, getSupabaseAnonKey } from "@/lib/env";

/** Resolve the authenticated user id from a bearer token. */
export async function userFromToken(token: string): Promise<string | null> {
  if (!token) return null;
  const client = createClient(getSupabaseUrl(), getSupabaseAnonKey());
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user.id;
}

/** Adjust a user's balance by `amount` (+credit / -debit) and log it. */
export async function adjustCoins(
  userId: string,
  amount: number,
  type: string,
  description: string,
  relatedUserId?: string
): Promise<{ ok: boolean; balance?: number; error?: string }> {
  const { data: s } = await supabaseAdmin.from("students").select("t_coins").eq("id", userId).maybeSingle();
  const current = (s as { t_coins?: number } | null)?.t_coins ?? 0;
  const next = current + amount;
  if (next < 0) return { ok: false, error: "Insufficient T-Coins" };

  const { error } = await supabaseAdmin.from("students").update({ t_coins: next }).eq("id", userId);
  if (error) return { ok: false, error: error.message };

  await supabaseAdmin.from("coin_transactions").insert({
    user_id: userId,
    amount,
    type,
    description,
    related_user_id: relatedUserId ?? null,
  });
  return { ok: true, balance: next };
}
