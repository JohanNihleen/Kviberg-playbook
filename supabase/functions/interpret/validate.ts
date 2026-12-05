// Kontroll av kombinationens textformat: samma regler som editorn (fromText/prep i index.html)
// plus handbollsregler som AI:n lätt missar (målgården, 3 steg, 3 sekunder, dubbelstuds, orimligt tempo).
// check(source) returnerar en lista med fel på svenska – tom lista = ok.

const COLS = "ABCDEFGHIJKLMNOPQRST";
const ATT = ["LW", "LB", "CB", "RB", "RW", "LP"];
const DEF = ["V1", "V2", "V3", "H3", "H2", "H1", "GK"];
const ALLP = [...ATT, ...DEF];
const MOVES = ["run", "feint", "dribble", "screen", "mark"];
const VERBS: Record<string, string> = {
  spring: "run", springa: "run", springer: "run", "löp": "run", "löpning": "run", run: "run",
  studs: "dribble", studsa: "dribble", studsar: "dribble", dribbla: "dribble",
  fint: "feint", finta: "feint", fintar: "feint",
  "spärr": "screen", "spärra": "screen", "spärrar": "screen",
  markera: "mark", markerar: "mark",
  pass: "pass", passa: "pass", passar: "pass", passning: "pass",
  skott: "shot", skjut: "shot", skjuter: "shot",
  "hemgång": "home", hem: "home",
};
const LIMITS = {
  // snabbaste rimliga tid för en förflyttning: sträcka / marschfart + startsträcka (elit: 5 m ≈ 1.0 s, 10 m ≈ 1.8 s, 20 m ≈ 3.2 s)
  runSpeed: 8, // m/s – elitens toppfart är 8–9 m/s, så snittet över en löpning kan inte vara högre
  dribbleSpeed: 7, // m/s med studs
  startup: 0.2, // s
  passSpeed: 24, // m/s – snabbare än så blir passningen orealistisk (skott ≈ 22–25 m/s på elitnivå)
  holdNoDribble: 3.0, // s – 3-sekundersregeln
  stepsDist: 6.0, // m utan studs med bollen ≈ nollsteg + 3 steg
};

type P = [number, number];
type Clip = { p: string; t: string; s: number; d: number; fly: number; to?: string; on?: string; via?: string; side?: string; ang?: number; line: number };

const isCell = (s: string) => /^[A-T](1[0-5]|[1-9])$/.test(s);
const xy = (c: string): P => [COLS.indexOf(c[0]) + 0.5, +c.slice(1) - 0.5];
const NUM = (s?: string) => { const v = parseFloat(String(s ?? "").replace(",", ".")); return isFinite(v) ? v : null; };
const r1 = (v: number) => String(Math.round(v * 10) / 10);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: P, b: P, u: number): P => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
const ease = (u: number) => { u = clamp(u, 0, 1); return u < 0.5 ? 2 * u * u : 1 - ((-2 * u + 2) ** 2) / 2; };
const side = (id: string) => (ATT.includes(id) ? "A" : "D");

/** Avstånd (m) till målet mätt som 6 m-linjen mäts: kvartscirklar runt stolparna (x 8.5 och 11.5) + raka biten mellan. */
export const areaDist = (p: P) => Math.hypot(p[0] - clamp(p[0], 8.5, 11.5), Math.max(p[1], 0));
const inArea = (p: P, lim = 6) => areaDist(p) < lim;
/** Första ruta utanför målgården i samma kolumn. */
const outside = (c: string) => { for (let r = 1; r <= 15; r++) if (!inArea(xy(c[0] + r))) return c[0] + r; return c; };

function bez(A: P, V: P | null, B: P, u: number): P {
  if (!V) return lerp(A, B, u);
  const C: P = [2 * V[0] - (A[0] + B[0]) / 2, 2 * V[1] - (A[1] + B[1]) / 2], m = 1 - u;
  return [m * m * A[0] + 2 * m * u * C[0] + u * u * B[0], m * m * A[1] + 2 * m * u * C[1] + u * u * B[1]];
}
function clipPt(c: Clip, A: P, B: P, u: number): P {
  let q = bez(A, c.via ? xy(c.via) : null, B, u);
  if (c.t === "feint") {
    const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1, o = Math.sin(Math.PI * 2 * u) * 0.75 * (c.side === "L" ? -1 : 1);
    q = [q[0] - (dy / L) * o, q[1] + (dx / L) * o];
  }
  return q;
}
function pushOut(p: P): P {
  const px = clamp(p[0], 8.5, 11.5);
  let dx = p[0] - px, dy = Math.max(p[1], 0);
  const d = Math.hypot(dx, dy);
  if (d >= 6.1) return p;
  if (d < 1e-6) { dx = 0; dy = 1; }
  const L = Math.hypot(dx, dy);
  return [px + (dx / L) * 6.15, (dy / L) * 6.15];
}
function guard(tg: P): P { const dx = 10 - tg[0], dy = -tg[1], L = Math.hypot(dx, dy) || 1; return pushOut([tg[0] + (dx / L) * 1.1, tg[1] + (dy / L) * 1.1]); }

