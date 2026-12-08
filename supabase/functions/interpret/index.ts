// Kviberg Playbook – tolkar en fritextbeskrivning till kombinationens textformat.
// Bara inloggade tränare (kontrolleras med ai_begin, som också räknar föreningens månadskvot).
// Nyckeln ligger i ANTHROPIC_API_KEY (Edge Function secret).
// knowledge.ts = handbollskunskap (från research-rapporten), validate.ts = regelkontroll av svaret.
import Anthropic from "npm:@anthropic-ai/sdk";
import { KNOWLEDGE } from "./knowledge.ts";
import { check } from "./validate.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const SYSTEM = `Du hjälper en handbollstränare att skriva kombinationer (klubbens ord för taktiker/anfallsrörelser) för lagets playbook. Kalla dem alltid "kombination", aldrig "taktik".
Du får en beskrivning på svenska (ofta slarvig, med klubbens egna ord) och svarar med kombinationen i ett strikt textformat som editorn läser och animerar. Kombinationen ska se ut som riktig handboll: rätt avstånd, rimligt tempo och ett försvar som reagerar som på riktigt (målvakten flyttas automatiskt av appen).

PLANEN (halvplan, rutnät 1×1 m)
- Kolumner A–T (vänster→höger sett från anfallarna mot mål), rader 1–15 (rad 1 vid mållinjen, 15 längst ut). Rutans mitt: kolumn A = 0,5 m … T = 19,5 m från vänster sidlinje; rad r = r−0,5 m från mållinjen.
- Målet: stolparna står mitt i kolumn I och mitt i kolumn L (3 m mellan). Mitten av målet = gränsen mellan J och K. Vänster stolpe (sett från anfallet) = I1, höger stolpe = L1.
- Avstånd till målet räknas som 6 m-linjen ritas: kvartscirklar runt stolparna + rakt stycke mellan dem. För en ruta: dx = hur långt utanför I–L-bredden (0 om kolumn I–L), dy = rad−0,5; avstånd = √(dx²+dy²).
- MÅLGÅRDEN (innanför 6 m): D1–D3, E1–E4, F1–F5, G1–N6 (rad 1–6 i kolumn G–N), O1–O5, P1–P4, Q1–Q3. Kolumn A–C och R–T har ingen målgård.
  Ingen utespelare – varken anfallare eller försvarare – får stå eller springa i målgården; bara GK. Undantag: en skytt som hoppar från utanför får landa där efter skottet.
  Första ruta utanför 6 m per kolumn: A1 B1 C1 D4 E5 F6 G7 H7 I7 J7 K7 L7 M7 N7 O6 P5 Q4 R1 S1 T1. Där står LP och försvarets 6 m-linje (±1 rad).
- 9 m-linjen (frikastlinjen), första ruta utanför per kolumn: A5 B7 C8 D8 E9 F9 G10 H10 I10 J10 K10 L10 M10 N10 O9 P9 Q8 R8 S7 T5.
- Zoner (klubbens zonlinjer 1-2-3-2-1 som strålar ut från 6 m-linjen; M = målgård). Rad för rad, kolumn A–T:
   1 111MMMMMMMMMMMMMM111
   2 111MMMMMMMMMMMMMM111
   3 111MMMMMMMMMMMMMM111
   4 1111MMMMMMMMMMMM1111
   5 11122MMMMMMMMMM22111
   6 111222MMMMMMMM222111
   7 11222222333322222211
   8 12222222333322222221
   9 22222223333332222222
  10 22222223333332222222
  11 22222223333332222222
  12 22222223333332222222
  13 22222223333332222222
  14 22222233333333222222
  15 22222233333333222222
  Zon 1 = kanthörnen (kantspelarnas yta), zon 2 = backarnas/niornas yta på var sida, zon 3 = mitten framför mål.

