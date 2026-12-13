# Integritetsuppgifter till butikerna

*UTKAST – underlag för formulären "App Privacy" (App Store Connect) och "Data safety" (Play Console).*

## Gemensamt
- Spårning / reklam: **Nej** (ingen spårning mellan appar, ingen reklam, ingen försäljning av data)
- Kryptering under överföring: **Ja** (HTTPS)
- Användaren kan radera sitt konto i appen: **Ja**

## Apple – "App Privacy"
Alla typer nedan: **kopplade till användaren**, **används inte för spårning**, syfte **App Functionality**.

| Datatyp (Apples namn) | Vad det är |
|---|---|
| Contact Info → Name | För- och efternamn |
| Contact Info → Email Address | Inloggning och e-postnotiser |
| User Content → Photos or Videos | Uppladdad media, chattbilder, profilbild |
| User Content → Emails or Text Messages | Chattmeddelanden |
| User Content → Other User Content | Kommentarer, ritningar, kombinationer, övningar, pass |
| Identifiers → User ID | Konto-id |
| Usage Data → Product Interaction | Vilka videor/pass man sett, lästa chattar |

Inte insamlat: Location, Contacts, Health, Financial Info, Browsing History, Search History, Purchases, Diagnostics (ingen kraschrapportering i nuläget), Device ID för reklam.

## Google – "Data safety"
| Kategori | Typ | Insamlad | Delad* | Syfte | Valfri? |
|---|---|---|---|---|---|
| Personal info | Name | Ja | Nej | App functionality, Account management | Nej |
| Personal info | Email address | Ja | Nej | App functionality, Account management, Developer communications | Nej |
| Personal info | User IDs | Ja | Nej | App functionality | Nej |
| Messages | Other in-app messages | Ja | Nej | App functionality | Ja |
| Photos and videos | Photos, Videos | Ja | Nej | App functionality | Ja |
| App activity | App interactions | Ja | Nej | App functionality | Nej |
| App activity | Other user-generated content | Ja | Nej | App functionality | Ja |
| Device or other IDs | Device or other IDs (pushtoken) | Ja | Nej | App functionality (notiser) | Ja |

*"Delad" betyder överföring till tredje part för egna ändamål; leverantörer som behandlar data åt oss (Supabase, Resend, Anthropic, Apple/Google push) räknas inte som delning.

## Åldersgräns
- Innehåller användargenererat innehåll och chatt mellan användare → svara **Ja** på frågorna om "user-generated content" och "messaging/chat" i Apples och Googles frågeformulär.
- Moderering finns: rapportera meddelanden, tränare kan ta bort meddelanden, man kan bara chatta inom sitt lag.
- Ingen målgrupp "barn" (appen ska inte ligga i barnkategorin); yngre spelare använder lagkoden som inte har chatt.