/** quality: extra krav för nya kombinationer (försvaret ska reagera på passningarna). */
/** Alternativa avslut: raden `avslut "Namn" [när "läsning"]` startar ett avslut. Allt före första avslutet är stammen
 *  (gemensam). Varje avslut kontrolleras som en hel kombination: stammen + avslutets rader (radnumren behålls). */
export function check(src: string, opts: { quality?: boolean } = {}): string[] {
  const lines = String(src || "").replace(/\r/g, "").split("\n");
  const heads = lines.map((l, i) => (/^avslut\b/i.test(l.trim()) ? i : -1)).filter((i) => i >= 0);
  if (!heads.length) return checkOne(src, opts);
  const errs: string[] = [];
  if (heads.length === 1) errs.push(`Rad ${heads[0] + 1}: bara ett avslut – skriv minst två avslut, eller ta bort raden "avslut"`);
  if (heads.length > 4) errs.push(`Högst 4 avslut (du skrev ${heads.length})`);
  const timeOf = (l: string) => {
    const t = l.trim();
    let m = /^#+\s*@?(\d+(?:[.,]\d+)?)/.exec(t); if (m) return NUM(m[1]);
    if (!/^(LW|LB|CB|RB|RW|LP|GK|[VH][123])\s/i.test(t)) return null;
    m = /\s@?(\d+(?:[.,]\d+)?)\s*-\s*\d/.exec(t) || /\s@(\d+(?:[.,]\d+)?)/.exec(t); return m ? NUM(m[1]) : null;
  };
  const names: string[] = [];
  const firsts: number[] = [];
  heads.forEach((h, k) => {
    const end = k + 1 < heads.length ? heads[k + 1] : lines.length;
    const body = lines.slice(h + 1, end).filter((l) => !/hemgång/i.test(l));
    const mk = body.filter((l) => l.trim().startsWith("#")).map(timeOf).filter((v): v is number => v != null);
    const ts = mk.length ? mk : body.map(timeOf).filter((v): v is number => v != null);
    if (ts.length) firsts.push(Math.min(...ts));
    names.push((/^avslut\s+"?([^"]*)"?/i.exec(lines[h].trim()) || [])[1] || `Avslut ${k + 1}`);
  });
  const at = firsts.length ? Math.min(...firsts) : Infinity;
  lines.slice(0, heads[0]).forEach((l, i) => { const v = timeOf(l); if (v != null && !/^start\b/i.test(l.trim()) && v >= at - 1e-3) errs.push(`Rad ${i + 1}: stammen (före första avslutet) har en händelse vid ${r1(v)} s, efter förgreningen vid ${r1(at)} s – flytta raden in i avsluten`); });
  heads.forEach((h, k) => {
    const end = k + 1 < heads.length ? heads[k + 1] : lines.length;
    lines.slice(h + 1, end).forEach((l, j) => { const v = timeOf(l); if (v != null && v < at - 1e-3) errs.push(`Rad ${h + j + 2}: i avslut "${names[k]}" börjar något vid ${r1(v)} s, före förgreningen vid ${r1(at)} s`); });
    if (!/^typ\s+f/im.test(src) && !lines.slice(h + 1, end).some((l) => /\b(skott|skjut|skjuter)\b/i.test(l))) errs.push(`Avslut "${names[k]}" slutar utan skott – varje avslut ska avslutas med ett skott`);
    const sub = lines.map((l, i) => (i < heads[0] || (i > h && i < end) ? l : ""));
    for (const e of checkOne(sub.join("\n"), opts)) errs.push(`Avslut "${names[k]}": ${e}`);
  });
  return [...new Set(errs)];
}

