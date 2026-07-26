import "server-only";

/**
 * Transactional email layer (Resend REST API).
 *
 * Server-only. Uses fetch against Resend's HTTP API so no extra npm dependency
 * is required. When RESEND_API_KEY is not configured the layer NO-OPS gracefully
 * (returns { sent: false, simulated: true }) — mirroring the payment simulation
 * mode — so the app keeps working in local/dev without email credentials.
 */
import { getResendApiKey, getEmailFrom, getSiteUrl } from "./env";

export interface SendEmailParams {
  to: string;
  subject: string;
  html: string;
}

export interface SendEmailResult {
  sent: boolean;
  simulated?: boolean;
  id?: string;
  error?: string;
}

/** Minimal HTML wrapper so all emails share consistent, safe styling. */
export function wrapEmail(title: string, bodyHtml: string): string {
  const siteUrl = getSiteUrl();
  return `<!doctype html><html><body style="margin:0;background:#f3f4f6;padding:40px 20px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1f2937">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e5e7eb;box-shadow:0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)">
    <div style="background:linear-gradient(135deg, #0b0b12 0%, #1e1b4b 55%, #4338ca 100%);padding:40px 32px;text-align:center;">
      <img src="${siteUrl}/logo.jpg" alt="Tomorrow Skills" style="width:72px;height:72px;border-radius:16px;border:3px solid rgba(255,255,255,0.2);box-shadow:0 8px 16px rgba(0,0,0,0.2);margin-bottom:16px;display:inline-block;" />
      <div style="color:#ffffff;font-weight:900;font-size:26px;letter-spacing:-0.5px">Tomorrow Skills</div>
    </div>
    <div style="padding:40px 32px">
      <h1 style="font-size:24px;margin:0 0 24px;color:#111827;font-weight:800;letter-spacing:-0.5px">${escapeHtml(title)}</h1>
      <div style="font-size:16px;line-height:1.6;color:#374151">
        ${bodyHtml}
      </div>
    </div>
    <div style="padding:24px 32px;background:#f9fafb;color:#6b7280;font-size:13px;border-top:1px solid #f3f4f6;text-align:center">
      You are receiving this email because you have an account at Tomorrow Skills.<br/>
      <a href="${siteUrl}" style="color:#4f46e5;text-decoration:none;font-weight:600;margin-top:8px;display:inline-block">Visit Platform</a>
    </div>
  </div></body></html>`;
}

/** Escape user-provided text before interpolating into email HTML. */
export function escapeHtml(input: string): string {
  return String(input)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Send a transactional email. Never throws — failures are returned in the result
 * so callers (notifications, receipts) never break their primary flow on email.
 */
export async function sendEmail(params: SendEmailParams): Promise<SendEmailResult> {
  const apiKey = getResendApiKey();
  if (!apiKey) {
    console.info(`[email:simulated] to=${params.to} subject="${params.subject}"`);
    return { sent: false, simulated: true };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: getEmailFrom(),
        to: params.to,
        subject: params.subject,
        html: params.html,
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      console.error("Resend send failed:", res.status, text);
      return { sent: false, error: `Resend ${res.status}` };
    }

    const data = (await res.json()) as { id?: string };
    return { sent: true, id: data.id };
  } catch (err) {
    console.error("Resend send threw:", err);
    return { sent: false, error: err instanceof Error ? err.message : "send failed" };
  }
}
