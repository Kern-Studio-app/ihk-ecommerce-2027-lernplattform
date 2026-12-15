# EComPrep 2027 — IHK Lernplattform (Kaufmann im E-Commerce)

Umfassende mobile & Desktop-Lernplattform (PWA) für die IHK-Abschlussprüfung Teil 2 am **28.04.2027** (Rechtsstand April 2027).

## Enthaltene Module & Medien
- **12 zweistimmige Podcasts** (`audio/ep01.mp3` – `ep12.mp3`, insgesamt 72,7 Min.) mit Kapitel-Sprüngen & synchronem Transkript
- **8 HD-Erklärvideos** (`videos/vid01.mp4` – `vid08.mp4`, insgesamt 24,4 Min.)
- **8 hochauflösende Lernposter** (`graphics/gfx01..gfx08.png`) & **5 Live-Formelrechner** (inkl. Live-SVG-Break-Even)
- **245 SM-2-Karteikarten** + fertiges Anki-Deck (`downloads/IHK_ECommerce_AP2_2027.apkg` & `.csv`)
- **Altklausuren-Trainer** über alle **13 Jahrgänge (Sommer 2020 – Sommer 2026)**: 78 MC-/Rechenfragen, 26 offene Fälle + Englisch-Trainer
- **AKA-Katalog** (12 Prüfungsgebiete, 50 Handlungskomplexe, 28 Tiefen-Lernkapitel) & **19-Wochen-Lernplan** inkl. IHK-Notenrechner

## Direkt auf GitHub Pages veröffentlichen
1. Öffentliches Repository auf GitHub anlegen (z. B. `ihk-ecommerce-2027-lernplattform`).
2. Alle Dateien im Wurzelverzeichnis dieses Archivs (`index.html`, `.nojekyll`, `manifest.webmanifest`, `assets/`, `audio/`, `videos/`, `graphics/`, `downloads/`, `icons/`) direkt in den Branch `main` oder `gh-pages` hochladen.
3. Auf GitHub unter **Settings → Pages → Build and deployment** den gewählten Branch (`/` root) auswählen — fertig!

## Quellcode bearbeiten & neu bauen (`source_code/`)
Falls du später den React-/Vite-Quellcode unter `source_code/` anpassen möchtest:
```bash
mkdir -p source_code/public
cp -r audio videos graphics downloads icons manifest.webmanifest source_code/public/
cd source_code
npm install
npm run build
```
