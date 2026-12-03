// Kviberg Playbook – tolkar en fritextbeskrivning till kombinationens textformat.
// Bara admin (PIN kontrolleras via pin_role). Nyckeln ligger i ANTHROPIC_API_KEY (Edge Function secret).
import Anthropic from "npm:@anthropic-ai/sdk";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const SYSTEM = `Du hjälper tränaren i Kvibergs Handbollsklubb att skriva kombinationer (klubbens ord för taktiker/anfallsrörelser) för lagets playbook. Kalla dem alltid "kombination", aldrig "taktik".
Du får en beskrivning på svenska (ofta slarvig, med klubbens egna ord) och svarar med kombinationen i ett strikt textformat som editorn läser.

PLANEN
- Halvplan i ett rutnät om 1×1 m: kolumner A–T (vänster→höger sett från anfallarna mot mål), rader 1–15 (rad 1 vid mållinjen, 15 längst ut).
- Målet ligger mitt på mållinjen mellan kolumn I och L (målburen ungefär J1–K1). 6-metersområdet (målgården) är ungefär rutorna inom 6 m från målet, t.ex. D1–D2, F1–F5, J1–J6, O1–O5, Q1–Q2. Kolumn A–C och R–T ligger utanför (kanterna står ofta i A1 och T1). Ingen utespelare får stå i målgården – lägg dem precis utanför.
- 9-metersstrecket går ungefär genom A4, E9, J10, P9, T4.
- Anfall (internationella förkortningar – använd ALLTID dessa): LW (vänstersexa/vänsterkant), LB (vänsternia/vänsterback), CB (mittnia/mittback), RB (högernia/högerback), RW (högersexa/högerkant), LP (mittsexa/linjespelare).
  Tränaren kan skriva de gamla svenska namnen: VK=LW, VB=LB, MB=CB, HB=RB, HK=RW, LS=LP, MV=GK. Översätt alltid till de internationella.
  Normal start: LW A1, LB C10, CB J11, RB R10, RW T1, LP K8.
- Försvar: V1 V2 V3 H3 H2 H1 (vänster→höger sett från anfallet, V1 står mot LW), GK målvakt.
  6-0: V1 C5, V2 F6, V3 I7, H3 L7, H2 O6, H1 R5, GK K1.  5-1: V3 J7, H3 K9.  3-2-1: V1 C5, V2 F9, V3 J7, H3 K12, H2 O9, H1 R5.  4-2: V2 G7, V3 H10, H3 M10, H2 N7.

TEXTFORMATET (en sak per rad, tider i sekunder med punkt som decimaltecken)
namn <kombinationens klassiska namn (huvudnamn)>
callsign <lagets interna smeknamn – valfritt; behåll det som finns vid ändringar>
typ anfall|försvar
sida höger                                            (bara om kombinationen är ritad med start höger; behåll raden om den finns)
system 6-0|5-1|3-2-1|4-2
taggar <kommaseparerade>
beskrivning <en eller två meningar>
roll <POS>: <spelarens uppgift i en mening>          (en rad per position i VÅRT lag: anfall=LW..LP, försvar=V1..GK)
start <POS> <RUTA>, <POS> <RUTA>, … boll <POS>       (alla 13 spelare)
## <tid> <kommentar för steget>                       (stegmarkör; första på 0)
<POS> spring <RUTA> <a>-<b> [via <RUTA>]
<POS> studs <RUTA> <a>-<b> [via <RUTA>]               (bara den som har bollen)
<POS> fint <RUTA> vänster|höger <a>-<b> [via <RUTA>]  (löpning med en finta åt sidan)
<POS> spärr <RUTA> på <POS> <a>-<b> [via <RUTA>]      (gå till rutan och spärra motspelaren)
<POS> markera <POS> <a>-<b>                           (försvarare/anfallare följer och skuggar målspelaren hela tiden a–b)
<POS> pass <POS> @<t> [flyg <sek>]                     (bollhållaren passar vid tiden t; flygtid normalt 0.4)
<POS> skott @<t>

REGLER
- Tiderna är fria: flera spelare rör sig samtidigt och kan starta förskjutet. En normal löpning på 3–5 m tar 0.8–1.5 s, studs 1–2 s.
- Samma spelare får inte ha två rörelser (spring/studs/fint/spärr/markera) som överlappar i tid.
- Bara den som har bollen vid tiden t får passa, studsa eller skjuta. En passning kan gå mitt under mottagarens löpning (”i fart”).
- "via" ger en böjd väg (kurvan går genom via-rutan). Använd det när spelaren ska runda någon eller gå i båge.
- Stegmarkörerna delar upp rörelsen i begripliga moment för spelarna (normalt 3–5 steg). Varje rörelse hör till det steg där den startar.
- Motståndarna ska reagera realistiskt (kliva ut mot bollhållaren, glida i sidled, backa) men håll det enkelt.
- Skriv kommentarer och rolltexter på enkel svenska, riktade till spelarna.
- Använd klubbens ordlista nedan för vad deras ord betyder. Om användaren refererar till en befintlig kombination ("som jugge men åt vänster") – utgå från den mallen.

LÄGE
- Om det finns en aktuell kombination och beskrivningen är en ändring ("gör pausen längre", "låt LP spärra V2 istället") → mode "edit": returnera HELA den ändrade kombinationen; behåll allt som inte ska ändras exakt som det var.
- Om beskrivningen är en ny rörelse → mode "new".
- summary: en kort mening på svenska om vad du gjorde, och nämn osäkerheter eller antaganden.
- source: hela kombinationen i textformatet ovan, inget annat (ingen markdown, inga kodblock).`;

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

