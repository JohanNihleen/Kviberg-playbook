# Videor – spec (grillad med Johan 2026-12-08)

**Status:** alla tre stegen byggda 2026-12-08.

## Teknik steg 1
- `sql/08_videos.sql`: videos, video_views, video_likes, teams.video_quota_gb, profiles.video_terms_at, privat bucket `videos` (2 GB/fil; projektets globala gräns höjd till 2 GB i dashboarden).
- Lagringsvägar: `<team>/<video>.mp4` och `<team>/<video>.jpg`. Storage-policies via video_obj_read/write/delete.
- RPC: videos_list, video_create (reserverar kvot), video_ready, video_update, video_delete, video_view_start/pos, video_like, video_stats, video_terms_accept, team_video_quota_set, club_video_usage. Avbrutna uppladdningar räknas mot kvoten i 24 h.
- Frontend `src/video.js`: mediabunny 1.66.5 (CDN) komprimerar till H.264 720p 1,2 Mbit/s + AAC 96 kbit/s, 60 fps → 30. Skriver till OPFS (annars minnet). Egen TUS-klient (6 MB bitar, återupptar vid nätfel) mot `<ref>.storage.supabase.co`. Om komprimering inte går laddas originalet upp (≤ 2 GB).
- Kända begränsningar: stängs sidan under uppladdning börjar man om; spelare kan tekniskt spara den strömmade filen.

## Teknik steg 2
- `sql/09_videos_step2.sql`: video_comments (per lag), video_tactics (kopplingar med valfri tid, FK till tactics), video_shares (delning; video_in_team räknar in delade), videos.notified_at.
- RPC: video_comments/_add/_edit/_delete, video_links/_link_add/_link_delete, tactic_videos (kombinationsvyn), video_share_info, video_publish (av = lagets kommentarer raderas), video_home (mejllänk byter till rätt lag), videos_unseen (badge, via team_playbook.vnew).
- Kopplade kombinationer lagras mot ursprungskombinationen (lag + id) och visas i ett mottagande lag bara om kombinationen finns där (egen eller publicerad), med samma id-schema som team_tactics.
- Edge Function `video-notify` (verify_jwt av): video_notify_begin med användarens JWT, mottagare via video_notify_data (bara service role), Resend batch från noreply@e-playbook.org, ett mejl per mottagare. Kräver secret **RESEND_API_KEY** (Johan lägger in själv); utan den svarar funktionen no_mail_key och appen visar "Mejl är inte inställt än".
- En visning räknas fortfarande bara vid start från början; öppnar man via en tidsstämpel (#v-<id>@<sek>) räknas den inte förrän man startar om.

## Teknik steg 3 (ritningar)
- `sql/10_video_drawings.sql`: video_drawings (per lag, som kommentarer; avpublicering tar bort lagets ritningar). RPC video_drawings, video_drawing_save (ny eller ändra), video_drawing_delete. Bara tränare/klubbadmin i laget ritar, ändrar och tar bort; alla aktiva i laget ser.
- Formen sparas som vektorer: `[{k:'a'|'l'|'c'|'f'|'r', c:'r'|'y'|'w', p:[x,y,…]}]` med koordinater 0–1 i videobilden, så ritningen hamnar rätt oavsett skärmstorlek. Max 80 former och 60 kB per ritning.
- SVG läggs exakt över videobilden (svarta kanter räknas bort). Autopaus kontrolleras både per bildruta (requestAnimationFrame) och via timeupdate, eftersom webbläsare stoppar bildruteloopen i bakgrundsflikar.
- "Pausa vid ritningar" sparas per enhet. Egen helskärmsknapp (hela spelaren med ritningar) där webbläsaren stöder det; iPhone har bara videons egen helskärm, och där syns inte ritningarna.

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
