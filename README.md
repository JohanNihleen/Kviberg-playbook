# Kviberg Playbook

Taktikbok för Kvibergs Handbollsklubb: animerade anfalls- och försvarstaktiker på en halvplan (rutnät A–T × 1–15), tidslinje per position och en editor för admin.

- **Sida:** `index.html` – en enda statisk fil, körs på GitHub Pages.
- **Data:** Supabase-projektet *Kviberg* (`rqmiagzfetlrnztrttmz`). Tabellerna `tactics` och `settings` är stängda (RLS utan policies); sidan når dem bara via funktionerna `get_playbook`, `save_tactic`, `delete_tactic` och `set_pins`, som kontrollerar PIN-koden på servern.
- **Koder:** spelar-PIN och admin-PIN sparas hashade i `settings` och byts under *Inställningar* på startsidan (inloggad som admin).

Nyckeln i `index.html` är Supabase publishable key – den är menad att ligga öppet i en webbsida.
