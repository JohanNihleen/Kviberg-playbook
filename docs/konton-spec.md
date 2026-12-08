# e-Playbook – konton, föreningar och lag

Beslutat 2026-12-08 (grillning med Johan). Fas 1 byggs nu, fas 2 när fler föreningar kommer in.

## Struktur
- **Multi-tenant:** förening → lag → medlemskap. Varje förenings data är helt separat.
- **Roller:** plattformsadmin (Johan), klubbadmin (per förening), tränare och spelare (per lag).
  En person kan ha flera medlemskap (t.ex. tränare i F16 och spelare i A-herrar) och byter lag i appen.
- Flera tränare per lag med samma rättigheter; ingen separat assisterande-roll.

## Behörigheter
| | Spelare | Tränare | Klubbadmin |
|---|---|---|---|
| Se eget lags playbook | ✅ | ✅ | ✅ alla lag i föreningen (läsläge) |
| Se klubbiblioteket (fas 2) | – | ✅ | ✅ |
| Skapa/ändra/radera kombinationer | – | ✅ | – |
| Kopiera från / föreslå till klubbiblioteket (fas 2) | – | ✅ | godkänner/redigerar |
| Godkänna/ta bort spelare, lagkod, spelarlänk | – | ✅ | ✅ |
| Tillsätta tränare (tränarlänk, befordra spelare) | – | – | ✅ |
| Skapa lag | – | – | ✅ |
| Ordlista för Playbook AI (per förening) | – | ✅ | ✅ |
| Playbook AI | – | ✅ (kvot per förening/månad) | – |

## Komma in
- **Spelare:** lagets spelarlänk (delas i lagchatten) → skapar konto → väntar på tränarens godkännande.
  Tränaren kan generera en ny länk (den gamla slutar gälla).
- **Tränare:** tränarlänk från klubbadmin (gäller 7 dagar), eller klubbadmin befordrar en spelare.
- **Ungdom (U13 eller yngre):** laget markeras som ungdomslag på Laget-sidan. Bara då kan tränaren slå på en **lagkod** = unikt **lagnamn** (t.ex. kvibergs-p12, går att ändra) + fyrsiffrig **PIN**. Läsläge utan konto och utan personuppgifter. Spärr: 20 fel per IP per 10 min och 60 fel per lag per timme. (Johan 2026-12-08)
- **Förening (fas 2):** ”Registrera förening” → plattformsadmin godkänner. Till dess skapas föreningar manuellt.
- **Inloggning:** e-post + lösenord, bekräftelse via e-post, ”glömt lösenord”. Utskick från e-playbook.org (Resend).

## Personuppgifter
- Konto: e-post, lösenord (Supabase Auth), förnamn, efternamn, valfri profilbild.
- Per lag: valfritt tröjnummer och position (LW, LB, CB, RB, RW, LP, GK) – styr ”Min vy” och 3D-kameran.
- Profilbild: laddas upp av personen själv, syns bara för personens lag och klubbadmin, kan raderas.
- ”Radera mitt konto” tar bort konto, namn, bild och medlemskap direkt.

## Teknik (fas 1)
- Tabeller: `profiles`, `clubs`, `teams`, `memberships`, `club_admins`, `platform_admins`, `pending_grants`,
  `ai_usage`, `code_attempts`; `tactics` har `team_id` (PK = team_id + id).
- All dataåtkomst via SECURITY DEFINER-RPC:er som kontrollerar `auth.uid()`; tabellerna har RLS utan policys.
- Profilbilder i privat Storage-bucket `avatars/<user_id>/…`, läsbar via policy `can_see_user`.
- `pending_grants` (e-post → roll) tillämpas när kontot bekräftats – så tillsätts första admin/tränare.
- Edge Function `interpret` kräver inloggad tränare och räknar AI-kvoten (`ai_begin`/`ai_refund`).

## Migrering
Kvibergs HK → lag **A-herrar** får alla kombinationer och ordlistan. Gamla spelar-PIN:en blev först A-herrars lagkod, men stängdes av 2026-12-08 eftersom A-herrar inte är ungdomslag.
Admin-PIN:en tas bort. Johan blir plattformsadmin, klubbadmin för Kviberg och tränare för A-herrar.
Lagväljaren med 15 klubbar ersätts av föreningens egen färg och logga.

## Fas 2
Registrera förening + godkännande, klubbadmin-gränssnitt (lag, tränare, färg, logga), klubbibliotek.

## Klubben-sidan (byggd 2026-12-08)
Klubbadmin (och superadmin) når **Klubben** i kontomenyn:
- **Lag:** skapa, byt namn, ta bort (raderar lagets kombinationer och medlemskap), öppna.
- **Klubbadmins:** lista, ta bort (klubben måste ha minst en), bjud in via länk som gäller 7 dagar – den som öppnar den blir klubbadmin direkt.
- **Personer i klubben:** alla i klubbens lag; ändra roll per lag (spelare/tränare), godkänn väntande, ta bort ur lag, lägg till i fler lag.
- Superadmin (johan.nihleen@gmail.com) räknas som klubbadmin i alla klubbar men är inte tränare – kan alltså inte ändra kombinationer.

## Klubbens kombinationer (byggd 2026-12-08)
- Sida `#klubbkomb` i kontomenyn för tränare och klubbadmin. Den visar alla lags kombinationer i klubben, märkta "Skapad av <lag>" och "Även i <lag>". Man kan filtrera per lag, välja Anfall/Försvar och söka.
- **Publicera i fler lag** gör en delning, inte en kopia: ursprungslaget äger kombinationen och ändringar syns i alla lag.
  - Tränare kan publicera sitt lags kombinationer i lag där de också är tränare.
  - Klubbadmin kan publicera allt i alla lag.
  - Att ta bort en delning får ursprungslagets tränare, mottagande lagets tränare eller klubbadmin göra.
- I mottagande lag syns kombinationen med taggen "Från <lag>". Den går bara att läsa (ingen Redigera). En tränare kan trycka **Gör egen kopia** och får då en fristående kopia i sitt lag.
- Spelare ser som förut bara sitt eget lag (egna och delade kombinationer). Lagkoden fungerar på samma sätt.
- Teknik (sql/07_club_tactics.sql):
  - Tabellen `tactic_shares(src_team, tactic_id, team_id)` har FK till tactics med cascade.
  - `team_tactics(team)` slår ihop egna och delade kombinationer. Delade får id `s<8 hex>-<id>` plus `src_team`/`src_team_name`/`src_id`.
  - RPC:er: `club_tactics(p_club)` och `tactic_publish(p_src_team, p_id, p_team, p_on)`.
