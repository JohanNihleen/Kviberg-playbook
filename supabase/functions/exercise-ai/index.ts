// Kviberg Playbook – Playbook AI för övningar: fritext → hel övning (plan, pjäser, rörelser och alla fält).
// Bara inloggade tränare (ai_begin räknar klubbens månadskvot, samma som för kombinationer).
// Nyckeln ligger i ANTHROPIC_API_KEY (Edge Function secret). knowledge.ts = research om övningar.
// Modellen skriver ett enkelt textformat (se SYSTEM); parse() gör om det till appens format och hittar fel,
// som skickas tillbaka till modellen en gång för rättning.
import Anthropic from "npm:@anthropic-ai/sdk";
import { KNOWLEDGE } from "./knowledge.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const CATS = ["Uppvärmning", "Passning och fångst", "Skott", "Finter och 1 mot 1", "Anfallsspel", "Försvarsspel", "Kontring och omställning", "Målvakt", "Fys och koordination", "Lek"];
const LEVS = ["Ungdom ≤12", "Ungdom 13–16", "Junior/senior", "Alla"];

const SYSTEM = `Du hjälper en handbollstränare att bygga träningsövningar till klubbens övningsbank i appen e-Playbook.
Du får tränarens beskrivning på svenska (ofta kort och slarvig, med klubbens egna ord) och svarar med HELA övningen i ett strikt textformat som appen ritar och animerar. Övningen ska gå att köra på riktigt: rimliga avstånd, köer, bollar, rotation och tid. Tränaren granskar och rättar sedan i editorn.

PLANEN (meter, decimaltal med punkt)
- Halvplan ("plan halv"): x 0–20 tvärs planen (0 = vänster sidlinje sett från anfallet mot mål), y 0–20 från mållinjen (y 0) till mittlinjen (y 20). Målet mitt på mållinjen: stolpar x 8.5 och 11.5, mitt (10; 0). 6 m-linjen = kvartscirklar med radie 6 runt stolparna + rakt stycke y 6 mellan dem; 9 m-linjen likadant med radie 9. 7 m-punkt (10; 7), 4 m-streck (10; 4).
  Avstånd till mål från (x; y): d = √(max(0; 8.5−x; x−11.5)² + y²). d < 6 = målgården (bara målvakter står där; utespelare får inte stå eller springa där).
- Helplan ("plan hel"): x 0–40 längs planen, y 0–20 tvärs. Två mål: vänster mål vid x 0 och höger mål vid x 40, stolpar y 8.5 och 11.5, mittlinjen x 20, mittpunkt (20; 10).
  En halvplanspunkt (xh; yh) blir mot höger mål (40 − yh; xh) och mot vänster mål (yh; xh). Målgård: avstånd till närmaste mål < 6.
- Kunskapsfilen nedan använder halvplanens koordinater (y 0–15); de gäller oförändrat här (halvplanen går bara längre ut, till y 20).
- Välj helplan för kontringar, omställningar och övningar som använder båda målen, annars halvplan.

PJÄSER
- Spelare i 2–3 färger: röd (normalt anfall), blå (normalt försvar), gul (jokrar/passare/tränare). Etikett högst 3 tecken: nummer (1, 2, 3 …), bokstav (A, B, T) eller position (LB, CB, LP …). Etiketten ska vara unik inom färgen.
- Målvakt: "mv <etikett>" (etikett normalt MV; två målvakter: MV1 och MV2). Placeras för hand i målet, ca 0.8 m ut från mållinjens mitt (halvplan (10; 0.8); helplan (0.8; 10) och (39.2; 10)). Målvakter flyttas inte automatiskt.
- Kon: "kon <x> <y>". Boll hos en spelare: "boll <ref>". Fri boll (t.ex. i en hink): "boll <x> <y>".
- Köer ritas som spelare på rad med ca 1 m mellanrum bort från målet. Rita 2–4 spelare per kö (inte hela truppen), så bilden blir läsbar. Högst 30 pjäser totalt.
- Referens till en pjäs i rörelser: "<färg> <etikett>" (t.ex. röd 1, blå A, gul T) eller "mv <etikett>".

RÖRELSER
- Övningen delas i rörelser (steg) som spelas upp efter varandra: "## <kort text till spelarna om vad som händer>". Normalt 2–6 rörelser. Visa ett eller två varv av övningen, inte alla repetitioner – rotationen beskrivs i texten.
- Efter ##-raden kan "tempo lugnt|normalt|snabbt" stå (standard normalt).
- Inom en rörelse rör sig alla samtidigt. En pjäs får högst en förflyttning och högst en passning/ett skott per rörelse.
  <ref> spring <x> <y> [via <x> <y>]   (via = böjd väg genom punkten)
  <ref> studs <x> <y> [via <x> <y>]    (bara den som har en boll)
  <ref> spärr <x> <y>                  (spelaren går dit och ställer en spärr)
  <ref> pass <ref>                     (bollen går mitt i rörelsen och landar hos mottagaren när rörelsen slutar, även om mottagaren springer)
  <ref> skott                          (mot närmaste mål; bollen blir kvar i målet)
- Bara den som har en boll i början av rörelsen får passa, studsa eller skjuta. Varje pass/skott flyttar en boll. Den som springer fram till en fri boll (inom 1 m) tar upp den.
- Flera bollar är tillåtna (t.ex. alla i skottkön har boll). Ge bara bollar till dem som behöver dem i animationen.

FÄLTEN (en rad per fält; utelämna fält du inte har något bra att skriva i)
namn <kort namn på övningen>
plan halv|hel
beskrivning <en eller två meningar>
kategorier <en eller flera av: ${CATS.join(", ")}>
nivå <en eller flera av: ${LEVS.join(", ")}>
spelare <min>-<max>
tid <minuter>
utrustning <utrustning utöver bollar, koner, västar och målvakter – de räknas från planen>
syfte <en mening>
organisation <hur man ställer upp: köer, avstånd, bollar>
genomförande <vad som händer, inklusive rotation>   (raden får upprepas – varje rad blir en ny rad)
coachning <en coachningspunkt>                      (upprepa raden, 2–5 punkter)
variationer <en variation eller progression>        (upprepa raden)
taggar <egna nyckelord, kommaseparerade>
pjäser                                              (därefter en pjäs per rad)
Sedan rörelserna med ##.

TEXTER: enkel, korrekt svenska riktad till spelare och tränare. Skriv inga koordinater i texterna. Använd klubbens ordlista för vad deras ord betyder. Okända övningsnamn: bygg den troligaste tolkningen och säg det i summary.

${KNOWLEDGE}

LÄGE
- Finns en aktuell övning och beskrivningen är en ändring ("lägg till en kö till", "gör det på helplan") → mode "edit": returnera HELA den ändrade övningen; behåll allt som inte ska ändras exakt som det var (samma etiketter, positioner och texter).
- Annars mode "new".
- summary: en kort mening på svenska om vad du gjorde, med antaganden och osäkerheter.
- source: hela övningen i textformatet ovan, inget annat (ingen markdown, inga kodblock).`;

