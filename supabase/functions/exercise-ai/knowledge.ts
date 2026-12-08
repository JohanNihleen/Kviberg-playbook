// Kunskap om handbollsövningar för Playbook AI – avsnittet "Kunskapsfil för AI" ur research-rapporten
// "Handbollsövningar för Playbook AI" (reports/ lokalt, 2026-12-08). ≈ = standardval som tränaren kan ändra.
// OBS: rapportens halvplan är 20×15; i appen går halvplanen till mittlinjen (y 0–20) och helplanen är x 0–40 (se SYSTEM i index.ts).
export const KNOWLEDGE = `KUNSKAP OM HANDBOLLSÖVNINGAR (klubbens research – följ den när du bygger övningar; tränarens beskrivning går alltid före)
**Syfte.** Gör om tränarens korta text till en uppställning på rutnätet: spelare (A anfall, F försvar, MV, T tränare/passare), köer, koner, bollar, förlopp i steg och rotation. ≈ = standardval som tränaren kan ändra. Okända namn: rita trolig tolkning och be tränaren bekräfta.

**Koordinater.** Halvplan 20×15: x 0–20 från anfallets vänstra sidlinje, y 0–15 från mållinjen. Stolpar x 8,5 och 11,5. d = √(max(0; 8,5−x; x−11,5)² + y²): d<6 målgård (ingen utespelarfot, inhopp tillåtet), 6–9 linjezon, ≥9 utanför frikastlinjen. 7 m-punkt (10;7), 4 m-streck (10;4). Mittlinjen ligger 20 m från mållinjen, alltså utanför halvplanen: "från mitten" = start vid y 15 eller helplan 40×20. Positioner ≈: V6 (1;1,5), V9 (5;10), M9 (10;11), H9 (15;10), H6 (19;1,5), M6 (10;6,5), MV (10;0,8). Hörn = (0;0)/(20;0). Kantkö längs sidlinjen y 2–5.

**Termer.** Led/kö: rad med 1 m mellanrum, bort från målet. Passa och följ: spring efter till mottagarens kö. Ställ dig sist. Uppspel: passning till skytten (ofta T). Pådrag: anlöp med boll mot mål. Stöta/kliva ut: F går mot bollhållaren; säkra: grannen täcker bakom; falla: backa till 6 m; slajda/glida: följa i sidled; låsa/tackla: skottarmens axel + motsatt höft; skärma av: stäng passväg. Spärr (sido/front/rygg) + rull: M6 vänder ut mot bollen. Rullespel/parallellspel: luckor anfalls i följd, mottagaren i fart. Kryss: två A korsar med eller utan pass. Växel: byte av zon via pass (mitt-, tjeck-, kantväxel). Övergång/inspring: kant eller nia blir 2:a linjespelare. Linjeomslag: övergångsspelaren och M6 korsar. Vändspel: tillbaka till avsändaren. 1:a/2:a/3:a: F utifrån och in. V/M/H + 6/9: positioner (mittnia = M9, ytternia = V9/H9, mittsexa = M6). Kontring: 1:a våg = kanter (+ M6) sprintar direkt, lång pass från MV; 2:a våg = backar efter returansvar, "pass–pass–attack"; 3:e fas = fortsatt tryck före uppställt anfall. Snabb mitt = snabbt avkast från mittcirkeln. Retur/hemgång. Ankomst = kontring → uppställt anfall. Inskjutning = styrda skott på MV. Solfjäder = skyttar i båge. BRA = bollkontakt, rolighet, aktivitet.

**Organisation.**
- Mallar: par 3–4 m (barn) → 6–10 m; två led mittemot 6–10 m isär; trio A–F–C med 8–12 m mellan A och C; ring Ø4–5 m med 5–8 spelare och 1–3 i mitten; fyrkant 8–10 m med kö i varje hörn; triangel 6–8 m; korridor = två koner 4–6 m isär på 6 m; zoner = 6 m-linjen delad i 3–4 fält.
- Köer: 3–5 per kö. Fler spelare: spegla på andra sidan eller använd två mål. Skottkö: varje spelare har boll. Passningsövning: 1 boll per 4–6 spelare (2 när det fungerar). Barn: en boll var.
- Rotation: (1) passa och följ; (2) skytten hämtar bollen och ställer sig sist i motsatt kö; (3) passare → skytt → passare (sidback → mittback → linje → sidback); (4) A → F → kö; (5) den som vinner bollen byter med siste bollhållare; (6) kontring: F blir A åt andra hållet.
- Rytm: nästa start när förra skottet gått (skott) eller förra gruppen nått ≈ halva sträckan (löp). Styrda MV-skott med 2–3 s paus, 8–12 per serie.
- Tid: övning 8–15 min (barn), 10–20 (äldre), småspel 20–30 min. 60 min = högst 5 övningar, 90 min = högst 7. Stationer 3–4 min (äldre), 10–15 (barn).
- Ålder (SHF): U7–U9 minihandboll 4+1 på 20×12 med mjukboll; U9–U10 kortplan 5+1 på 26×20; U11+ 6+1. Barn: lek, ingen fast position, offensivt försvar; ingen punktmarkering t.o.m. U16. 6-0-övningar från ≈12 år.

**Övningar** (namn – kategori – antal – organisation – förlopp – rotation)

*Uppvärmning och boll*
1. Passning 2 och 2 – uppv – par – mittemot 3–4 m → 6–10 m tvärs planen – stöt-, pisk-, studs-, vänsterpass, tävling till 20 pass – byt pass-sätt.
2. Passningar i två led – uppv – 4–6/led – led mittemot 6–10 m – förste passar till motsatt led och springer efter – sist i motsatt led.
3. Passning i löpning – uppv – par – sida vid sida 4–6 m vid kortlinje – springer helplan och passar, max 3 steg, ev. skott – tillbaka längs sidlinjen.
4. Triangelpassning – uppv – 3 led eller 3 sp/2 bollar – triangel 6–8 m – pass till nästa hörn, pådrag före pass – följ passningen.
5. Fyrkantspassning – uppv – 4 led à 2–4 – koner i fyrkant 8–10 m – spring mot nästa hörn, ta emot i löpning, passa vidare; variant 2 bollar eller passa ena hållet, spring andra – sist i nästa led.
6. Kvarnen (obelagd) – uppv – 4 led i kors/fyrkant – bollen runt, alla följer passningen så gruppen roterar, ofta 2 bollar – bekräfta med tränaren.
7. Y-passning (obelagd, fotboll) – uppv/skott – kö M9 (10;12), vändspelare (10;9,5), mottagare V9/H9 – M9 → vänd → V9 eller H9, ev. skott – följ passningen.
8. Stjärnpassning (obelagd) – uppv – 5 led i stjärna – passningen hoppar över en spets – följ passningen.
9. Nummerboll – uppv – 3–4/boll – fri löpning, pass 1→2→3→4→1.
10. Tiopass – spel – 2 lag à 4–6 – halv/helplan utom målgård – 10 pass i följd = 1 p, utan studs eller max 3 steg – boll till andra laget vid brytning.
11. Ringboll / en i mitten – boll – 5–8 i ring + 1–3 jägare – passa förbi jägarna – den som bryter byter med siste bollhållare.
12. Kungsboll/Kongevakt – spel – ring + kung i mitten + 1–2 jägare, eller 2 lag med kung bakom – inspel till kungen = poäng.
13. Stafett med boll – lek – lag à 3–5 bakom linje – studsa runt kon 10–20 m bort och tillbaka, lämna till nästa – sist i laget.
14. Tåget – lek – alla med boll – dribbla på golvlinjerna, tempo på kommando.
15. Bollkull / sisten med boll – lek – 1–3 kullare – den med boll är fri, eller kullaren bränner med mjukboll – tagen blir kullare.
16. Jägarboll – lek – 1–2 jägare med mjukboll – får inte springa med bollen, passar – träffad blir jägare.
17. Prickboll/ballkanonad – lek – 2–4 lag på linjer runt fyrkant – kasta på stor boll i mitten så den rullar över motståndarnas linje.
18. Tvärboll – spel – 4–6/lag, plan ≈12×20 – poäng när pass över mittlinjen fångas på andra halvan.
19. Gyllene tanken – skott barn – 6 koner ≈1 m isär framför mål, mattor på mitten – kullerbytta, studs, spring mellan koner, skott – tillbaka till mattan.
20. Koordinationsbana – fys – stege, koner, häckar, ringar, bänk – studsa genom banan, avsluta med finta eller skott – nästa startar när förste är halvvägs.

*Skott och målvakt*
21. Skottkö 2 led – skott – led à 3–5 vid (6;11) och (14;11), alla med boll, MV – skott från vartannat led – sist i motsatt led.
22. Uppspel–skott – skott – led back (4;11) och mittback (10;12) – mittbacken passar backen som skjuter, pådrag före pass – byt led.
23. Kantskott – skott – kö i hörnet längs sidlinjen, passare V9 – kanten startar längs linjen, får bollen, hoppar in mot 6 m och skjuter; markörer anger vinkel – kant → passare, byt sida.
24. Genombrott – skott – led bred (3;11) och smal (7;12), markör/F ≈(5;8) – smal passar bred som går förbi markören och skjuter på passersidan – byt led.
25. Hoppskott – skott – kö vid V9/M9 – ta emot i fart, sats 8–9 m, skjut i högsta punkt; variant: hopp ner från bänk först.
26. Skott förbi block – skott – F med armarna uppe ≈10 m framför M9 – raka skott runt F, F flyttas närmare.
27. Linjeskott – skott – 3 köer V9/M9/H9 med bollar, 3 M6 med ryggen mot mål, 3 F/markörer – sidback → mittback → inspel till valfri M6 som vänder och skjuter åt vändsidan – sidback → mittback → linje → sidback.
28. Skottstationer – skott – 3–8 stationer à 3–4 min (underarmsskott under rep 80 cm, vägg, studsskott, fel satsben) – stationsbyte.
29. MV-inskjutning – MV – 1–2 smala köer vid M9 med bollar – styrda skott: mitt, högt samma sida, lågt samma sida, högt/lågt varannan sida, kombinationer – skytten hämtar bollen.
30. Solfjäder – MV – 5–6 skyttar i båge V6–H6 på 7–9 m – skjuter i tur åt ett håll, högt/lågt varannat.
31. Kantskott MV – MV – kant (1;2), MV snett ut framför stolpen – markerat skott 0,5 m → skott 1,5–2 m → MV flyttar från M9-skott till kant.
32. Distansskott 2 led – MV – led 3 m isär på 9 m – uppspel och skott från vartannat led, styrt – sist i andra ledet.

*Finter och 1 mot 1*
33. Finter i trio – finta – A, F, C på linje 8–12 m – A dribblar mot F, fintar förbi och passar C; C anfaller tillbaka – A blir F, F går till kö/C:s plats.
34. Finterunda – finta – 5–7 i ring + 1–2 F – pass, få tillbaka i fart, finta förbi F – sist.
35. Finter mot koner – finta – alla med boll, utspridda koner – studsa, ta upp bollen och finta vid varje kon.
36. 1 mot 1 i korridor – duell – A + F, korridor 4–6 m vid 6 m – A ska förbi F och avsluta, F i sidosteg – byt roller.
37. 1 mot 1 med två stöd – duell – kö A (10;12), stödpassare vid V9 och H9, F i zon – A passar ena stödet, löper och får bollen av det andra, 1 mot 1; F rör först en markör – nästa A direkt.
38. Duellcirkel – duell – cirkel Ø4–5 m, 4–5 F inne med händerna på ryggen, lika många A ute, 2 bollar per F vid kanten – A hämtar ut bollarna utan att kliva in.

*Anfall i små grupper*
39. 2 mot 1 på kant – anfall – 1:a-F vid kon på 6 m nära V6, back V9, kant V6, T passar – backen angriper utsidan eller spelar kanten – A → F → kö, spegla.
40. 2:1/3:2 i zoner – anfall – 6 m-linjen i 3–4 zoner, 1–2 F per zon – 2–3 A till avslut – F som vinner bollen byter med siste bollhållare.
41. 3 mot 2 utan retur – anfall – V9, M9, H9 mot 2 F i 6 m-korridor – angrip utsidan, avsluta eller spela vidare, aldrig bakåt – vänd riktning, rotera.
42. Rullespel/parallellspel – anfall – V6, köer V9/M9/H9, H6 – V6 → V9 (fart framåt-utåt) → M9 (satsar) → H9 → H6 skjuter – följ passningen.
43. Spärr och rull 2 mot 2 – anfall – back + M6 mot 2 F, korridor ≈6 m – backen söker avslut; M6 sätter sidospärr, backen går själv eller spelar M6 som rullar ut – A → F.
44. Kryss 3 mot 2 – anfall – 2 backar + M6 mot 2 F, T vid M9 – A passar T, får tillbaka, går mot B som kommer i kryss; B väljer skott, inspel eller vidare – nästa grupp.
45. 4 mot 3 / 5 mot 4 med M6 – anfall/försvar – 3 bakspelare + M6 mot 3 F som stöter/säkrar – fritt till avslut, först utan och sedan med kryss – byt lag på tid.

*Försvar*
46. Spegling – försvar – par – A rör sig i sidled och fram/bak, F speglar i grundposition (sprint >3 m, annars sidosteg).
47. Tackling i trio – försvar – 3 tvärs planen – mitten tacklar stående skott eller hoppskott – alla roterar.
48. Kliva ut och falla – försvar – F (2:a) vid 6 m, backkö V9, passare M9, stillastående M6 – F tacklar backens skott ≈9 m, faller och skärmar inspel till M6, kliver ut mot nästa back – 6–8 rep, byt F.
49. Utkliv i kedja – försvar – 3 A (V9, M9, H9) mot 3 F (3-2-1) – bollen back → mitt → back, F på bollsidan kliver ut och tacklar, faller och klappar grannens hand innan grannen kliver.
50. Mittersta fyra 6-0 – försvar – 4 F mot M6 + 3 bakspelare – fritt anfall, F avgör vem som stöter och vem som tar inspel – byt på tid.

*Kontring och omställning (helplan)*
51. Kontring 2 och 2 – kontring – par på egen 6 m med 1 boll – passar över planen, avslut inom 9 m; variant 1 F per halva – tillbaka längs sidlinjen.
52. Jagad kontring – kontring – 2 A från egen 9 m, 1 F startar i målgården och jagar – avslut – rollerna byts.
53. Kontring i vågor – kontring – 6 A + MV; T skjuter, MV räddar – våg 1: V6/H6 (+ M6) sprintar längs sidlinjerna, lång pass från MV; våg 2: backarna tar emot mitt på egen halva och anfaller; 3:e fas: fortsatt tryck – nästa grupp.
54. Barcakontring – kontring – 3 A på mittlinjen, 2 F vid varje 6 m, köer i båda vänsterhörnen – 3 mot 2 mot ena målet; försvararna hämtar 1 från kön och anfaller andra hållet – fram och tillbaka (2:1–6:5).
55. Island – spel – lika lag à 3–6 – A som sist rörde bollen springer och byter, motståndarna kontrar i övertal.
56. 6 mot 5 helplan – spel – 3–4 lag à 6 – 6 anfaller mot 5 F; den sjätte väntar bakom målgården och kommer in när F-laget kontrar – fortsätter.
57. Snabb mitt / hemgång – omställning – efter mål kastar MV till spelare i mittcirkeln, avkast, de bakom tar fart; laget som tappat bollen sprintar hem till egen 9 m.
`;
