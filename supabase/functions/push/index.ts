// Kviberg Playbook – pushnotiser (Web Push + iOS/Android-appen).
// Appen: enheter i push_native (token från APNs på iOS, FCM på Android). Skickas bara om hemligheterna finns:
//   iOS:     APNS_KEY (innehållet i .p8-filen), APNS_KEY_ID, APNS_TEAM_ID, ev. APNS_BUNDLE_ID (standard org.eplaybook.app)
//   Android: FCM_SERVICE_ACCOUNT (hela JSON-filen för Firebase-tjänstkontot)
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

/* ---------- iOS (APNs) och Android (FCM v1) ---------- */
type Nat = { token: string; platform: "ios" | "android"; sandbox: boolean; user_id: string };
const b64url = (b: ArrayBuffer | Uint8Array | string) => {
  const u = typeof b === "string" ? new TextEncoder().encode(b) : new Uint8Array(b as ArrayBuffer);
  let s = ""; for (const c of u) s += String.fromCharCode(c);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const pem = (k: string) => Uint8Array.from(atob(k.replace(/-----[^-]+-----/g, "").replace(/\\n/g, "").replace(/\s+/g, "")), (c) => c.charCodeAt(0));
async function signJwt(header: object, claims: object, keyPem: string, alg: "ES256" | "RS256") {
  const data = b64url(JSON.stringify(header)) + "." + b64url(JSON.stringify(claims));
  const key = await crypto.subtle.importKey("pkcs8", pem(keyPem), alg === "ES256" ? { name: "ECDSA", namedCurve: "P-256" } : { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign(alg === "ES256" ? { name: "ECDSA", hash: "SHA-256" } : { name: "RSASSA-PKCS1-v1_5" }, key, new TextEncoder().encode(data));
  return data + "." + b64url(sig);
}
let APNS: { jwt: string; at: number } | null = null;
async function apnsJwt() {
  const key = Deno.env.get("APNS_KEY"), kid = Deno.env.get("APNS_KEY_ID"), team = Deno.env.get("APNS_TEAM_ID");
  if (!key || !kid || !team) return null;
  const now = Math.floor(Date.now() / 1000);
  if (APNS && now - APNS.at < 40 * 60) return APNS.jwt;
  APNS = { jwt: await signJwt({ alg: "ES256", kid }, { iss: team, iat: now }, key, "ES256"), at: now };
  return APNS.jwt;
}
let FCM: { tok: string; exp: number; project: string } | null = null;
async function fcmAuth() {
  const raw = Deno.env.get("FCM_SERVICE_ACCOUNT");
  if (!raw) return null;
  const now = Math.floor(Date.now() / 1000);
  if (FCM && FCM.exp - now > 120) return FCM;
  const sa = JSON.parse(raw) as { client_email: string; private_key: string; project_id: string };
  const assertion = await signJwt({ alg: "RS256", typ: "JWT" }, { iss: sa.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }, sa.private_key, "RS256");
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }) });
  const d = await r.json();
  if (!r.ok || !d.access_token) { console.error("fcm auth", r.status, JSON.stringify(d).slice(0, 200)); return null; }
  FCM = { tok: d.access_token, exp: now + (d.expires_in || 3600), project: sa.project_id };
  return FCM;
}
async function deliverNative(devs: Nat[], m: Msg, high: boolean) {
  if (!devs.length) return 0;
  let ok = 0;
  const dead: string[] = [], good: string[] = [];
  const topic = Deno.env.get("APNS_BUNDLE_ID") || "org.eplaybook.app";
  const [jwt, fcm] = await Promise.all([devs.some((d) => d.platform === "ios") ? apnsJwt() : null, devs.some((d) => d.platform === "android") ? fcmAuth() : null]);
  await Promise.all(devs.map(async (d) => {
    try {
      if (d.platform === "ios") {
        if (!jwt) return;
        const send = (sb: boolean) => fetch(`https://${sb ? "api.sandbox" : "api"}.push.apple.com/3/device/${d.token}`, {
          method: "POST",
          headers: { authorization: "bearer " + jwt, "apns-topic": topic, "apns-push-type": "alert", "apns-priority": high ? "10" : "5", "apns-expiration": String(Math.floor(Date.now() / 1000) + 86400), "apns-collapse-id": m.tag.slice(0, 60) },
          body: JSON.stringify({ aps: { alert: { title: m.title, body: m.body }, sound: "default", "thread-id": m.tag.slice(0, 60) }, url: m.url }),
        });
        let r = await send(d.sandbox);
        if (r.ok) { ok++; good.push(d.token); return; }
        let e = await r.json().catch(() => ({}));
        /* testbyggen från Xcode har en sandlådetoken: prova sandlådan innan vi ger upp, och kom ihåg det */
        if (!d.sandbox && r.status === 400 && e.reason === "BadDeviceToken") {
          r = await send(true);
          if (r.ok) { ok++; good.push(d.token); await admin.from("push_native").update({ sandbox: true }).eq("token", d.token); return; }
          e = await r.json().catch(() => ({}));
        }
        if (r.status === 410 || (r.status === 400 && ["BadDeviceToken", "DeviceTokenNotForTopic"].includes(e.reason))) dead.push(d.token);
        else console.error("apns", r.status, e.reason);
      } else {
        if (!fcm) return;
        const r = await fetch(`https://fcm.googleapis.com/v1/projects/${fcm.project}/messages:send`, {
          method: "POST",
          headers: { authorization: "Bearer " + fcm.tok, "Content-Type": "application/json" },
          body: JSON.stringify({ message: { token: d.token, notification: { title: m.title, body: m.body }, data: { url: m.url, tag: m.tag }, android: { priority: high ? "HIGH" : "NORMAL", ttl: "86400s", collapse_key: m.tag.slice(0, 60), notification: { tag: m.tag.slice(0, 60), channel_id: "default" } } } }),
        });
        if (r.ok) { ok++; good.push(d.token); return; }
        const e = await r.json().catch(() => ({}));
        const st = e?.error?.status, det = JSON.stringify(e?.error?.details || "");
        if (r.status === 404 || st === "NOT_FOUND" || det.includes("UNREGISTERED") || (st === "INVALID_ARGUMENT" && det.includes("registration token"))) dead.push(d.token);
        else console.error("fcm", r.status, st);
      }
    } catch (e) { console.error("native push", String(e).slice(0, 200)); }
  }));
  if (dead.length) await admin.from("push_native").delete().in("token", dead);
  if (good.length) await admin.from("push_native").update({ last_ok: new Date().toISOString() }).in("token", good);
  return ok;
}
const natives = async (col: "user_id", ids: string[]) =>
  ((await admin.from("push_native").select("token,platform,sandbox,user_id").in(col, ids)).data || []) as Nat[];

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
      const tm: Msg = { users: [], title: "e-Playbook", body: "Pushnotiser fungerar på den här enheten 👍", url: "#notiser", tag: "test" };
      const nat = await natives("user_id", [u.user.id]);
      const n = await deliver((subs || []) as Sub[], tm, "high") + await deliverNative(nat, tm, true);
      return json({ sent: n, devices: (subs || []).length + nat.length });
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
      const high = kind === "chat" || kind === "comment" || kind === "people";
      sent += await deliver((subs || []) as Sub[], m, high ? "high" : "normal");
      sent += await deliverNative(await natives("user_id", m.users), m, high);
    }
    return json({ sent });
  } catch (e) {
    console.error("push fn", String(e).slice(0, 300));
    return json({ error: "failed" }, 500);
  }
});
