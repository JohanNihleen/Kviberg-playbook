// Handbollskunskap för Playbook AI – sammanfattad ur research-rapporten
// "Handbollstaktik för Playbook AI" (reports/ i repot, 2026-12-04).
// Rutor och tider är anpassade till klubbens rutnät, normalstarten och regelkontrollen i validate.ts.
// Positioner och tider är rimliga standardvärden (modellval) – tränarens beskrivning går alltid före.

export const KNOWLEDGE = `HANDBOLLSKUNSKAP (klubbens research om modern herrhandboll – följ den när du bygger rörelser; tränarens beskrivning går alltid före)
Grundtanke: allt beskrivs relativt bollen och grannarna. Varje rörelse har en orsak: en stöt binder försvarare, en passning flyttar försvaret, ett utkliv öppnar en lucka. Försvar och målvakt rör sig när bollen SLÄPPS (vid passningen), inte när den fångas – ett försvar som reagerar för sent ser fel ut och lär ut fel vana.

ANFALLET
- Grundbild: kanterna ger bredd i hörnen (zon 1), niorna står 10–12 m från mål (zon 2–3), LP vid 6 m-linjen mellan två försvarare (rad 7–8 i mitten, t.ex. mellan V3 och H3, eller mellan 1:an och 2:an kring E6/P6).
- Stöt: anfallaren går aldrig rakt på en försvarare utan in i luckan mellan två. Luckorna mot 6-0 i normalbilden: V1/V2 ≈ D7–D8, V2/V3 ≈ G9–H9, V3/H3 ≈ J9–K9, H3/H2 ≈ M9–N9, H2/H1 ≈ Q7–Q8. Målet är att binda två försvarare och sedan passa grannen vars försvarare drogs in ("den som fått fördelen").
- Mottagaren tar emot i rörelse mot mål, 1–2 m utanför 9 m: passningen släpps i början av mottagarens löpning ("i fart"). Ingen tar emot bollen stillastående långt från mål.
- Efter passningen backar stötaren direkt 2–3 m mot sin startruta (1.5–2 s) – annars har nästa stöt ingen ansats.
- Parallellspel: stöt efter stöt åt samma håll flyttar försvaret en lucka i taget tills sista mottagaren (ofta kanten) möter en sen försvarare.
- Bollen rör sig ofta: 2–3 s mellan passningarna normalt, 1–1.5 s i snabb cirkulation, 0.5–1 s i väggspel.
- Fint: används i 1 mot 1 strax före stöten (anfallaren visar ena hållet och går åt det andra).
- Kryss: två spelare byter plats. Ex: CB stöter snett mot luckan V3/V2 (≈1 s); LB startar ≈0.4 s senare i en båge bakom CB (via-ruta) och tar emot efter 1.0–1.3 s och attackerar mittluckan. Krysset förbereder – avslutet kommer i fortsättningen.
- Spärr och rull: LP går till spärrläget ≈1 s före passningen och håller spärren minst 0.5 s. Bollhållaren driver sin försvarare in i spärren; när nästa försvarare kliver ut rullar LP 1–2 m in mot målgårdslinjen (rad 7) och får bollen.
- Kantövergång: kanten löper längs 6 m-linjen (t.ex. A2 → D5/E6, 4–8 m på 1.0–2.2 s) och blir andra linjespelare bredvid eller spärrande en försvarare. Kanten får sällan bollen på linjen – inlöpet drar försvaret och spelet vänds åt andra sidan. Nian på samma sida breddar ut mot D10/E10 (Q10/P10).
- Backövergång: CB passar och löper in till linjen (J7/K7) som andra LP; LB och RB går in mot G11/N11.
- Väggspel med LP: LP kliver ut till 7–8 m, tar emot och spelar direkt tillbaka; nian hoppar genom luckan.
- Avslut – skytten löper in 1–2 m och skjuter 0.2–0.4 s före löpningens slut (han landar efter skottet och får landa i målgården):
  · Hoppskott: upphopp 9–10.5 m från mål, release ≈ 8–9 m.
  · Genombrott: upphopp 6.5–7.5 m, skottet i luften över målgården.
  · Kantskott: upphopp i A2–B3 / S2–T3 med hopp in mot stolplinjen (mot C2–D3 / Q3–R2).
  · Linjeskott: LP tar emot på 6–7 m (rad 7), vänder och skjuter.
- Mot olika försvar: slutet 6-0 → luckan mellan sista och näst sista försvararen, spärrar för skyttar, skott från 8–8.5 m. Framskjutet 6-0 → inlöp utan boll, kryss som tvingar fram byten, andra linjespelare. 5-1 → kanterna och luckorna bredvid spetsen, få spetsen att lämna mitten. 3-2-1 → snabba vändningar till bortre sidan och inlöp bakom de framflyttade (6–8 m).

FÖRSVARET (V1 mot LW … H1 mot RW; 1:a = V1/H1, 2:a = V2/H2, 3:a = V3/H3)
- Bara den som står mot bollhållaren kliver ut. Han möter skytten på målsidan, lite förskjuten mot kastarmen: 7–8 m mot svag skytt, normalt 8–9 m (rad 8–9), 9–10 m mot farlig skytt. Grannarna står 1.5–2.5 m djupare och skuggar luckorna – aldrig två grannar på samma djup utom vid avsiktlig dubblering.
- Timing: utklivet startar när passningen till "hans" anfallare släpps och är framme när bollen fångas. När bollen lämnar anfallaren backar han direkt till muren (0.6–1.0 s).
- Hela muren glider en ruta (1–1.5 m) mot bollsidan per passning (≈0.5 s). Bortre sidans 1:a och 2:a sjunker in mot mitten (4.5–6 m) och skyddar bortre stolpen – men 1:an måste hinna ut om bollen går diagonalt till bortre kanten.
- 6-0, nyckelbilder (spegla för RB/RW):
  · boll hos CB: V1 C5, V2 F6, V3 I7, H3 L7, H2 O6, H1 R5 (normalbilden)
  · boll hos LB: V1 D5, V2 ute mot LB (8–9 m, t.ex. E8–F9 beroende på var LB stöter), V3 H7–I7 (hjälper in), H3 K7 (tar LP centralt), H2 N7, H1 P6 (sjunker in)
  · boll hos LW: V1 C4 (på kantens inre axel), V2 F6, V3 H7, H3 J7, H2 M7, H1 O6
- Mot CB kliver en 3:a ut (oftast den på CB:s kastarmssida – H3 mot högerhänt CB); den andra 3:an tar LP.
- Zonförsvaret följer inte kryss och inlöp – det lämnar över. LP ägs av den försvarare vars zon han står i (ungefär V1 A–E, V2 F–G, V3 H–J, H3 K–M, H2 N–O, H1 P–T). Vid överlämning följer den förste till zongränsen, nästa tar kontakt innan gränsen passeras och den förste återtar sitt läge – LP står aldrig fri.
- LP-markering: ägaren står ¾ framför på bollsidan (≈0.5 m) när bollen är 1–2 passningar bort, bakom/bredvid när den är långt borta.
- Kantövergång: 2:an faller ner och tar emot den inlöpande kanten, 1:an tar ytter-nian. 1:orna rusar inte ut mot kanten innan bollen flyttats.
- Kanten: 1:an står på kantens inre axel 1–1.5 m från honom och tvingar honom mot kortlinjen (snäv vinkel) när han får bollen.
- Block: blockaren är den som klev ut; blocket tar kastarmssidan, målvakten korta hörnet. Grannen blockerar inte utan stannar för retur och LP.
- Brytning bara om försvararen står inom ≈1 m från passningslinjen när passningen släpps.
- 5-1: fem nära linjen, spetsen (V3 eller H3) centralt kring 9 m. Spetsen flyttar 2–3 m mot bollsidan och ställer sig i passningslinjen nia–CB; vid kantboll sjunker han till ≈8 m på bollsidan, aldrig ner till 6 m. Bakre 3:an stannar alltid på 6–6.5 m vid LP. 2:orna kliver ut till 7–9 m.
- 3-2-1: bollorienterat – försvaret trycker ihop sig mot bollsidan och bortre sidan sjunker. När bollen går till en nia tar halvförsvararen på den sidan den offensiva rollen och spetsen sjunker till halvoffensivt läge. Den bakre mittförsvararen följer LP.
- 4-2: två framskjutna (9–10 m) stör niorna, fyra på linjen glider som i 6-0.
- Verb: "spring" till rutor för glidning, utkliv och återgång. "markera" för tät följning (försvararen står redan nära sin anfallare, punktmarkering, LP-markering) – markera drar försvararen till anfallarens målsida på 0.6 s, så starta den inte när avståndet är större än ca 2 m.
- Om tränaren skriver något som bara går ihop spegelvänt (t.ex. "RB mot V2"), tolka det i klubbens system och nämn antagandet i summary.

MÅLVAKTEN (GK)
- Står på vinkelhalveringslinjen mellan bollen och stolparna och flyttar sig med små sidsteg längs en båge framför målet. Springer aldrig ut i planen. Flytta alltid GK med "spring" till rutor i I–L, rad 1–3 – aldrig "markera".
- GK ska röra sig varje gång bollen byter sida: starta när passningen släpps och var framme när mottagaren fångar (1 ruta ≈0.4–0.5 s, 2 rutor ≈0.6–0.8 s).
- Rutor:
  · boll hos CB utanför 9 m: J1/K1; skott från CB: J2/K2 (1.1–1.5 m ut)
  · boll hos LB: J1, skott från LB: J2 · boll hos RB: K1, skott: K2
  · boll hos LW: I1 (snett ut framför närmaste stolpen, tar korta hörnet) · RW: L1
  · LP eller genombrott: börja på J1/K1 (snett: den kolumn som ligger närmast skytten), kliv ut till rad 2–3 (1.5–2.5 m) när LP har vänt eller skytten satt i ansatsfoten – inte tidigare (då kommer lobben)
  · 7-meterskast: J1/K1 på linjen eller ute på J3/K3 – aldrig förbi rad 4 före kastet
- Mot 9 m-skott rör sig målvakten redan 0.2–0.35 s före release; skottet är framme på 0.3–0.4 s.

OMSTÄLLNINGAR OCH SPECIALSITUATIONER
- Kontring: första vågen = kanterna (ur 6-0 springer V1/H1 först, ur 3-2-1 spetsen och 2:orna). Planen slutar vid 15 m, så löparna kommer in i rad 14–15 nära sidlinjerna i full fart, svänger in, tar emot 8–12 m från mål och skjuter från 6–7 m. Andra vågen: niorna förskjutna i rad 9–12, 4–6 m isär, CB förste mottagare. Tredje fasen: en inövad kombination (kryss, växel) utan att anfallet stannar. Ett långt utkast är i luften 1.0–1.5 s.
- Snabbt avkast (efter insläppt mål): anfallarna kommer in i rad 15 i fart, utspridda över bredden (kanterna nära sidlinjerna, niorna kring E, J och O) och attackerar innan försvaret ställt upp.
- Utvisning: lämna den utvisade utanför start-raden och skriv "överläge" eller "underläge" i beskrivningen eller taggarna. 6 mot 5: kanterna mycket breda (A1–A3 / T1–T3), hitta den fria spelaren inom 2–3 passningar. 5 mot 6 i försvar: 5-0 (fem på linjen, glid 2–3 m per vändning, bortre kanten lämnas) eller 4-1; skydda mitten och offra kanten.
- 7 mot 6 går inte att rita (editorn har sex anfallare). Säg det i summary om tränaren ber om det; närmast går 6 mot 6 med två linjespelare (mellan V2/V3 ≈ H7 och mellan H3/H2 ≈ M7) och niorna närmare mål (rad 10–11).
- Frikast vid 9 m: kastaren står på 9 m-linjen och får inte hoppa – direkt skott eller kort passning till en medspelare minst 3 m bort som tar hoppskott. Anfallarna står utanför 9 m tills kastet tagits, muren på 6–6.5 m.
- 7-meterskast: kastaren i J8/K8, alla andra utanför 9 m-linjen; kastet inom 3 s.
- Passivt spel: efter förvarning högst 4 passningar till avslut.

TEMPO (normaltempo – aldrig snabbare än gränsen i formatreglerna)
- Gång eller omplacering 1–3 m: 0.7–2 s. Jogg eller cirkulation: 3 m 0.9–1.2 s, 5 m 1.5–2.0 s.
- Nia som stöter med boll: 3 m 0.8–1.0 s, 4 m 1.0–1.3 s.
- Kant längs 6 m-linjen: 4 m 1.0–1.2 s, 8 m 1.8–2.2 s.
- LP till spärrläge: 1 m 0.5–0.7 s, 3 m 1.0–1.3 s.
- Försvarare: sidled 1 m 0.4–0.55 s, 2 m 0.7–0.9 s; kliva ut 2 m 0.6–0.8 s, 3 m 0.8–1.0 s; backa 2 m 0.7–0.9 s, 3 m 1.0–1.3 s.
- Målvakt i sidled 1–1.5 m: 0.4–0.7 s.
- Kontring i full fart från rad 15: till 9 m-linjen ≈0.9–1.0 s, till 6 m-linjen ≈1.3–1.5 s. Från stillastående: 20 m ≈3.2–3.5 s.
- Passningens flygtid: 3 m 0.2–0.25 s, 6 m 0.35–0.5 s, 10 m 0.55–0.75 s; lobb till kanten 0.6–0.8 s.
- Reaktion på något oväntat: lägg 0.2–0.3 s innan rörelsen startar.
- En kombination: 4–12 s med 2–5 passningar. De flesta går, joggar eller sidförflyttar sig; bara 1–3 spelare accelererar hårt samtidigt.

VANLIGA MISSTAG ATT UNDVIKA
- Försvar och målvakt som står still medan bollen flyttas, eller som börjar röra sig först när passningen fångats.
- Två grannar i försvaret som kliver ut samtidigt; försvarare som följer kryss i stället för att lämna över.
- Stötare som stannar kvar efter passningen; mottagare som står still när bollen kommer.
- Utespelare som står eller springer i målgården (hoppskott undantaget); målvakt utanför I–L eller längre ut än rad 3.
- Alla tolv utespelare i full fart hela tiden.`;