async function pinRole(pin: string): Promise<string | null> {
  const url = Deno.env.get("SUPABASE_URL")!;
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const r = await fetch(`${url}/rest/v1/rpc/pin_role`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ pin }),
  });
  if (!r.ok) throw new Error("pin_check_failed " + r.status + " " + (await r.text()));
  return await r.json();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let body: any;
  try { body = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
  const { pin, prompt, current, templates, glossary } = body ?? {};
  if (typeof pin !== "string" || typeof prompt !== "string" || !prompt.trim()) return json({ error: "bad_request" }, 400);
  if (prompt.length > 4000 || JSON.stringify(body).length > 300_000) return json({ error: "too_large" }, 400);

  try {
    if ((await pinRole(pin)) !== "admin") return json({ error: "not_admin" }, 403);
  } catch (e) {
    console.error(e);
    return json({ error: "server", detail: "PIN-kontrollen misslyckades" }, 500);
  }

  if (!Deno.env.get("ANTHROPIC_API_KEY")) return json({ error: "no_key" }, 500);
  const client = new Anthropic();

  const tpl = Array.isArray(templates)
    ? templates.slice(0, 40).map((t: any) => `### Mall: ${String(t.name)}\n${String(t.source)}`).join("\n\n")
    : "";
  const context =
    `KLUBBENS ORDLISTA\n${String(glossary || "(tom)")}\n\n` +
    `BEFINTLIGA KOMBINATIONER (mallar)\n${tpl || "(inga)"}`;
  const ask =
    (current ? `AKTUELL KOMBINATION I EDITORN\n${String(current)}\n\n` : "AKTUELL KOMBINATION I EDITORN\n(ingen – ny kombination)\n\n") +
    `TRÄNARENS BESKRIVNING\n${prompt}`;

  const params: any = {
    model: "claude-sonnet-5-5",
    max_tokens: 16000,
    system: [
      { type: "text", text: SYSTEM },
      { type: "text", text: context, cache_control: { type: "ephemeral" } },
    ],
    messages: [{ role: "user", content: ask }],
    output_config: { format: { type: "json_schema", schema: SCHEMA } },
  };

  try {
    let msg: any;
    try {
      // Serversidig fallback: om modellen avböjer körs samma anrop om på en annan modell.
      msg = await client.beta.messages
        .stream({ ...params, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" })
        .finalMessage();
    } catch (e: any) {
      if (e?.status !== 400) throw e;
      console.warn("fallback param rejected, retrying without:", e?.message);
      msg = await client.messages.stream(params).finalMessage();
    }
    if (msg.stop_reason === "refusal") return json({ error: "refusal" }, 422);
    const text = (msg.content || []).filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
    let out: any;
    try { out = JSON.parse(text); } catch { return json({ error: "bad_output", detail: text.slice(0, 500) }, 502); }
    if (msg.stop_reason === "max_tokens") out.summary = (out.summary || "") + " (svaret blev avklippt)";
    return json({ ...out, model: msg.model });
  } catch (e: any) {
    console.error(e);
    const st = e?.status;
    if (st === 401) return json({ error: "bad_key" }, 500);
    if (st === 429 || st === 529) return json({ error: "busy" }, 503);
    return json({ error: "server", detail: String(e?.message || e).slice(0, 300) }, 500);
  }
});
