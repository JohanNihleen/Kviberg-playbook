# Gruppchatt och anhöriga – spec

Beslutad med Johan 2026-12-12. Byggs i ett svep (inte stegvis).

## 1. Anhöriga

- Ny roll **anhörig** (memberships.role = 'relative'). Egen inloggning med konto, precis som spelare.
- **En anhöriglänk per lag**, som ligger bredvid spelarlänken i lagets inställningar. Där finns knappar för att kopiera och dela, en QR-kod och "Ny länk" (den gamla slutar då fungera). Länken har inget slutdatum.
- Så här går man med:
  1. Öppna länken.
  2. Skapa konto eller logga in.
  3. Skriv sitt namn.
  4. Välj **vilka spelare** man hör till (en eller flera).
  5. Status är "Väntar på godkännande" tills en tränare har godkänt.
- Tränaren ser "Lisa – vill bli anhörig till Anna" i medlemslistan. Tränaren kan godkänna, neka och ändra vilka spelare den anhöriga är kopplad till.
- Den anhöriga visas som "Lisa (Annas förälder)".
- Ett konto kan vara anhörig i flera lag. Man går med via varje lags länk.
- Ett konto har en roll per lag. En tränare som också är förälder i laget syns som tränare.
- Om alla kopplade spelare lämnar laget stängs den anhörigas tillgång till laget av automatiskt.

## 2. Publikt

- Bara **videor och bilder i Media** kan vara Publikt. Kombinationer, övningar och pass kan aldrig bli publika.
- Bara **tränare och klubbadmin** kan märka något Publikt. Det kan göras vid uppladdning eller på videons sida.
- Allt är **privat som standard**, även befintliga videor.

## 3. Vad anhöriga ser

- Menyn har **Feed, Media och Chatt**. Start, Kombinationer, Träning och Övningar visas inte. Anhöriga landar i Feed.
- Feed och Media visar bara publika videor och bilder.
- På en publik video eller bild kan anhöriga titta, gilla, se antal gillningar och se 👥 vilka som är med.
- Anhöriga kan **inte**:
  - se eller skriva kommentarer;
  - se ritningar eller tidsmarkeringar;
  - se "Vem har tittat";
  - ladda ner.
- Ett delat kort i chatten visar bara innehåll som mottagaren har rätt att se.

## 4. U13 (ungdomslag, teams.youth)

- Spelare i ungdomslag har **bara lagchatten**. De har inga privata chattar och inga grupper, och kan inte skapa grupper.
- Lagchatten i ett ungdomslag är **bara aktiv om minst en tränare** är med i laget. Annars är den låst och visar en förklaring.
- Spelare i ungdomslag kan **aldrig ladda upp**:
  - ingen plusknapp i Feed;
  - inget "Lägg till" i Media;
  - inga bilder i chatten.
  - Spärren gäller även i databasen.

## 5. Chattar

- **Lagchatt** (automatisk): tränare och spelare. Anhöriga har aldrig tillgång.
- **Anhörigchatt** (automatisk): tränare och anhöriga, inga spelare.
- Klubbadmin kan läsa båda.
- **Privata chattar**, ett till ett, i samma lag:

| | Spelare | Tränare | Anhörig |
|---|---|---|---|
| Spelare | ✅ (❌ U13) | ✅ (❌ U13) | ❌ |
| Tränare | ✅ (❌ U13) | ✅ | ✅ |
| Anhörig | ❌ | ✅ | ✅ |

- **Egna grupper**:
  - Den som skapar en grupp får bara lägga till personer som hen får skriva privat med.
  - Tränare får blanda alla.
  - U13-spelare kan aldrig vara med i en grupp.
  - Den som skapar gruppen kan byta namn och lägga till eller ta bort personer.
  - En tränare kan ta bort personer ur, eller stänga, vilken grupp som helst i sitt lag.

## 6. Meddelanden

- Ett meddelande kan innehålla:
  - text och emoji, med klickbara länkar;
  - reaktioner;
  - svar på ett visst meddelande;
  - @namn;
  - delade appkort (video, kombination, pass), som visas bara för den som har rätt att se innehållet.
- **Bilder i chatten kan bara skickas av tränare och klubbadmin.** De syns bara för chattens deltagare och sparas privat i lagring.

## 7. Notiser

- Notiser finns **bara i appen**. Nya meddelanden kommer i realtid, och fliken Chatt visar ett märke med antal olästa.
- Det finns ingen pushnotis och inget mejl, inte heller vid @.

## 8. Moderering

- Den som skriver kan alltid ta bort sitt eget meddelande. Då står det "Meddelandet togs bort".
- Man kan redigera i 15 minuter. Meddelandet märks då "redigerad".
- Tränare kan ta bort meddelanden i lagchatten, anhörigchatten och lagets grupper. Då står det "Borttaget av tränare".
- Privata chattar läses **bara av de två som deltar**. Tränare och klubbadmin kan inte läsa dem.
- Knappen "Anmäl" skickar meddelandet till lagets tränare.
- Den som lämnar laget tas bort ur lagets chattar. Det hen skrivit finns kvar.

## 9. Lagring och dataskydd

- Meddelanden och chattbilder **raderas automatiskt efter 12 månader**. Media påverkas inte.
- När ett konto tas bort raderas dess privata chattar. I gruppchattar visas hen som "Borttagen användare".
- Appen visar texten "Meddelanden sparas i 12 månader".

## Test

- Databasen testas med begin…rollback.
- Appen testas lokalt i mobilformat med låtsasdata.
- Ingenting sparas i A-herrar.