function checkOne(src: string, opts: { quality?: boolean } = {}): string[] {
  const errs: string[] = [];
  const start: Record<string, string> = {};
  let ball0: string | null = null, hadStart = false;
  const clips: Clip[] = [];

  String(src || "").replace(/\r/g, "").split("\n").forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith("//")) return;
    const E = (m: string) => { errs.push(`Rad ${i + 1} ”${line.slice(0, 50)}”: ${m}`); };
    if (line.startsWith("#")) { if (!/^#+\s*@?\d+(?:[.,]\d+)?/.test(line)) E('rörelsemarkören behöver en tid, t.ex. "## 1.5 Kommentar"'); return; }
    const sp = line.search(/\s/), kw = (sp < 0 ? line : line.slice(0, sp)).toLowerCase().replace(/:$/, ""), rest = sp < 0 ? "" : line.slice(sp + 1).trim();
    if (["namn", "callsign", "call-sign", "call", "anrop", "sida", "typ", "system", "taggar", "beskrivning", "utkast", "hemgång"].includes(kw)) return;
    if (kw === "roll") { const m = /^([A-Za-z0-9]{2})\s*:?/.exec(rest); if (!m || !ALLP.includes(m[1].toUpperCase())) E("okänd position i roll"); return; }
    if (kw === "start") {
      hadStart = true;
      const tk = rest.replace(/[,;]/g, " ").split(/\s+/).filter(Boolean);
      for (let j = 0; j < tk.length; j++) {
        const a = tk[j].toUpperCase();
        if (a === "BOLL" || a === "BOLLEN") { const b = (tk[j + 1] || "").toUpperCase(); if (ALLP.includes(b)) ball0 = b; else E('"boll" ska följas av en position'); j++; continue; }
        if (ALLP.includes(a)) { const c = (tk[j + 1] || "").toUpperCase(); if (isCell(c)) { start[a] = c; j++; } else E(a + " saknar ruta i start"); continue; }
        E(`förstod inte "${tk[j]}" i start`);
      }
      return;
    }
    const tk = line.split(/\s+/), p = tk[0].toUpperCase().replace(/:$/, "");
    if (!ALLP.includes(p)) { E("raden ska börja med ett nyckelord eller en position"); return; }
    const ty = VERBS[(tk[1] || "").toLowerCase()];
    if (!ty) { E(`okänd handling "${tk[1] || ""}"`); return; }
    if (ty === "home") {
      // hemgång har ingen egen tid – appen lägger den vid skottet
      if (!ATT.includes(p)) E("hemgång gäller bara anfallare (LW LB CB RB RW LP)");
      for (const w of tk.slice(2)) if (!isCell(w.toUpperCase()) && !/^\d+(?:[.,]\d+)?s?$/.test(w)) { E(`förstod inte "${w}" – skriv bara t.ex. "LW hemgång"`); break; }
      return;
    }
    const c: Clip = { p, t: ty, s: 0, d: 0, fly: 0.4, line: i + 1 };
    let range: number[] | null = null, at: number | null = null, hasFly = false;
    for (let j = 2; j < tk.length; j++) {
      const w = tk[j].replace(/[,;]$/, ""), W = w.toUpperCase(), lw = w.toLowerCase();
      let m: RegExpExecArray | null;
      if (lw === "via") { const v = (tk[++j] || "").toUpperCase().replace(/[,;]$/, ""); if (isCell(v)) { c.via = v; continue; } E('"via" ska följas av en ruta'); return; }
      if (lw === "på") { const v = (tk[++j] || "").toUpperCase(); if (ALLP.includes(v)) { c.on = v; continue; } E('"på" ska följas av en position'); return; }
      if (lw === "sida" && ty === "screen") { const v = (tk[++j] || "").toLowerCase().replace(/[,;°]$/, ""); const W2: Record<string, number> = { bak: 0, baksidan: 0, höger: 90, fram: 180, framsidan: 180, vänster: 270 }; const a = v in W2 ? W2[v] : NUM(v); if (a != null && isFinite(a)) { c.ang = ((Math.round(a) % 360) + 360) % 360; continue; } E('"sida" ska följas av grader (0 = mot mål/baksidan, 90 = höger, 180 = framsidan, 270 = vänster)'); return; }
      if (lw === "flyg") { const f = NUM(tk[++j]); if (f != null) { c.fly = f; hasFly = true; } continue; }
      if (lw === "vänster") { c.side = "L"; continue; }
      if (lw === "höger") { c.side = "R"; continue; }
      if (lw === "@") { at = NUM(tk[++j]); continue; }
      if ((m = /^(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)s?$/.exec(w))) { range = [NUM(m[1])!, NUM(m[2])!]; continue; }
      if ((m = /^@(\d+(?:[.,]\d+)?)s?$/.exec(w))) { at = NUM(m[1]); continue; }
      if (["till", "mot", "s", "sek", "i", "båge"].includes(lw)) continue;
      if ((ty === "mark" || ty === "pass") && !(ty === "mark" ? c.on : c.to) && ALLP.includes(W)) { if (ty === "mark") c.on = W; else c.to = W; continue; }
      if (MOVES.includes(ty) && ty !== "mark" && !c.to && isCell(W)) { c.to = W; continue; }
      if (ty === "screen" && !c.on && ALLP.includes(W)) { c.on = W; continue; }
      if (/^\d+(?:[.,]\d+)?$/.test(w) && at == null && !range) { at = NUM(w); continue; }
      E(`förstod inte "${w}"`);
      return;
    }
    const s0 = range ? range[0] : at;
    if (s0 == null) { E("tid saknas (t.ex. 0.5-1.5 eller @1.2)"); return; }
    c.s = s0;
    if (MOVES.includes(ty)) {
      if (ty === "screen" && c.ang != null && !c.on) { E("vem ska spärras? (t.ex. på V3)"); return; }
      if (ty === "mark" ? !c.on : !c.to && !(ty === "screen" && c.ang != null)) { E(ty === "mark" ? "vem ska markeras?" : "ruta saknas"); return; }
      const d = range ? range[1] - range[0] : 1;
      if (!(d > 0.05)) { E("sluttiden måste vara efter starttiden"); return; }
      c.d = d;
      if (ty === "feint" && !c.side) c.side = "R";
    } else if (ty === "pass") {
      if (!c.to) { E("vem ska få passningen?"); return; }
      if (hasFly && !(c.fly > 0.1 && c.fly <= 2)) E("flygtiden ska vara 0.2–1.2 s");
    }
    clips.push(c);
  });

  if (!hadStart) { errs.push("start-raden saknas (alla 13 spelare + boll)"); return errs; }
  // vid utvisning (över-/underläge) får en utespelare per lag saknas
  const short = /överläge|underläge|utvis|6 ?mot ?5|5 ?mot ?6|numerär/i.test(src) ? 1 : 0;
  for (const team of [ATT, DEF]) {
    const miss = team.filter((id) => !start[id]);
    if (miss.length > short || miss.includes("GK")) errs.push(`start saknar ${miss.join(", ")} (alla 13 ska vara med${short ? " – vid utvisning saknas högst en utespelare per lag" : ""})`);
  }
  if (!ball0) errs.push("start saknar ”boll <POS>”");

  // uppställningen: ingen utespelare i målgården, ingen dubbelt på samma ruta
  const used: Record<string, string> = {};
  for (const id in start) {
    if (id !== "GK" && inArea(xy(start[id]))) errs.push(`${id} startar i målgården (${start[id]}) – närmaste ruta utanför i samma kolumn är ${outside(start[id])}`);
    if (used[start[id]]) errs.push(`${used[start[id]]} och ${id} startar på samma ruta ${start[id]}`);
    used[start[id]] = id;
  }

  // simulering (samma rörelsemodell som editorn)
  const home: Record<string, P> = {}, mv: Record<string, Clip[]> = {};
  for (const id in start) { home[id] = xy(start[id]); mv[id] = []; }
  for (const c of clips) {
    if (!home[c.p]) { errs.push(`Rad ${c.line}: ${c.p} används men står inte i start`); continue; }
    if (c.on && !home[c.on]) { errs.push(`Rad ${c.line}: ${c.on} används men står inte i start`); continue; }
    if (MOVES.includes(c.t)) mv[c.p].push(c);
  }
  for (const id in mv) {
    const L = mv[id].sort((a, b) => a.s - b.s);
    for (let i = 1; i < L.length; i++)
      if (L[i].s < L[i - 1].s + L[i - 1].d - 1e-3) errs.push(`Rad ${L[i].line}: ${id} startar en ny rörelse vid ${r1(L[i].s)} s men är upptagen ${r1(L[i - 1].s)}–${r1(L[i - 1].s + L[i - 1].d)} s (rad ${L[i - 1].line})`);
  }
  const pos = (id: string, tm: number, dep = 0): P | null => {
    let P0 = home[id];
    if (!P0) return null;
    for (const c of mv[id]) {
      if (tm <= c.s) return P0;
      const A = P0, end = c.s + c.d;
      if (c.t === "mark") {
        const tg = (x: number): P => (dep > 3 ? A : guard(pos(c.on!, x, dep + 1) ?? A));
        if (tm < end) return lerp(A, tg(tm), ease((tm - c.s) / Math.min(0.6, c.d)));
        P0 = tg(end);
        continue;
      }
      if (c.t === "screen" && c.ang != null && c.on) {
        const r = (c.ang * Math.PI) / 180;
        const tg = (x: number): P => { if (dep > 3) return A; const d = pos(c.on!, x, dep + 1); return d ? pushOut([d[0] + Math.sin(r), d[1] - Math.cos(r)]) : A; };
        if (tm < end) return clipPt(c, A, tg(tm), ease((tm - c.s) / c.d));
        P0 = tg(end);
        continue;
      }
      const B = xy(c.to!);
      if (tm < end) return clipPt(c, A, B, ease((tm - c.s) / c.d));
      P0 = B;
    }
    return P0;
  };

  // bollen
  const h0 = ball0 && home[ball0] ? ball0 : null;
  const bt: Clip[] = [];
  let h = h0, freeAt = 0;
  for (const e of clips.filter((c) => c.t === "pass" || c.t === "shot").sort((a, b) => a.s - b.s)) {
    if (!home[e.p]) continue;
    if (!h) { errs.push(`Rad ${e.line}: ingen har bollen vid ${r1(e.s)} s (skottet har redan gått)`); continue; }
    if (h !== e.p) { errs.push(`Rad ${e.line}: ${h} har bollen vid ${r1(e.s)} s, inte ${e.p}`); continue; }
    if (e.s < freeAt - 0.02) { errs.push(`Rad ${e.line}: bollen är fortfarande i luften – ${e.p} får den först vid ${r1(freeAt)} s`); continue; }
    if (e.t === "pass" && (!home[e.to!] || e.to === e.p || side(e.to!) !== side(e.p))) { errs.push(`Rad ${e.line}: ogiltig mottagare ${e.to}`); continue; }
    bt.push(e);
    h = e.t === "pass" ? e.to! : null;
    freeAt = e.t === "pass" ? e.s + e.fly : 1e9;
  }
  const holderAt = (tm: number) => { let hh = h0; for (const e of bt) { if (tm < e.s) break; hh = e.t === "pass" ? (tm >= e.s + e.fly ? e.to! : null) : null; } return hh; };

  for (const e of bt) if (e.t === "pass") {
    const A = pos(e.p, e.s), B = pos(e.to!, e.s + e.fly);
    if (A && B) { const v = Math.hypot(B[0] - A[0], B[1] - A[1]) / e.fly; if (v > LIMITS.passSpeed) errs.push(`Rad ${e.line}: passningen går ${r1(v)} m/s – för snabbt, öka ”flyg” (ca 0.4 s per 8–10 m)`); }
  }

  // rörelser: målgården, tempo, studs utan boll
  const shotAt: Record<string, number[]> = {};
  for (const e of bt) if (e.t === "shot") (shotAt[e.p] ||= []).push(e.s);
  for (const id in mv) for (const c of mv[id]) {
    if (c.t === "dribble" && holderAt(c.s + 0.01) !== id) errs.push(`Rad ${c.line}: ${id} har inte bollen när studsen börjar (${r1(c.s)} s)`);
    if (c.t === "mark") continue;
    if (c.t === "screen" && c.ang != null) { const A = pos(id, c.s)!, B = pos(id, c.s + c.d)!, len = Math.hypot(B[0] - A[0], B[1] - A[1]), tMin = len / LIMITS.runSpeed + LIMITS.startup; if (len > 1.5 && c.d < tMin - 0.05) errs.push(`Rad ${c.line}: ${id} rör sig ${r1(len)} m på ${r1(c.d)} s – för snabbt, behöver minst ${r1(tMin)} s`); continue; }
    const A = pos(id, c.s)!, B = xy(c.to!);
    let len = 0, prev = A, through = false;
    for (let k = 1; k <= 24; k++) { const q = clipPt(c, A, B, k / 24); len += Math.hypot(q[0] - prev[0], q[1] - prev[1]); prev = q; if (k < 24 && id !== "GK" && inArea(q, 5.5)) through = true; }
    const tMin = len / (c.t === "dribble" ? LIMITS.dribbleSpeed : LIMITS.runSpeed) + LIMITS.startup;
    if (len > 1.5 && c.d < tMin - 0.05) errs.push(`Rad ${c.line}: ${id} rör sig ${r1(len)} m på ${r1(c.d)} s – för snabbt, behöver minst ${r1(tMin)} s`);
    if (id === "GK") continue;
    const jumpShot = (shotAt[id] || []).some((t) => t >= c.s - 0.05 && t <= c.s + c.d + 0.3);
    if (inArea(B) && !jumpShot) errs.push(`Rad ${c.line}: ${id} hamnar i målgården (${c.to}) – stanna utanför, t.ex. ${outside(c.to!)}`);
    else if (through) errs.push(`Rad ${c.line}: ${id}s väg till ${c.to} går genom målgården – gå runt (lägg via-ruta utanför 6 m)`);
    if (c.via && inArea(xy(c.via))) errs.push(`Rad ${c.line}: via-rutan ${c.via} ligger i målgården`);
  }

  // bollhållaren: 3 sekunder, 3 steg, dubbelstuds
  const events = bt.map((e) => ({ s: e.s, p: e.p, recv: e.t === "pass" ? { who: e.to!, at: e.s + e.fly } : null }));
  const spans: { who: string; a: number; b: number }[] = [];
  let cur = h0 ? { who: h0, a: 0 } : null;
  for (const e of events) {
    if (cur) spans.push({ who: cur.who, a: cur.a, b: e.s });
    cur = e.recv ? { who: e.recv.who, a: e.recv.at } : null;
  }
  for (const sp of spans) {
    if (sp.b - sp.a < 0.05) continue;
    const dr = (mv[sp.who] || []).filter((c) => c.t === "dribble" && c.s < sp.b && c.s + c.d > sp.a).sort((a, b) => a.s - b.s);
    // sammanhängande studs räknas som en
    const merged: [number, number][] = [];
    for (const c of dr) { const a = Math.max(c.s, sp.a), b = Math.min(c.s + c.d, sp.b); const last = merged[merged.length - 1]; if (last && a - last[1] < 0.15) last[1] = Math.max(last[1], b); else merged.push([a, b]); }
    if (merged.length > 1) errs.push(`${sp.who} studsar två gånger utan att någon annan rört bollen (dubbelstuds) mellan ${r1(sp.a)} och ${r1(sp.b)} s`);
    const free: [number, number][] = [];
    let t0 = sp.a;
    for (const [a, b] of merged) { if (a > t0) free.push([t0, a]); t0 = Math.max(t0, b); }
    if (sp.b > t0) free.push([t0, sp.b]);
    for (const [a, b] of free) {
      if (b - a > LIMITS.holdNoDribble + 0.05) errs.push(`${sp.who} håller bollen ${r1(b - a)} s utan studs (${r1(a)}–${r1(b)} s) – max 3 sekunder; studsa eller spela tidigare`);
      let dist = 0, q0 = pos(sp.who, a)!;
      for (let tm = a + 0.05; tm <= b + 1e-6; tm += 0.05) { const q = pos(sp.who, tm)!; dist += Math.hypot(q[0] - q0[0], q[1] - q0[1]); q0 = q; }
      if (dist > LIMITS.stepsDist) errs.push(`${sp.who} förflyttar sig ${r1(dist)} m med bollen utan studs (${r1(a)}–${r1(b)} s) – max 3 steg (≈ 4–6 m); använd studs eller spela tidigare`);
    }
  }

  // målvakten flyttas automatiskt av appen (liten båge framför mål, ut mot bollen vid genombrott) – inga egna rörelser
  for (const c of mv["GK"] || []) errs.push(`Rad ${c.line}: skriv inga rörelser för GK – appen flyttar målvakten automatiskt efter bollen (ta bort raden)`);

  // nya kombinationer: försvaret ska reagera när bollen flyttas
  if (opts.quality) {
    const passes = bt.filter((e) => e.t === "pass").length;
    const backs = DEF.filter((id) => id !== "GK" && home[id]);
    if (passes && backs.length && !backs.some((id) => mv[id].length)) errs.push("Försvaret står still fast bollen passas – låt försvararen mot bollhållaren kliva ut och muren glida mot bollen vid varje passning");
  }
  return errs;
}
