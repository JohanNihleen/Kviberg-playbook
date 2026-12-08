# Övningar med rutnät och tidslinje – spec (Johan 2026-12-08)

Johan: "Man behöver kunna bygga upp en övning på samma sätt som en kombination. Rutnät, tidslinje (rad per spelare på plan)."

## Beslut (Johan 2026-12-08)
- Spelare, målvakter, koner och bollar **fästs på rutor** (1 m) som i kombinationerna.
- Befintliga övningar (steg-format v1) **konverteras automatiskt**: varje steg blir en rörelsemarkör, rörelserna hamnar i spelarnas rader.
- Tidslinjen med en rad per spelare syns **även i visningen** (som i kombinationsvyn).

## Varför egen motor
Kombinationernas motor (`prep`/`pos`/`ball` i app1.js) är låst till 13 fasta spelare, en målvakt, en boll och halvplan.
Övningar har fria spelare i 3 färger, 0–2 målvakter, flera bollar, koner och halv- eller helplan.
Därför: övningarna behåller sin motor men får kombinationernas modell (tider + klipp + markörer) och samma
tidslinje-UI (samma CSS-klasser `.lane`, `.clip.k-*`, `.mk`, `.ph`).

## Dataformat v2 (`exercises.anim`)
```
{v:2, court:'half'|'full',
 pcs:[{id, k:'p'|'gk'|'cone'|'ball', c:0-2, lab, at:'K8', h:holderId (bara boll)}],
 markers:[{t, note}],                       // rörelser; första på t=0
 clips:[{id, p, t:'run'|'dribble'|'screen'|'pass'|'shot', s, d, to, via}]}
```
- Rutor: bokstav A–T = över bredden (20 m), siffra = meter från målet (halvplan 1–20, helplan 1–40 från vänstra målet).
  Halvplan (mål överst): `[kolumn+.5, rad-.5]`. Helplan (mål vänster/höger): `[rad-.5, kolumn+.5]`.
- run/dribble/screen: `to` (ruta), valfri `via` (ruta). pass: `to` = mottagarens id, `d` = flygtid. shot: mot närmaste mål.
- Klipp för samma spelare ligger efter varandra (ingen överlappning). Varje rörelse startar där förra slutade.
- Bollar: följer hållaren; pass/skott tar bollen som passaren håller; en spelare vars rörelse slutar ≤1,1 m från en fri boll tar upp den.

## Konvertering v1 → v2
Steg i med längd d som börjar på T: markör `{t:T, note}`; rörelse → `{s:T, d}`; pass/skott → `{s:T+0,4d, d:0,6d}`. Koordinater avrundas till närmaste ruta.

## Editor
Plan med rutnät och rutnamn, verktyg för att lägga till spelare (färg), målvakt, kon, boll, byta halv/helplan.
Tidslinje: linjal med markörer (text per rörelse), en rad per spelare/målvakt, klipp som dras/ändras i längd,
dubbelklick i en rad → "välj vad spelaren ska göra" → klicka mål på planen. Ångra/gör om. AI ("Skapa med AI") oförändrad på servern; svaret (v1) konverteras.
