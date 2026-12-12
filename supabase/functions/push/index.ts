// Kviberg Playbook – pushnotiser (Web Push).
// {a:'key'}  -> appens publika VAPID-nyckel (nyckelparet skapas här första gången och sparas i push_vapid; den privata lämnar aldrig servern)
// {a:'send', kind, ref} -> push_prepare (service role) kontrollerar att den inloggade gjorde saken och inte redan fått det skickat,
//                         och ger mottagare + text. Sedan skickas till mottagarnas enheter (push_subs). Döda enheter tas bort.
// {a:'test'} -> en testnotis till den inloggades egna enheter.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const KINDS = ["chat", "pass", "media", "comment", "people"];

type Sub = { endpoint: string; p256dh: string; auth: string; user_id: string };
type Msg = { users: string[]; title: string; body: string; url: string; tag: string };

const url = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

let VAPID: { pub: string; priv: string } | null = null;
async function vapid() {
  if (VAPID) return VAPID;
  let { data } = await admin.from("push_vapid").select("public_key,private_key").eq("id", 1).maybeSingle();
  if (!data) {
    const k = webpush.generateVAPIDKeys();
    await admin.from("push_vapid").upsert({ id: 1, public_key: k.publicKey, private_key: k.privateKey }, { onConflict: "id", ignoreDuplicates: true });
    ({ data } = await admin.from("push_vapid").select("public_key,private_key").eq("id", 1).maybeSingle());
  }
  if (!data) throw new Error("no_vapid");
  VAPID = { pub: data.public_key, priv: data.private_key };
  webpush.setVapidDetails("https://app.e-playbook.org", VAPID.pub, VAPID.priv);
  return VAPID;
}

async function deliver(subs: Sub[], m: Msg, urgency: "high" | "normal") {
  let ok = 0;
  const dead: string[] = [], good: string[] = [];
  const payload = JSON.stringify({ title: m.title, body: m.body, url: m.url, tag: m.tag });
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400, urgency, topic: m.tag.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) || undefined });
      ok++; good.push(s.endpoint);
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410 || code === 403) dead.push(s.endpoint);
      else console.error("push", code, String((e as { body?: string }).body || e).slice(0, 200));
    }
  }));
  if (dead.length) await admin.from("push_subs").delete().in("endpoint", dead);
  if (good.length) await admin.from("push_subs").update({ last_ok: new Date().toISOString() }).in("endpoint", good);
  return ok;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let body: { a?: string; kind?: string; ref?: string };
  try { body = await req.json(); } catch { return json({ error: "bad_request" }, 400); }
  try {
    if (body.a === "key") return json({ key: (await vapid()).pub });

    const user = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } }, auth: { persistSession: false } });
    const { data: u } = await user.auth.getUser();
    if (!u?.user) return json({ error: "not_signed_in" }, 401);
    await vapid();

    if (body.a === "test") {
      const { data: subs } = await admin.from("push_subs").select("endpoint,p256dh,auth,user_id").eq("user_id", u.user.id);
      const n = await deliver((subs || []) as Sub[], { users: [], title: "e-Playbook", body: "Pushnotiser fungerar på den här enheten 👍", url: "#notiser", tag: "test" }, "high");
      return json({ sent: n, devices: (subs || []).length });
    }

    if (body.a !== "send") return json({ error: "bad_request" }, 400);
    const kind = String(body.kind || ""), ref = String(body.ref || "").slice(0, 120);
    if (!KINDS.includes(kind) || !ref) return json({ error: "bad_request" }, 400);
    const { data: msgs, error } = await admin.rpc("push_prepare", { p_user: u.user.id, p_kind: kind, p_ref: ref });
    if (error) return json({ error: "prepare_failed" }, 400);
    let sent = 0;
    for (const m of (msgs || []) as Msg[]) {
      if (!m.users?.length) continue;
      const { data: subs } = await admin.from("push_subs").select("endpoint,p256dh,auth,user_id").in("user_id", m.users);
      sent += await deliver((subs || []) as Sub[], m, kind === "chat" || kind === "comment" || kind === "people" ? "high" : "normal");
    }
    return json({ sent });
  } catch (e) {
    console.error("push fn", String(e).slice(0, 300));
    return json({ error: "failed" }, 500);
  }
});
