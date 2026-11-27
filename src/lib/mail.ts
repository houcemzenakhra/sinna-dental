import "server-only";

/**
 * Transactional e-mail through Resend's HTTP API (no SDK needed).
 * Configure RESEND_API_KEY and MAIL_FROM (e.g. "Sinna <no-reply@votre-domaine.dz>").
 * Without a key the call is a no-op and returns { sent: false } so flows degrade gracefully.
 */
export async function sendMail(msg: { to: string; subject: string; html: string; text: string }) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM ?? "Sinna <onboarding@resend.dev>";
  if (!key) {
    console.warn("[mail] RESEND_API_KEY not set — e-mail not sent:", msg.subject);
    return { sent: false as const };
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text }),
  });
  if (!res.ok) {
    console.error("[mail] send failed", res.status, (await res.text()).slice(0, 200));
    return { sent: false as const };
  }
  return { sent: true as const };
}

export function appUrl() {
  return (process.env.APP_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")).replace(/\/$/, "");
}

export const mailLayout = (title: string, body: string) => `<!doctype html><html><body style="margin:0;background:#f7fbfa;font-family:Arial,sans-serif;color:#1d2a2b">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table width="520" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:16px;padding:32px;border:1px solid #e6eded">
<tr><td><p style="font-size:20px;font-weight:800;color:#0a8379;margin:0 0 24px">Sinna<span style="color:#ff7a6b">.</span></p>
<h1 style="font-size:20px;margin:0 0 16px">${title}</h1>${body}
<p style="font-size:12px;color:#7c9898;margin-top:32px">Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.</p></td></tr></table></td></tr></table></body></html>`;
