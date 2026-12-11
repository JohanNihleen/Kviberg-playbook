// Kviberg Playbook – mejlar laget att en ny video finns (valfritt, en gång per video).
// video_notify_begin (med användarens JWT) kontrollerar att det är en tränare/klubbadmin och markerar videon som mejlad.
// Mottagarna hämtas sedan med service role via video_notify_data. Skickas via Resend (RESEND_API_KEY, Edge Function secret).
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const KIND: Record<string, string> = { match: "Match", training: "Träning", exercise: "Övning", other: "Övrigt" };
const MON = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const day = (d: string | null) => {
  if (!d) return "";
  const x = new Date(d + "T12:00:00");
  return x.getDate() + " " + MON[x.getMonth()] + " " + x.getFullYear();
};
const dur = (s: number) => {
  s = Math.round(s || 0);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0");
};
const APP = "https://app.e-playbook.org/";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) return json({ error: "no_mail_key" }, 503);
  const auth = req.headers.get("Authorization") || "";
  let body: { video?: string; message?: string };
  try { body = await req.json(); } catch { return json({ error: "bad_request" }, 400); }
  const video = String(body.video || "");
  const message = String(body.message || "").trim().slice(0, 1000);
  if (!/^[0-9a-f-]{36}$/.test(video)) return json({ error: "bad_request" }, 400);

  const url = Deno.env.get("SUPABASE_URL")!;
  const user = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: u } = await user.auth.getUser();
  if (!u?.user) return json({ error: "not_signed_in" }, 401);
  const b = await user.rpc("video_notify_begin", { p_video: video });
  if (b.error) return json({ error: b.error.message }, 403);

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const reset = () => admin.rpc("video_notify_reset", { p_video: video });
  const { data: d, error } = await admin.rpc("video_notify_data", { p_video: video, p_sender: u.user.id });
  if (error || !d) { await reset(); return json({ error: "no_data" }, 500); }
  const emails: string[] = d.emails || [];
  if (!emails.length) { await reset(); return json({ sent: 0 }); }

  const img = d.media === "image", what = img ? "bild" : "video";
  const meta = [KIND[d.kind] || "", day(d.played_on), d.kind === "match" && d.opponent ? "mot " + d.opponent : "", img ? "" : dur(d.duration_s)].filter(Boolean).join(" · ");
  const link = APP + "#v-" + video;
  const who = d.sender || "En tränare";
  const subject = `Ny ${what} i ${d.team}: ${d.title}`;
  const text = `${who} har laddat upp en ny ${what} i ${d.team}.\n\n${d.title}\n${meta}\n${message ? "\n" + message + "\n" : ""}\nTitta här: ${link}\n\nDu får det här mejlet för att du är med i ${d.team} (${d.club}) på e-Playbook.`;
  const html = `<!doctype html><html><body style="margin:0;background:#f3f5f8;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1b2430">
<div style="max-width:520px;margin:0 auto;padding:28px 18px">
<div style="background:#fff;border-radius:14px;padding:26px 24px;border:1px solid #e2e7ee">
<p style="margin:0 0 6px;color:#5b6776;font-size:14px">${esc(d.club)} · ${esc(d.team)}</p>
<h1 style="margin:0 0 6px;font-size:22px;line-height:1.25">${esc(d.title)}</h1>
<p style="margin:0 0 16px;color:#5b6776;font-size:14px">${esc(meta)}</p>
<p style="margin:0 0 16px;font-size:15px">${esc(who)} har laddat upp en ny ${what}.</p>
${message ? `<p style="margin:0 0 18px;font-size:15px;white-space:pre-wrap;border-left:3px solid #d8232a;padding-left:12px">${esc(message)}</p>` : ""}
<a href="${link}" style="display:inline-block;background:#d8232a;color:#fff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:10px">Titta på ${img ? "bilden" : "videon"}</a>
</div>
<p style="margin:16px 4px 0;color:#7a8594;font-size:12px">Du får det här mejlet för att du är med i ${esc(d.team)} (${esc(d.club)}) på e-Playbook.</p>
</div></body></html>`;

  let sent = 0;
  for (let i = 0; i < emails.length; i += 100) {
    const batch = emails.slice(i, i + 100).map((to) => ({ from: "e-Playbook <noreply@e-playbook.org>", to: [to], subject, html, text }));
    const r = await fetch("https://api.resend.com/emails/batch", {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify(batch),
    });
    if (!r.ok) {
      const t = await r.text().catch(() => "");
      console.error("resend", r.status, t.slice(0, 300));
      if (!sent) { await reset(); return json({ error: "mail_failed" }, 502); }
      return json({ sent, error: "partly_failed" });
    }
    sent += batch.length;
  }
  return json({ sent });
});
