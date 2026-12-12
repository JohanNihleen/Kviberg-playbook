// Kviberg Playbook – mejlar en spelare att hen är insläppt i laget (en gång per medlemskap).
// member_welcome_begin (med tränarens JWT) kontrollerar behörighet och markerar medlemskapet som mejlat.
// Mottagaren hämtas sedan med service role via member_welcome_data. Skickas via Resend (RESEND_API_KEY).
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const APP = "https://app.e-playbook.org/";
const UUID = /^[0-9a-f-]{36}$/;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) return json({ error: "no_mail_key" }, 503);
  let body: { team?: string; user?: string };
  try { body = await req.json(); } catch { return json({ error: "bad_request" }, 400); }
  const team = String(body.team || ""), member = String(body.user || "");
  if (!UUID.test(team) || !UUID.test(member)) return json({ error: "bad_request" }, 400);

  const url = Deno.env.get("SUPABASE_URL")!;
  const auth = req.headers.get("Authorization") || "";
  const user = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: u } = await user.auth.getUser();
  if (!u?.user) return json({ error: "not_signed_in" }, 401);
  const b = await user.rpc("member_welcome_begin", { p_team: team, p_user: member });
  if (b.error) return json({ error: b.error.message }, 403);

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const reset = () => admin.rpc("member_welcome_reset", { p_team: team, p_user: member });
  const { data: d, error } = await admin.rpc("member_welcome_data", { p_team: team, p_user: member, p_sender: u.user.id });
  if (error || !d || !d.email) { await reset(); return json({ error: "no_data" }, 500); }

  const hi = d.first_name ? `Hej ${d.first_name}!` : "Hej!";
  const who = d.sender || "Din tränare";
  const as = d.role === "coach" ? "tränare" : d.role === "relative" ? "anhörig" : "spelare";
  const sees = d.role === "relative" ? "Nu ser du lagets publika videor och bilder och kan skriva i anhörigchatten." : "Nu ser du lagets kombinationer, träningar och videor.";
  const subject = `Du är insläppt i ${d.team}`;
  const text = `${hi}\n\n${who} har släppt in dig som ${as} i ${d.team} (${d.club}) på e-Playbook. ${sees}\n\nÖppna e-Playbook: ${APP}\n\nDu får det här mejlet för att du ansökte om att gå med i ${d.team} på e-Playbook.`;
  const html = `<!doctype html><html><body style="margin:0;background:#f3f5f8;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1b2430">
<div style="max-width:520px;margin:0 auto;padding:28px 18px">
<div style="background:#fff;border-radius:14px;padding:26px 24px;border:1px solid #e2e7ee">
<p style="margin:0 0 6px;color:#5b6776;font-size:14px">${esc(d.club)} · ${esc(d.team)}</p>
<h1 style="margin:0 0 14px;font-size:22px;line-height:1.25">Du är insläppt i laget</h1>
<p style="margin:0 0 10px;font-size:15px">${esc(hi)}</p>
<p style="margin:0 0 18px;font-size:15px">${esc(who)} har släppt in dig som ${as} i <b>${esc(d.team)}</b>. ${sees}</p>
<a href="${APP}" style="display:inline-block;background:#d8232a;color:#fff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:10px">Öppna e-Playbook</a>
</div>
<p style="margin:16px 4px 0;color:#7a8594;font-size:12px">Du får det här mejlet för att du ansökte om att gå med i ${esc(d.team)} (${esc(d.club)}) på e-Playbook.</p>
</div></body></html>`;

  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({ from: "e-Playbook <noreply@e-playbook.org>", to: [d.email], subject, html, text }),
  });
  if (!r.ok) {
    const t = await r.text().catch(() => "");
    console.error("resend", r.status, t.slice(0, 300));
    await reset();
    return json({ error: "mail_failed" }, 502);
  }
  return json({ sent: 1 });
});
