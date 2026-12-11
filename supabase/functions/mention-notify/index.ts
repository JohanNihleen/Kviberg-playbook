// Kviberg Playbook – mejlar den som blivit @-taggad i en kommentar.
// mention_mail_begin (med användarens JWT) markerar taggningarna i kommentaren som mejlade – bara kommentarens författare,
// bara en gång och bara inom 10 minuter. Mottagarna hämtas sedan med service role via mention_mail_data. Skickas via Resend.
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const esc = (s: string) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const APP = "https://app.e-playbook.org/";
const WHAT: Record<string, string> = { v: "videon", t: "kombinationen", x: "övningen" };

// "Du är med i en video" (#-taggning i videons beskrivning)
function peopleMail(d: Record<string, string>) {
  const link = APP + "#feed-v-" + d.item_id;
  const who = d.by || "Någon i laget";
  const img = d.media === "image", en = img ? "en bild" : "en video", den = img ? "bilden" : "videon";
  const title = d.title || en;
  const subject = `${who} taggade dig i ${en} i ${d.team}`;
  const desc = String(d.body || "").slice(0, 600);
  const text = `Hej${d.first_name ? " " + d.first_name : ""}!\n\n${who} taggade dig i ${den} ${title} i ${d.team}.${desc ? "\n\n" + desc : ""}\n\nTitta här: ${link}\n\nDu får det här mejlet för att du är med i ${d.team} (${d.club}) på e-Playbook.`;
  const html = `<!doctype html><html><body style="margin:0;background:#f3f5f8;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1b2430">
<div style="max-width:520px;margin:0 auto;padding:28px 18px">
<div style="background:#fff;border-radius:14px;padding:26px 24px;border:1px solid #e2e7ee">
<p style="margin:0 0 6px;color:#5b6776;font-size:14px">${esc(d.club)} · ${esc(d.team)}</p>
<h1 style="margin:0 0 12px;font-size:20px;line-height:1.3">${esc(who)} taggade dig i ${en}</h1>
<p style="margin:0 0 12px;font-size:16px"><b>${esc(title)}</b></p>
${desc ? `<p style="margin:0 0 20px;font-size:15px;white-space:pre-wrap;border-left:3px solid #d8232a;padding-left:12px">${esc(desc)}</p>` : ""}
<a href="${link}" style="display:inline-block;background:#d8232a;color:#fff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:10px">Titta på ${den}</a>
</div>
<p style="margin:16px 4px 0;color:#7a8594;font-size:12px">Du får det här mejlet för att du är med i ${esc(d.team)} (${esc(d.club)}) på e-Playbook.</p>
</div></body></html>`;
  return { from: "e-Playbook <noreply@e-playbook.org>", to: [d.email], subject, html, text };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) return json({ error: "no_mail_key" }, 503);
  let body: { src?: string; comment?: number; video?: string };
  try { body = await req.json(); } catch { return json({ error: "bad_request" }, 400); }
  const src = String(body.src || ""), comment = Number(body.comment), video = String(body.video || "");
  if (src === "p") { if (!/^[0-9a-f-]{36}$/.test(video)) return json({ error: "bad_request" }, 400); }
  else if (!["v", "f"].includes(src) || !Number.isSafeInteger(comment) || comment <= 0) return json({ error: "bad_request" }, 400);

  const url = Deno.env.get("SUPABASE_URL")!;
  const user = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } }, auth: { persistSession: false } });
  const { data: u } = await user.auth.getUser();
  if (!u?.user) return json({ error: "not_signed_in" }, 401);
  const b = src === "p"
    ? await user.rpc("video_people_mail_begin", { p_video: video })
    : await user.rpc("mention_mail_begin", { p_src: src, p_comment: comment });
  if (b.error) return json({ error: b.error.message }, 403);
  const ids: (number | string)[] = b.data || [];
  if (!ids.length) return json({ sent: 0 });

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: list, error } = src === "p"
    ? await admin.rpc("video_people_mail_data", { p_video: video, p_users: ids })
    : await admin.rpc("mention_mail_data", { p_ids: ids });
  if (error || !Array.isArray(list)) return json({ error: "no_data" }, 500);

  const mails = list.map((d: Record<string, string>) => {
    if (d.people) return peopleMail(d);
    const what = WHAT[d.kind] || "inlägget";
    const link = APP + "#feedc-" + d.kind + "-" + d.item_id;
    const who = d.by || "Någon i laget";
    const title = d.title || "";
    const subject = `${who} taggade dig i ${d.team}`;
    const text = `Hej${d.first_name ? " " + d.first_name : ""}!\n\n${who} taggade dig i en kommentar på ${what}${title ? " " + title : ""} i ${d.team}:\n\n"${d.body || ""}"\n\nSvara här: ${link}\n\nDu får det här mejlet för att du är med i ${d.team} (${d.club}) på e-Playbook.`;
    const html = `<!doctype html><html><body style="margin:0;background:#f3f5f8;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1b2430">
<div style="max-width:520px;margin:0 auto;padding:28px 18px">
<div style="background:#fff;border-radius:14px;padding:26px 24px;border:1px solid #e2e7ee">
<p style="margin:0 0 6px;color:#5b6776;font-size:14px">${esc(d.club)} · ${esc(d.team)}</p>
<h1 style="margin:0 0 12px;font-size:20px;line-height:1.3">${esc(who)} taggade dig</h1>
<p style="margin:0 0 12px;font-size:15px">i en kommentar på ${esc(what)}${title ? ` <b>${esc(title)}</b>` : ""}:</p>
<p style="margin:0 0 20px;font-size:15px;white-space:pre-wrap;border-left:3px solid #d8232a;padding-left:12px">${esc(d.body || "")}</p>
<a href="${link}" style="display:inline-block;background:#d8232a;color:#fff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:10px">Visa och svara</a>
</div>
<p style="margin:16px 4px 0;color:#7a8594;font-size:12px">Du får det här mejlet för att du är med i ${esc(d.team)} (${esc(d.club)}) på e-Playbook.</p>
</div></body></html>`;
    return { from: "e-Playbook <noreply@e-playbook.org>", to: [d.email], subject, html, text };
  });
  if (!mails.length) return json({ sent: 0 });
  const r = await fetch("https://api.resend.com/emails/batch", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify(mails),
  });
  if (!r.ok) {
    console.error("resend", r.status, (await r.text().catch(() => "")).slice(0, 300));
    return json({ error: "mail_failed" }, 502);
  }
  return json({ sent: mails.length });
});