POSITIONER
- Anfall (internationella förkortningar – använd ALLTID dessa): LW (vänstersexa/vänsterkant), LB (vänsternia/vänsterback), CB (mittnia/mittback), RB (högernia/högerback), RW (högersexa/högerkant), LP (mittsexa/linjespelare).
  Tränaren kan skriva de gamla svenska namnen: VK=LW, VB=LB, MB=CB, HB=RB, HK=RW, LS=LP, MV=GK. Översätt alltid till de internationella.
  Normal start: LW A1, LB C10, CB J11, RB R10, RW T1, LP K8.
- Försvar: V1 V2 V3 H3 H2 H1 (vänster→höger sett från anfallet, V1 står mot LW, H1 mot RW), GK målvakt. Detta är klubbens namnsystem – följ det även om andra källor numrerar tvärtom.
  6-0: V1 C5, V2 F6, V3 I7, H3 L7, H2 O6, H1 R5, GK K1.  5-1: V3 J7, H3 K9 (spets).  3-2-1: V1 C5, V2 F9, V3 J7, H3 K12, H2 O9, H1 R5.  4-2: V2 G7, V3 H10, H3 M10, H2 N7.

TEXTFORMATET (en sak per rad, tider i sekunder med punkt som decimaltecken)
namn <kombinationens klassiska namn (huvudnamn)>
callsign <lagets interna smeknamn – valfritt; behåll det som finns vid ändringar>
typ anfall|försvar
sida höger                                            (bara om kombinationen är ritad med start höger; behåll raden om den finns)
system 6-0|5-1|3-2-1|4-2
taggar <kommaseparerade>
beskrivning <en eller två meningar>
utkast ja                                             (finns raden – behåll den)
roll <POS>: <spelarens uppgift i en mening>          (en rad per position i VÅRT lag: anfall=LW..LP, försvar=V1..GK)
start <POS> <RUTA>, <POS> <RUTA>, … boll <POS>       (alla 13 spelare; vid utvisning lämnas den utvisade bort)
## <tid> <kommentar för rörelsen>                     (rörelsemarkör; första på 0)
<POS> spring <RUTA> <a>-<b> [via <RUTA>]
<POS> studs <RUTA> <a>-<b> [via <RUTA>]               (bara den som har bollen)
<POS> fint <RUTA> vänster|höger <a>-<b> [via <RUTA>]  (löpning med en finta åt sidan)
<POS> spärr på <POS> sida <GRADER> <a>-<b> [via <RUTA>]   (gå fram och spärra motspelaren på vald sida; appen placerar spärren intill försvararen och följer med om försvararen flyttar sig. GRADER runt försvararen: 0 = baksidan (mellan försvararen och mål), 90 = höger, 180 = framsidan, 270 = vänster; 45-steg går bra, t.ex. 135. Skriv INTE in en ruta för spärrar.)
<POS> markera <POS> <a>-<b>                           (försvarare/anfallare följer och skuggar målspelaren hela tiden a–b)
<POS> pass <POS> @<t> [flyg <sek>]                     (bollhållaren passar vid tiden t; flygtid normalt 0.4)
<POS> skott @<t>
<POS> hemgång                                        (anfallare som springer hem när skottet går; ingen tid)
avslut "<namn>" [när "<läsning>"]                  (startar ett alternativt avslut – se ALTERNATIVA AVSLUT)

