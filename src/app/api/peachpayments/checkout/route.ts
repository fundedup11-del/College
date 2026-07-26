import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getSupabaseUrl, getSupabaseAnonKey } from "@/lib/env";

/** Parse a price string like "R1,500" or "R499/month" into an integer rand amount. */
function parseRand(priceStr: string): number {
  const digits = (priceStr || "").replace(/[^0-9]/g, "");
  return digits ? parseInt(digits, 10) : 0;
}

export async function POST(req: Request) {
  try {
    const { tierId, bundleId, promoCode, courseId } = await req.json();

    // Extract JWT from Authorization header
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace("Bearer ", "").trim();

    const supabase = createClient(getSupabaseUrl(), getSupabaseAnonKey());
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      console.error("Auth error:", authError?.message);
      return NextResponse.json({ error: "Unauthorized - please log in" }, { status: 401 });
    }

    if (!tierId && !bundleId) {
      return NextResponse.json({ error: "Missing plan/tier or bundle id" }, { status: 400 });
    }

    // SERVER-AUTHORITATIVE PRICE: resolve the price from the DB, never trust the client.
    // A purchase is either a pricing tier OR a bundle.
    let randAmount = 0;
    let planLabel = "";

    if (bundleId) {
      const { data: bundle, error: bundleError } = await supabaseAdmin
        .from("bundles")
        .select("id, name, price")
        .eq("id", bundleId)
        .maybeSingle();
      if (bundleError || !bundle) {
        return NextResponse.json({ error: "Unknown bundle" }, { status: 400 });
      }
      randAmount = parseRand(bundle.price);
      planLabel = bundle.name;
    } else {
      const { data: tier, error: tierError } = await supabaseAdmin
        .from("pricing_tiers")
        .select("id, title, price, active")
        .eq("id", tierId)
        .maybeSingle();

      if (tierError || !tier) {
        return NextResponse.json({ error: "Unknown pricing plan" }, { status: 400 });
      }
      if (tier.active === false) {
        return NextResponse.json({ error: "This plan is not currently available" }, { status: 400 });
      }
      randAmount = parseRand(tier.price);
      planLabel = tier.title;
    }

    if (randAmount <= 0) {
      return NextResponse.json({ error: "Invalid price configured" }, { status: 400 });
    }

    // Validate the promo code server-side against the DB (if supplied).
    let appliedPromo: string | null = null;
    if (promoCode && String(promoCode).trim()) {
      const code = String(promoCode).trim().toUpperCase();
      const { data: promo } = await supabaseAdmin
        .from("promo_codes")
        .select("*")
        .eq("code", code)
        .eq("active", true)
        .maybeSingle();
      if (promo) {
        const underLimit = !promo.max_uses || promo.max_uses <= 0 || (promo.uses || 0) < promo.max_uses;
        if (underLimit && promo.discount > 0) {
          randAmount = Math.max(1, Math.round(randAmount * (1 - promo.discount / 100)));
          appliedPromo = code;
        }
      }
    }

    const resolvedCourseId = courseId || "TC-101";
    const amount = randAmount * 100; // Peach V2 expects cents

    const PEACH_ENTITY_ID = process.env.PEACH_ENTITY_ID;
    const PEACH_SECRET = process.env.PEACH_SECRET;
    const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://tomorrowskills.co.za";

    if (!PEACH_ENTITY_ID || !PEACH_SECRET) {
      console.warn("Peach keys missing - simulation mode");
      return NextResponse.json({
        checkoutId: `sim_${Date.now()}`,
        simulated: true,
        amount,
        currency: "ZAR",
        tierId: tierId || null,
        bundleId: bundleId || null,
        planLabel,
        appliedPromo,
      });
    }

    const merchantTransactionId = `course_${resolvedCourseId}_${Date.now()}`;
    const nonce = `tc_${Date.now()}_${Math.random().toString(36).substring(7)}`;

    const bodyPayload = {
      "authentication.entityId": PEACH_ENTITY_ID,
      "merchantTransactionId": merchantTransactionId,
      "amount": amount,
      "currency": "ZAR",
      "paymentType": "DB",
      "nonce": nonce,
      "shopperResultUrl": `${SITE_URL}/dashboard/pricing?checkout_success=true&course=${resolvedCourseId}`,
    };

    const response = await fetch("https://secure.peachpayments.com/v2/checkout", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${PEACH_SECRET}`,
        "Content-Type": "application/json",
        "Referer": SITE_URL,
      },
      body: JSON.stringify(bodyPayload),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || data.result?.description || `Peach error ${response.status}`);
    }
    if (!data.checkoutId && !data.redirectUrl) {
      throw new Error(data.result?.description || "No checkout session returned from Peach");
    }

    return NextResponse.json({
      checkoutId: data.checkoutId,
      redirectUrl: data.redirectUrl,
      simulated: false,
      amount,
      currency: "ZAR",
      tierId: tierId || null,
      bundleId: bundleId || null,
      planLabel,
      appliedPromo,
    });

  } catch (error) {
    console.error("PeachPayments Checkout Error:", error);
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
