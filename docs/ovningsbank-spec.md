# Övningsbank och Träning – spec (grillad med Johan 2026-12-08)

Byggordning (Johan: "kör autonomt genom alla steg", AI tidigare):
1. Övningseditor + Övningsbank
2. Playbook AI för övningar (research om handbollsövningar körs parallellt med steg 1)
3. Träning: Lagets övningar + träningspass
4. Övningar i videor

Senare (inte nu): gemensam e-Playbook-bank (plattformsadmin fyller, alla klubbar läser/kopierar), 3D för övningar.

## Övningen
- Animerad som en kombination (rörelser på tidslinje), på **halvplan eller helplan**.
- Utplacering: fria spelare i 2–3 färger (anfall/röd, försvar/blå, neutral/joker gul) märkta med nummer, valfri bokstav eller position; målvakter i ett eller båda målen (placeras för hand); flera bollar; koner.
- Följer med: spring, passning, skott, studs, spärr; text per rörelse; slow motion, zoom, helskärm, spegling, "Jag är".
- Avstängt för övningar: automatisk målvakt, hemgång, alternativa avslut, regelkontroll, 3D.
- Fält: namn (obligatoriskt), kort beskrivning, kategori (flera), ålder/nivå (flera), antal spelare min–max, tid (min), utrustning (räknas automatiskt + fritext), syfte, organisation, genomförande, coachningspunkter, variationer/progression, egna taggar.
- Kategorier: Uppvärmning, Passning och fångst, Skott, Finter och 1 mot 1, Anfallsspel, Försvarsspel, Kontring och omställning, Målvakt, Fys och koordination, Lek.
- Ålder: Ungdom ≤12, Ungdom 13–16, Junior/senior, Alla.

## Banken
- Ligger i klubben. Alla tränare och klubbadmin i klubben skapar. Den som skapat, tränarna i det laget och klubbadmin ändrar/tar bort. Andra gör "Gör egen kopia".
- Sök + filter (kategori, ålder, antal spelare, lag). Kort visar "Skapad av <lag>" (ingen statistik, t.ex. inget "använd i N pass").
- Datamodellen förbereds för en gemensam e-Playbook-bank (club_id null = gemensam).

## Playbook AI för övningar
- Fritext → hel övning: plan, utplacering, rörelser, alla fält. Hamnar i editorn för granskning, med Ångra.
- Samma månadskvot som kombinationer (klubbens AI-kvot), bara tränare. Klubbens ordlista används.
- Kunskapsunderlag från research (reports/Handbollsövningar för Playbook AI.md, lokalt).
- AI-övningar sparas som utkast ("UTKAST – kontrollera") tills en tränare tar bort taggen.

## Träning (flik för alla)
- **Lagets övningar**: lista som tränaren väljer ut ur banken; alla i laget ser.
- **Träningspass** tillhör ett lag: datum, starttid, plats (valfri), rubrik/tema (valfritt), anteckning (valfri), block.
- Block: övning ur banken, kombination ur lagets playbook eller fri text; minuter, anteckning, valfri grupp/station (block med samma station-grupp körs samtidigt och visas bredvid varandra).
- Tränare i laget + klubbadmin skapar, ändrar, publicerar, tar bort. Utkast syns bara för tränare; publicerade för hela laget.
- Kopiera pass (nytt datum), kopiera till annat lag (tränare i flera lag), mallar i klubben (pass utan datum).
- Övningar länkas (inte kopieras): ändringar i banken syns i passen; borttagen övning visas som "Borttagen övning".
- Badge på Träning: antal publicerade pass som spelaren inte öppnat. "Sett" sparas tyst per användare; tränaren ser det inte. Inga kommentarer, likes eller statistik på pass.
- Lagkod (ungdomslag): ser publicerade pass och Lagets övningar i läsläge; ingen badge; inga videor.
- Utskrift: webbläsarens utskrift/PDF. A4 med rubrik/datum/tid/plats/total längd, block med minuter och anteckning, övning = stillbild med pilar + Organisation + Coachningspunkter, kombination = bild + namn + call-sign, stationer i två kolumner. Kompakt läge (en rad per block). Även enskild övning kan skrivas ut.

## Kopplingar
- Videor: övningar kan kopplas med tidsstämpel (som kombinationer), egen markeringsfärg. Panelen heter "Kombinationer och övningar i videon".
- Övningsvyn visar "Videor där vi kör den här" (bara videor i användarens lag; dolt i lagkodsläge).
- Kombinationer kopplas in via passens block; ingen direkt koppling övning→kombination. Pass får ingen kopplad video.

## Meny
Kombinationer · Träning · Videor · Laget · Övningsbank · Klubbens kombinationer · Klubben. Spelare ser Kombinationer, Träning, Videor.
