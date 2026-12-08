# Videor – spec (grillad med Johan 2026-12-08)

**Status:** steg 1 byggt 2026-12-08 (uppladdning, lista, spelare med analysverktyg, visningar, likes, statistik, kvot). Kvar: steg 2 (kommentarer, koppling till kombinationer, delning i klubben, badge/mejl) och steg 3 (ritfunktion).

## Teknik steg 1
- `sql/08_videos.sql`: videos, video_views, video_likes, teams.video_quota_gb, profiles.video_terms_at, privat bucket `videos` (2 GB/fil; projektets globala gräns höjd till 2 GB i dashboarden).
- Lagringsvägar: `<team>/<video>.mp4` och `<team>/<video>.jpg`. Storage-policies via video_obj_read/write/delete.
- RPC: videos_list, video_create (reserverar kvot), video_ready, video_update, video_delete, video_view_start/pos, video_like, video_stats, video_terms_accept, team_video_quota_set, club_video_usage. Avbrutna uppladdningar räknas mot kvoten i 24 h.
- Frontend `src/video.js`: mediabunny 1.66.5 (CDN) komprimerar till H.264 720p 1,2 Mbit/s + AAC 96 kbit/s, 60 fps → 30. Skriver till OPFS (annars minnet). Egen TUS-klient (6 MB bitar, återupptar vid nätfel) mot `<ref>.storage.supabase.co`. Om komprimering inte går laddas originalet upp (≤ 2 GB).
- Kända begränsningar: stängs sidan under uppladdning börjar man om; spelare kan tekniskt spara den strömmade filen.

## Lagring
- Videor ligger i Supabase Storage (Pro-plan). De komprimeras i webbläsaren till 720p innan de laddas upp.
- Max 2 timmar per video. Kvoten är 20 GB per lag, som klubbadmin kan höja (samma modell som AI-kvoten).
- Laget-sidan visar hur mycket lagring som används. Videor raderas aldrig automatiskt.

## Behörighet
- **Ladda upp:** tränare och klubbadmin.
- **Se:** alla aktiva i laget. Inte via lagkod/läsläge, inloggning krävs alltid.
- **Ta bort:** den som laddade upp, lagets tränare och klubbadmin.

## Visningar, likes och kommentarer
- **Visning** = varje start från början (position 0). Att spola eller fortsätta räknas inte.
- **Vem som tittat:** listan ser bara tränare och klubbadmin. Den visar namn, första tittning och hur långt in personen kom (%). Spelare ser bara antal visningar och antal likes.
- **Likes:** ett hjärta per person och video. Tränare ser vem som har gillat.
- **Kommentarer:**
  - Varje kommentar får en tidsstämpel automatiskt, och man klickar på den för att hoppa dit i videon.
  - Platt lista sorterad efter tid i videon. Alla i laget kan skriva.
  - Man kan ändra sin egen kommentar (markeras "ändrad") och ta bort sin egen. Tränare och klubbadmin kan ta bort alla.

## Information per video
- Titel (obligatorisk) och typ: Match, Träning eller Övrigt.
- Datum (förifylls från filen) och motståndare vid match.
- Beskrivning (valfri).
- **Kopplade kombinationer** med valfri tidsstämpel. Kombinationsvyn visar "Videor där vi kör den här".

## Uppladdning
- Fungerar från dator och mobil.
- Komprimering och uppladdning sker samtidigt i bitar, och uppladdningen fortsätter efter nätavbrott.
- Förloppsindikator, och varning om man försöker lämna sidan.
- Man kan klippa start och slut innan uppladdningen.
- Om webbläsaren inte kan komprimera laddas originalet upp, så länge det är under 2 GB. Annars ber appen användaren att byta till en dator.

## Delning i klubben
- Samma modell som Klubbens kombinationer:
  - Tränare kan publicera i lag där de också är tränare. Klubbadmin kan publicera i alla lag.
  - Videon delas och kopieras inte. Den räknas mot ursprungslagets kvot.
- I mottagande lag visas taggen "Från <lag>".
- Kommentarer och visningsstatistik hålls per lag.
- Kopplade kombinationer visas bara om kombinationen också finns i det mottagande laget.

## Notiser
- Fliken "Videor" har en badge med antalet osedda videor, och osedda videor har taggen "Ny" på kortet.
- Vid uppladdning finns ett valfritt mejl till laget (rutan är inte förvald, egen text kan skrivas). Det skickas via Resend från noreply@e-playbook.org.
- Inga mejl om kommentarer eller likes.

## Spelare (analysverktyg)
- Hastighet 0,25×, 0,5× och 1×.
- Hoppa ±5 sekunder, även med piltangenterna. Bild för bild när videon är pausad.
- Loopa ett avsnitt mellan A och B.
- Tidslinje med markeringar för kommentarer, kombinationer och ritningar.
- Helskärm och liggande läge på mobil.
- **Ritfunktion (bara tränare):**
  - Verktyg: pil, cirkel, linje, frihand och spelarring. Färger: röd, gul och vit.
  - Ritningen sparas som vektorer på en tidpunkt, med valfri text.
  - Vid uppspelning pausar videon automatiskt vid ritningen. Det går att stänga av ("Pausa vid ritningar").
  - Den som ritade, tränare och klubbadmin kan ändra och ta bort.

## Integritet
- Ingen nedladdningsknapp för spelare. Strömning sker via tillfälliga signerade länkar som gäller ett par timmar.
- Tränare kan ladda ner videor (till exempel för projektor utan nät).
- Vid första uppladdningen visas en informationstext om samtycke, och tränaren bockar i att den har läst.
- När ett konto raderas försvinner personens kommentarer, likes och visningshistorik. Videorna ligger kvar.

## Efter Videos
- Påminn Johan om **övningsbanken**.
