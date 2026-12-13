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

## Kvar att göra
1. Ikoner och startbild: `assets/icon-only.png` (1024 px) finns; generera med `npx @capacitor/assets generate` (bättre källbild än 512 px önskas).
2. Riktig push (APNs/FCM) via `@capacitor/push-notifications` + tillägg i `push`-funktionen.
3. Universella länkar/App Links (`.well-known/apple-app-site-association`, `assetlinks.json`).
4. Butiksmaterial: integritetspolicy, åldersklassning, skärmbilder, testkonto för Apples granskning.