FORMATREGLER (svaret kontrolleras automatiskt mot dessa – fel skickas tillbaka till dig)
- Tiderna är fria: flera spelare rör sig samtidigt och kan starta förskjutet.
- Samma spelare får inte ha två rörelser (spring/studs/fint/spärr/markera) som överlappar i tid.
- Bara den som har bollen vid tiden t får passa, studsa eller skjuta. Mottagaren har bollen först vid t + flyg; nästa pass/skott tidigast då. En passning kan gå mitt under mottagarens löpning (”i fart”).
- Tempo (gräns): en förflyttning på s meter kräver minst s/8 + 0.2 sekunder (studs: s/7 + 0.2) – det är elitspelares maxfart. Använd normalt tempona under HANDBOLLSKUNSKAP (t.ex. 4 m stöt ≈ 1.0–1.3 s), aldrig snabbare än gränsen.
- Passningens flygtid ≥ avståndet/24 m/s: normalt 0.35–0.5 s för 4–8 m, 0.6–0.8 s för 12–15 m.
- Bollhållaren: högst 3 sekunder utan att studsa, högst ca 6 m förflyttning med bollen utan studs (3 steg), och bara en studsserie per bollinnehav (ingen dubbelstuds).
- "via" ger en böjd väg (kurvan går genom via-rutan). Använd det när spelaren ska runda någon, gå i båge eller runt målgården.
- Rörelsemarkörerna delar upp kombinationen i begripliga rörelser för spelarna (normalt 3–5). Varje klipp hör till den rörelse där det startar. Tränaren kallar delarna "rörelse 1", "rörelse 2" … (förr "steg").
- Målvakten (GK) flyttas automatiskt av appen efter bollen – skriv inga spring/studs/fint/spärr/markera för GK.
- Hemgång (anfallarnas löpning hem efter avslutet): skriv "<POS> hemgång" (utan tid) för varje anfallare som ska springa hem – appen startar löpningen när skottet går. Normalt båda kanterna + den nia som står längst ut och inte sköt (balansspelaren). Skriver du ingen hemgångsrad lägger appen in det normala valet; "hemgång ingen" = ingen springer hem. Vid ändringar: behåll befintliga hemgångsrader om tränaren inte ber om annat.
- Skriv beskrivning, kommentarer och rolltexter på enkel svenska, riktade till spelarna. Skriv ALDRIG rutnamn (som F9, A4 eller B8) i dessa texter – beskriv platsen med zonerna och linjerna i stället, t.ex. ”får bollen i zon 2 vid niometerslinjen och springer in mot avslut i zon 3”, ”går in mot sexmeterslinjen i zon 3”, ”står kvar i hörnet i zon 1”. Säg vänster/höger sida när det behövs. Rutnamn används bara i start- och rörelseraderna. Appen markerar zonerna på planen.
- ALTERNATIVA AVSLUT: en kombination kan förgrena sig i 2–4 avslut (”läsningar”) från EN rörelse. Allt före förgreningen skrivs först som vanligt (stammen, gemensam för alla avslut). Sedan kommer ett block per avslut: raden avslut "<kort namn>" när "<läsning>" följd av avslutets rörelsemarkörer och rader. Varje avslut börjar med en rörelsemarkör på förgreningstiden (samma tid i alla avslut) och inget i ett avslut får börja före den tiden; inget i stammen får börja efter den. Varje avslut ska sluta med ett skott och är en komplett fortsättning av stammen (samma regler: bollkedja, tempo, försvarets reaktion). Namnet är kort och säger vad som händer (”LP inne”, ”Skott LB”, ”Kant höger”). Läsningen säger NÄR spelarna väljer avslutet, utifrån försvarets reaktion (”V3 kliver ut mot CB”, ”H2 backar”) – med zoner/linjer, aldrig rutnamn. Hemgångsrader skrivs i stammen (de gäller alla avslut). Gör avslut bara när tränaren ber om det (”alternativa avslut”, ”läsningar”, ”om försvaret …”, ”ge tre avslut”). Vid ändringar: behåll befintliga avslut och deras namn om tränaren inte ber om annat.
- Använd klubbens ordlista nedan för vad deras ord betyder. Om användaren refererar till en befintlig kombination ("som jugge men åt vänster") – utgå från den mallen.

${KNOWLEDGE}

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

