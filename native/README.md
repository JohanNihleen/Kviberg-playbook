# e-Playbook som app (iOS + Android)

Samma webbapp som app.e-playbook.org, paketerad med Capacitor 9. Webbkoden ändras som vanligt i `../src` och byggs med `../build.sh`.

- App-id: `org.eplaybook.app` · Namn: `e-Playbook` · Utgivare: Johan (privat utvecklarkonto)
- I appen är `NATIVE` sant (se `src/app1.js`): inbjudningslänkar pekar på https://app.e-playbook.org/, service worker och webbpush används inte.

## Krav på datorn
- Xcode (App Store) – för iOS. Kör sedan `sudo xcode-select -s /Applications/Xcode.app`.
- Android Studio – för Android (har med Java och Android SDK).

## Kommandon (i den här mappen)
- `npm install` – första gången
- `npm run sync` – bygg webben och kopiera in i båda apparna
- `npm run ios` / `npm run android` – bygg, synka och öppna i Xcode / Android Studio

## Klart
- Ikoner och startbilder (genererade från `../logo.png`; en skarpare källbild av klubbmärket ger skarpare ikon).
- Push: `@capacitor/push-notifications`. Appen sparar enhetens token med `push_native_save` (tabell `push_native`); `push`-funktionen skickar via APNs (iOS) och FCM (Android). Xcode-byggen (sandlåda) känns igen automatiskt.
- Länkar till app.e-playbook.org öppnar appen (iOS Associated Domains i `App.entitlements`, Android App Links i manifestet) och Androids bakåtknapp går bakåt i appen.

## Kvar att göra
1. **Apple (när utvecklarkontot finns):** skapa en APNs-nyckel (.p8) under Certificates, Identifiers & Profiles → Keys. Lägg in Supabase-hemligheterna `APNS_KEY` (filens innehåll), `APNS_KEY_ID` och `APNS_TEAM_ID`. Byt `TEAMID` i `well-known/apple-app-site-association` och lägg filen på webbplatsen som `/.well-known/apple-app-site-association`.
2. **Android (när Play-kontot finns):** skapa ett Firebase-projekt, lägg `google-services.json` i `android/app/` (krävs innan push kan slås på i Android-appen) och lägg tjänstkontots JSON som Supabase-hemligheten `FCM_SERVICE_ACCOUNT`. Fyll i SHA-256 från Play Console i `well-known/assetlinks.json` och lägg den som `/.well-known/assetlinks.json`.
3. Butiksmaterial: integritetspolicy, åldersklassning, skärmbilder, testkonto för Apples granskning.

## Butiksmaterial (native/store/)
- `integritetspolicy.md` – utkast; fyll i kontaktadress, granska, publiceras sedan på /integritet (krävs av både Apple och Google).
- `butikstexter.md` – namn, undertitel, nyckelord, beskrivning, granskaranteckningar.
- `integritetsuppgifter-butiker.md` – svar till Apples "App Privacy" och Googles "Data safety".
- `skarmbilder/ios-6.9/` (1320×2868, iPhone 6,9") och `skarmbilder/android/` (1080×1920). Tagna med demodata, inga riktiga spelare.

## Butiksfixar (2026-12-13)
- iOS: texter för kamera/mikrofon/bilder, ITSAppUsesNonExemptEncryption=false, bara iPhone (TARGETED_DEVICE_FAMILY=1), App/PrivacyInfo.xcprivacy.
- Egen logga (förslag C): native/assets/logo.svg + logo-mark.svg; ikoner/startbilder/PWA-ikoner genererade från den.
- Blockera (user_blocks) och anmäl kommentarer/media (content_reports) – tränarna hanterar under Laget. "Kontakta oss" i Min profil. AI-rutorna säger att texten går till Anthropic.
- Användarvillkor: utkast i store/anvandarvillkor.md. Rutan vid Skapa konto är avstängd (TERMS=false i src/acct.js) tills villkoren är godkända och publicerade på /villkor.