const SCHEMA = {
  type: "object",
  properties: {
    mode: { type: "string", enum: ["new", "edit"] },
    summary: { type: "string" },
    source: { type: "string" },
  },
  required: ["mode", "summary", "source"],
  additionalProperties: false,
};

// ---------- textformat → appens format ----------
const COL: Record<string, number> = { röd: 0, rod: 0, blå: 1, bla: 1, gul: 2 };
const TEMPO: Record<string, number> = { lugnt: 2.2, normalt: 1.5, snabbt: 1 };
const num = (s: string) => Number(String(s).replace(",", "."));
function parse(src: string) {
  const issues: string[] = [];
  const data: any = { cats: [], levels: [], tags: [] };
  const anim: any = { v: 1, court: "half", pcs: [], steps: [] };
  let name = "", inPcs = false, step: any = null, n = { p: 0, g: 0, k: 0, b: 0, m: 0 };
  const add = (k: string, v: string) => { data[k] = data[k] ? data[k] + "\n" + v : v; };
  const byRef = (r: string): any => {
    r = r.trim().toLowerCase().replace(/\s+/g, " ");
    const m = /^(röd|rod|blå|bla|gul|mv)(?: (\S{1,3}))?$/.exec(r);
    if (m) {
      if (m[1] === "mv") { const g = anim.pcs.filter((p: any) => p.k === "gk"); return m[2] ? g.find((p: any) => p.lab.toLowerCase() === m[2]) : g.length === 1 ? g[0] : null; }
      return anim.pcs.find((p: any) => p.k === "p" && p.c === COL[m[1]] && p.lab.toLowerCase() === m[2]);
    }
    const c = anim.pcs.filter((p: any) => (p.k === "p" || p.k === "gk") && p.lab.toLowerCase() === r);
    return c.length === 1 ? c[0] : null;
  };
  const W = () => anim.court === "full" ? 40 : 20;
  const pt = (a: string, b: string, what: string): number[] | null => {
    const x = num(a), y = num(b);
    if (!isFinite(x) || !isFinite(y)) { issues.push(`${what}: koordinaterna går inte att läsa`); return null; }
    if (x < -1 || x > W() + 1 || y < -1 || y > 21) issues.push(`${what}: (${x}; ${y}) ligger utanför planen`);
    return [Math.round(Math.max(-1, Math.min(W() + 1, x)) * 10) / 10, Math.round(Math.max(-1, Math.min(21, y)) * 10) / 10];
  };
  const goalD = (p: number[]) => {
    if (anim.court === "full") { const gx = p[0] < 20 ? p[0] : 40 - p[0], dy = Math.max(0, 8.5 - p[1], p[1] - 11.5); return Math.hypot(gx, dy); }
    return Math.hypot(Math.max(0, 8.5 - p[0], p[0] - 11.5), p[1]);
  };
  const lines = String(src || "").split(/\r?\n/);
  for (let raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("##")) {
      inPcs = false; step = { note: line.replace(/^##\s*/, "").slice(0, 600), d: 1.5, mv: [] }; anim.steps.push(step); continue;
    }
    const sp = line.indexOf(" "), key = (sp < 0 ? line : line.slice(0, sp)).toLowerCase(), val = sp < 0 ? "" : line.slice(sp + 1).trim();
    if (step) {
      if (key === "tempo") { step.d = TEMPO[val.toLowerCase()] ?? 1.5; continue; }
      const m = /^((?:röd|rod|blå|bla|gul|mv)(?:\s+\S{1,3})?|\S{1,3})\s+(spring|studs|spärr|pass|skott)\b\s*(.*)$/i.exec(line);
      if (!m) { issues.push(`Rörelse ${anim.steps.length}: förstår inte raden "${line}"`); continue; }
      const p = byRef(m[1]);
      if (!p) { issues.push(`Rörelse ${anim.steps.length}: okänd pjäs "${m[1]}" i "${line}"`); continue; }
      const verb = m[2].toLowerCase(), rest = m[3].trim().split(/\s+/).filter(Boolean);
      const mv: any = { id: "m" + (++n.m), p: p.id };
      if (verb === "pass") { const q = byRef(m[3]); if (!q || q === p) { issues.push(`Rörelse ${anim.steps.length}: okänd mottagare i "${line}"`); continue; } mv.t = "pass"; mv.to = q.id; }
      else if (verb === "skott") mv.t = "shot";
      else {
        mv.t = verb === "spring" ? "run" : verb === "studs" ? "dribble" : "screen";
        const to = pt(rest[0], rest[1], `Rörelse ${anim.steps.length} (${line})`); if (!to) continue; mv.to = to;
        if (rest[2]?.toLowerCase() === "via") { const v = pt(rest[3], rest[4], `Rörelse ${anim.steps.length} (${line})`); if (v) mv.via = v; }
        if (p.k === "p" && goalD(to) < 5.9) issues.push(`Rörelse ${anim.steps.length}: ${line} – utespelare får inte springa in i målgården`);
      }
      step.mv.push(mv); continue;
    }
    if (key === "pjäser" || key === "pjaser") { inPcs = true; continue; }
    if (inPcs) {
      const t = line.split(/\s+/), k = t[0].toLowerCase();
      if (k in COL || k === "mv") {
        const lab = (t.length >= 4 ? t[1] : k === "mv" ? "MV" : "").slice(0, 3), xy = pt(t[t.length - 2], t[t.length - 1], `Pjäs "${line}"`);
        if (!xy) continue;
        if (!lab) { issues.push(`Pjäs "${line}": etikett saknas`); continue; }
        if (k !== "mv" && anim.pcs.some((p: any) => p.k === "p" && p.c === COL[k] && p.lab.toLowerCase() === lab.toLowerCase())) { issues.push(`Pjäs "${line}": etiketten ${lab} finns redan i samma färg`); continue; }
        if (k !== "mv" && goalD(xy) < 5.9) issues.push(`Pjäs "${line}": står i målgården`);
        anim.pcs.push(k === "mv" ? { id: "g" + (++n.g), k: "gk", lab, x: xy[0], y: xy[1] } : { id: "p" + (++n.p), k: "p", c: COL[k], lab, x: xy[0], y: xy[1] });
      } else if (k === "kon") { const xy = pt(t[1], t[2], `Kon "${line}"`); if (xy) anim.pcs.push({ id: "k" + (++n.k), k: "cone", x: xy[0], y: xy[1] }); }
      else if (k === "boll") {
        const r = t.slice(1).join(" ");
        if (t.length === 3 && isFinite(num(t[1])) && isFinite(num(t[2]))) { const xy = pt(t[1], t[2], `Boll "${line}"`); if (xy) anim.pcs.push({ id: "b" + (++n.b), k: "ball", x: xy[0], y: xy[1] }); }
        else { const h = byRef(r); if (!h) { issues.push(`Boll "${line}": okänd spelare`); continue; } anim.pcs.push({ id: "b" + (++n.b), k: "ball", x: h.x, y: h.y, h: h.id }); }
      } else issues.push(`Förstår inte pjäsraden "${line}"`);
      continue;
    }
    switch (key) {
      case "namn": name = val.slice(0, 80); break;
      case "plan": anim.court = /hel/i.test(val) ? "full" : "half"; break;
      case "beskrivning": data.desc = val.slice(0, 400); break;
      case "kategorier": case "kategori": data.cats = val.split(",").map((s) => s.trim()).filter((s) => CATS.includes(s)); break;
      case "nivå": case "niva": data.levels = val.split(",").map((s) => s.trim()).filter((s) => LEVS.includes(s)); break;
      case "spelare": { const m = /(\d+)\s*[-–]\s*(\d+)/.exec(val) || /(\d+)/.exec(val); if (m) { data.pmin = Math.min(60, +m[1]); data.pmax = Math.min(60, +(m[2] || m[1])); } break; }
      case "tid": { const m = /(\d+)/.exec(val); if (m) data.min = Math.min(180, +m[1]); break; }
      case "utrustning": data.equip = val.slice(0, 200); break;
      case "syfte": add("syfte", val); break;
      case "organisation": add("org", val); break;
      case "genomförande": case "genomforande": add("genomf", val); break;
      case "coachning": add("coach", val); break;
      case "variationer": case "variation": add("vari", val); break;
      case "taggar": data.tags = val.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 15); break;
      case "utkast": break;
      default: issues.push(`Förstår inte raden "${line}"`);
    }
  }
  if (!name) issues.push("Namn saknas");
  if (!anim.pcs.length) issues.push("Inga pjäser");
  if (anim.pcs.length > 40) issues.push("För många pjäser (högst 30)");
  if (!anim.steps.length) anim.steps.push({ note: "", d: 1.5, mv: [] });
  // bollarna: bara den som har boll får passa/studsa/skjuta; fri boll tas upp av den som springer dit
  const P: Record<string, number[]> = {}, B: Record<string, any> = {};
  for (const p of anim.pcs) if (p.k !== "ball") P[p.id] = [p.x, p.y];
  for (const b of anim.pcs) if (b.k === "ball") B[b.id] = b.h ? { h: b.h } : { xy: [b.x, b.y] };
  const lab = (id: string) => { const p = anim.pcs.find((q: any) => q.id === id); return p ? (p.k === "gk" ? "mv " : ["röd ", "blå ", "gul "][p.c]) + p.lab : id; };
  anim.steps.forEach((s: any, i: number) => {
    const seen = new Set<string>(), used = new Set<string>(), nB = structuredClone(B), moved = new Set<string>();
    for (const m of s.mv) {
      const kind = m.t === "pass" || m.t === "shot" ? "ball" : "move";
      if (seen.has(m.p + kind)) issues.push(`Rörelse ${i + 1}: ${lab(m.p)} har två ${kind === "ball" ? "passningar/skott" : "förflyttningar"}`);
      seen.add(m.p + kind);
      if (m.t === "pass" || m.t === "shot" || m.t === "dribble") {
        const b = Object.keys(B).find((k) => B[k].h === m.p && !used.has(k));
        if (!b) { issues.push(`Rörelse ${i + 1}: ${lab(m.p)} har ingen boll när rörelsen börjar men ska ${m.t === "pass" ? "passa" : m.t === "shot" ? "skjuta" : "studsa"}`); continue; }
        if (m.t !== "dribble") { used.add(b); nB[b] = m.t === "pass" ? { h: m.to } : { goal: 1 }; }
      }
      if (m.to && Array.isArray(m.to)) { P[m.p] = m.to; moved.add(m.p); }
    }
    for (const k in nB) { const v = nB[k]; if (!v.xy) continue; for (const id of moved) if (Math.hypot(P[id][0] - v.xy[0], P[id][1] - v.xy[1]) < 1.1) { nB[k] = { h: id }; break; } }
    Object.assign(B, nB);
  });
  return { name, data, anim, issues };
}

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
class Fail extends Error {
  code: string; http: number; detail?: string;
  constructor(code: string, http: number, detail?: string) { super(code); this.code = code; this.http = http; this.detail = detail; }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let body: any;
  try { body = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
  const { team_id, prompt, current, glossary } = body ?? {};
  if (typeof team_id !== "string" || typeof prompt !== "string" || !prompt.trim()) return json({ error: "bad_request" }, 400);
  if (!/^Bearer\s+\S+\.\S+\.\S+$/.test(req.headers.get("authorization") || "")) return json({ error: "not_signed_in" }, 401);
  if (prompt.length > 4000 || JSON.stringify(body).length > 200_000) return json({ error: "too_large" }, 400);
  if (!Deno.env.get("ANTHROPIC_API_KEY")) return json({ error: "no_key" }, 500);
  try {
    const g = await asUser(req, "ai_begin", { p_team: team_id });
    if (g?.error === "quota") return json({ error: "quota", quota: g.quota }, 429);
    if (!g?.ok) return json({ error: "not_coach" }, 403);
  } catch (e) {
    console.error(e);
    if (/ 401 /.test(String((e as Error)?.message || e))) return json({ error: "not_signed_in" }, 401);
    return json({ error: "server", detail: "Behörighetskontrollen misslyckades" }, 500);
  }
  const refund = () => asUser(req, "ai_refund", { p_team: team_id }).catch((e) => console.warn("refund failed:", e));
  const client = new Anthropic();
  const context = `KLUBBENS ORDLISTA\n${String(glossary || "(tom)").slice(0, 60000)}`;
  const ask = (current ? `AKTUELL ÖVNING I EDITORN\n${String(current).slice(0, 30000)}\n\n` : "AKTUELL ÖVNING I EDITORN\n(ingen – ny övning)\n\n") +
    `TRÄNARENS BESKRIVNING\n${prompt}`;

  async function run(content: string): Promise<{ out: any; model: string; cut: boolean }> {
    const params: any = {
      model: "claude-sonnet-5-5",
      max_tokens: 12000,
      system: [{ type: "text", text: SYSTEM }, { type: "text", text: context, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content }],
      output_config: { format: { type: "json_schema", schema: SCHEMA } },
    };
    let msg: any;
    try {
      msg = await client.beta.messages.stream({ ...params, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" }).finalMessage();
    } catch (e: any) {
      if (e?.status !== 400) throw e;
      console.warn("fallback param rejected, retrying without:", e?.message);
      msg = await client.messages.stream(params).finalMessage();
    }
    if (msg.stop_reason === "refusal") throw new Fail("refusal", 422);
    const text = (msg.content || []).filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
    let out: any;
    try { out = JSON.parse(text); } catch { throw new Fail("bad_output", 502, text.slice(0, 500)); }
    if (typeof out?.source !== "string") throw new Fail("bad_output", 502, text.slice(0, 500));
    return { out, model: msg.model, cut: msg.stop_reason === "max_tokens" };
  }

  try {
    const t0 = Date.now();
    let r = await run(ask), ex = parse(r.out.source);
    const first = ex.issues.length;
    if (ex.issues.length && !r.cut && Date.now() - t0 < 70_000) {
      try {
        const fix = await run(`${ask}\n\nDITT FÖRSLAG (behöver rättas)\n${r.out.source}\n\nKONTROLLEN HITTADE DESSA FEL\n- ${ex.issues.slice(0, 15).join("\n- ")}\n\n` +
          `Rätta felen och returnera hela övningen igen (samma mode). Ändra inget annat än det som behövs. Nämn inte kontrollen i summary.`);
        const ex2 = parse(fix.out.source);
        if (ex2.issues.length < ex.issues.length) { r = fix; ex = ex2; }
      } catch (e) { console.warn("repair failed:", e); }
    }
    console.log(JSON.stringify({ ms: Date.now() - t0, issues_first: first, issues_left: ex.issues.length }));
    if (!ex.anim.pcs.length && !ex.name) throw new Fail("bad_output", 502, r.out.source.slice(0, 300));
    let summary = r.out.summary || "";
    if (r.cut) summary += " (svaret blev avklippt)";
    if (ex.issues.length) summary += ` Att se över: ${ex.issues.slice(0, 3).join("; ")}${ex.issues.length > 3 ? ` (+${ex.issues.length - 3} till)` : ""}.`;
    return json({ mode: r.out.mode, summary, exercise: { name: ex.name, data: ex.data, anim: ex.anim }, issues: ex.issues, model: r.model });
  } catch (e: any) {
    await refund();
    if (e instanceof Fail) return json({ error: e.code, ...(e.detail ? { detail: e.detail } : {}) }, e.http);
    console.error(e);
    const st = e?.status;
    if (st === 401) return json({ error: "bad_key" }, 500);
    if (st === 429 || st === 529) return json({ error: "busy" }, 503);
    return json({ error: "server", detail: String(e?.message || e).slice(0, 300) }, 500);
  }
});
