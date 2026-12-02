# Kviberg Playbook

Taktikbok för Kvibergs Handbollsklubb: animerade anfalls- och försvarstaktiker på en halvplan (rutnät A–T × 1–15), tidslinje per position och en editor för admin.

- **Sida:** `index.html` – en enda statisk fil, körs på GitHub Pages. Lägg klubbloggan som `logo.png` bredvid.
- **Data:** Supabase-projektet *Kviberg* (`rqmiagzfetlrnztrttmz`). Tabellerna `tactics` och `settings` är stängda (RLS utan policies); sidan når dem bara via funktionerna `get_playbook`, `save_tactic`, `delete_tactic`, `set_pins` och `save_glossary`, som kontrollerar PIN-koden på servern.
- **Koder:** spelar-PIN och admin-PIN sparas hashade i `settings` och byts under *Inställningar* på startsidan (inloggad som admin).
- **Smart editor:** admin beskriver en rörelse i text → Edge Function `interpret` (`supabase/functions/interpret`) kontrollerar admin-PIN och ber Claude (Sonnet 5.5) skriva taktiken i editorns textformat. Nyckeln ligger som secret `ANTHROPIC_API_KEY` i Supabase. Klubbens ordlista redigeras under *Inställningar*.
- **Format (v2):** fri tid i sekunder – `markers` (steg med kommentar) och `clips` (spring/studs/fint/spärr/markera/pass/skott per spelare). Gamla stegbaserade taktiker konverteras automatiskt.

Nyckeln i `index.html` är Supabase publishable key – den är menad att ligga öppet i en webbsida.