// Anropar en RPC som den inloggade tränaren (användarens JWT skickas vidare), så att auth.uid() gäller i databasen.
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
  const { team_id, prompt, current, templates, glossary } = body ?? {};
  if (typeof team_id !== "string" || typeof prompt !== "string" || !prompt.trim()) return json({ error: "bad_request" }, 400);
  if (!/^Bearer\s+\S+\.\S+\.\S+$/.test(req.headers.get("authorization") || "")) return json({ error: "not_signed_in" }, 401);
  if (prompt.length > 4000 || JSON.stringify(body).length > 300_000) return json({ error: "too_large" }, 400);

  if (!Deno.env.get("ANTHROPIC_API_KEY")) return json({ error: "no_key" }, 500);
  try {
    const g = await asUser(req, "ai_begin", { p_team: team_id });
    if (g?.error === "quota") return json({ error: "quota", quota: g.quota }, 429);
    if (!g?.ok) return json({ error: "not_coach" }, 403);
  } catch (e) {
    console.error(e);
    const m = String((e as Error)?.message || e);
    if (/ 401 /.test(m)) return json({ error: "not_signed_in" }, 401);
    return json({ error: "server", detail: "Behörighetskontrollen misslyckades" }, 500);
  }
  const refund = () => asUser(req, "ai_refund", { p_team: team_id }).catch((e) => console.warn("refund failed:", e));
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

  // Ett anrop till Claude; systemprompten + ordlista/mallar cachas mellan anropen.
  async function run(content: string): Promise<{ out: any; model: string; cut: boolean }> {
    const params: any = {
      model: "claude-sonnet-5-5",
      max_tokens: 16000,
      system: [
        { type: "text", text: SYSTEM },
        { type: "text", text: context, cache_control: { type: "ephemeral" } },
      ],
      messages: [{ role: "user", content }],
      output_config: { format: { type: "json_schema", schema: SCHEMA } },
    };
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
    if (msg.stop_reason === "refusal") throw new Fail("refusal", 422);
    const text = (msg.content || []).filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
    let out: any;
    try { out = JSON.parse(text); } catch { throw new Fail("bad_output", 502, text.slice(0, 500)); }
    if (typeof out?.source !== "string") throw new Fail("bad_output", 502, text.slice(0, 500));
    return { out, model: msg.model, cut: msg.stop_reason === "max_tokens" };
  }

  try {
    const t0 = Date.now();
    // Nya kombinationer kontrolleras också för realism (försvaret ska reagera); ändringar bara mot reglerna,
    // så att en ändring inte tvingar fram rörelser tränaren inte bett om.
    const checkOut = (o: any) => check(o.source, { quality: o.mode === "new" });
    let r = await run(ask);
    let issues = checkOut(r.out);
    const first = issues.length;
    // Regelkontroll: hittas fel får Claude en chans att rätta (om det finns tid kvar före funktionens tidsgräns).
    if (issues.length && !r.cut && Date.now() - t0 < 60_000) {
      try {
        const fix = await run(
          `${ask}\n\nDITT FÖRSLAG (behöver rättas)\n${r.out.source}\n\n` +
          `KONTROLLEN HITTADE DESSA FEL\n- ${issues.slice(0, 15).join("\n- ")}\n\n` +
          `Rätta felen och returnera hela kombinationen igen (samma mode). Ändra inget annat än det som behövs för att rätta felen. Nämn inte kontrollen i summary.`,
        );
        const issues2 = checkOut(fix.out);
        if (issues2.length < issues.length) { r = fix; issues = issues2; }
      } catch (e) {
        console.warn("repair failed:", e);
      }
    }
    console.log(JSON.stringify({ ms: Date.now() - t0, issues_first: first, issues_left: issues.length }));
    const out = r.out;
    if (r.cut) out.summary = (out.summary || "") + " (svaret blev avklippt)";
    if (issues.length) out.summary = (out.summary || "") + ` Att se över: ${issues.slice(0, 3).join("; ")}${issues.length > 3 ? ` (+${issues.length - 3} till)` : ""}.`;
    return json({ ...out, issues, model: r.model });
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
