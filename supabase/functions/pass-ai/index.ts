// Kviberg Playbook – kort AI-beskrivning av ett träningspass/en mall, visas på passkortet när passet saknar egen anteckning.
// tr_ai_get (med användarens JWT) kontrollerar att användaren får redigera passet och ger underlaget.
// Beskrivningen skrivs bara om när innehållet ändrats (ai_src = hash av underlaget). Nyckeln: ANTHROPIC_API_KEY.
import Anthropic from "npm:@anthropic-ai/sdk";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const SYSTEM = `Du skriver en kort beskrivning av ett handbollsträningspass till passkortet i lagets app (e-Playbook).
Svara med EN mening på svenska, högst 120 tecken, som säger vad passet fokuserar på och vad spelarna ska förvänta sig.
Skriv till spelarna, sakligt och konkret. Inga klockslag, inga minuter, ingen rubrik, inga citattecken, ingen inledning som "Passet".
Hitta inte på innehåll som inte finns i underlaget.`;

async function asUser(req: Request, fn: string, args: unknown): Promise<any> {
  const url = Deno.env.get("SUPABASE_URL")!;
  const apikey = req.headers.get("apikey") || Deno.env.get("SUPABASE_ANON_KEY") || "";
  const r = await fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey, Authorization: req.headers.get("authorization") || "", "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  const txt = await r.text();
  if (!r.ok) throw new Error(fn + " " + r.status + " " + txt.slice(0, 200));
  return txt ? JSON.parse(txt) : null;
}

async function sha(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 40);
}

const KIND: Record<string, string> = { ex: "Övning", tac: "Kombination", vid: "Video", txt: "" };
function outline(s: any) {
  const lines: string[] = [];
  let part = 0;
  for (const b of s.blocks || []) {
    const head = b.par ? "   + samtidigt/station:" : `${++part}.`;
    const extra = [b.desc, b.note].filter(Boolean).join(" – ");
    lines.push(`${head} ${KIND[b.k] ? KIND[b.k] + ": " : ""}${b.name || "(namnlös)"}${b.rot ? " (stationer, grupperna byter)" : ""}${extra ? " – " + extra : ""}`);
  }
  return `${s.template ? "Mall" : "Pass"}: ${s.title || "(utan namn)"}\n${lines.join("\n")}`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let body: any;
  try { body = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
  const id = body?.id;
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "bad_request" }, 400);
  if (!/^Bearer\s+\S+\.\S+\.\S+$/.test(req.headers.get("authorization") || "")) return json({ error: "not_signed_in" }, 401);
  if (!Deno.env.get("ANTHROPIC_API_KEY")) return json({ error: "no_key" }, 500);
  let s: any;
  try { s = await asUser(req, "tr_ai_get", { p_id: id }); } catch (e) {
    const m = String((e as Error)?.message || e);
    return json({ error: / 401 /.test(m) ? "not_signed_in" : "forbidden" }, / 401 /.test(m) ? 401 : 403);
  }
  if (!s?.blocks?.length) return json({ desc: "" });
  const text = outline(s).slice(0, 8000);
  const src = await sha(text);
  if (src === s.ai_src && s.ai_desc) return json({ desc: s.ai_desc, cached: true });
  try {
    const msg: any = await new Anthropic().messages.create({
      model: "claude-haiku-5-5",
      max_tokens: 300,
      system: SYSTEM,
      messages: [{ role: "user", content: text }],
    });
    let desc = (msg.content || []).filter((b: any) => b.type === "text").map((b: any) => b.text).join("").trim();
    desc = desc.replace(/^["'”“]+|["'”“]+$/g, "").replace(/\s+/g, " ").slice(0, 200);
    if (!desc || msg.stop_reason === "refusal") return json({ error: "bad_output" }, 502);
    await asUser(req, "tr_ai_set", { p_id: id, p_desc: desc, p_src: src });
    return json({ desc });
  } catch (e: any) {
    console.error(e);
    if (e?.status === 429 || e?.status === 529) return json({ error: "busy" }, 503);
    return json({ error: "server" }, 500);
  }
});
