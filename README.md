# Eddie rechnet (eddie_does_the_maths)

<p align="center">
  <img src="./src/images/welcome.webp" alt="Eddie rechnet" width="560" />
</p>

Mathe, aber in Eddie-Logik: kein trockenes Tafel-Gekrakel, sondern ein Plan. Mit Variablen. Und Auswegen.

Das hier ist eine kleine Vue/Vite-App, die Themen aus *Eddie rechnet* als interaktive Seiten baut.

## Was drinsteckt

- Vue 3 + Vite + Vuetify
- KaTeX für Formeln (aus `node_modules`, Fonts werden beim Build mitgenommen)
- Hash-Routing (`/#/...`), damit das Ding auch als statische Dateien funktioniert

## Entwickeln

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

Output landet standardmäßig in `@/dist/math/` (abhängig von `VITE_PUBLIC_BASE`).

## Deployment per GitHub Actions

Der Workflow `Build and deploy math` startet bei jedem Push auf `main`. Über **Actions → Build and deploy math → Run workflow** lässt er sich auch manuell starten. Er baut `dist/math/` und überträgt nur diesen Ordner nach `soek.de:/var/www/soek.de/eddie/math/`.

Für das Repository werden die Secrets `DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS` und `DEPLOY_USER` benötigt. Optional kann die Variable `DEPLOY_PORT` gesetzt werden (Standard: `22`). Der Deploy-Job nutzt die Umgebung `production`.

Mit `./setDeployEnd.sh` richtest du die drei Secrets in `production` ein. Dafür brauchst du Schreibzugriff auf die GitHub-Secrets, einen funktionierenden SSH-Zugang zu `soek.de` und den geprüften Hostschlüssel in `~/.ssh/known_hosts`. Das Skript erzeugt beim ersten Aufruf den Schlüssel `~/.ssh/eddie_does_the_maths_production`, beschränkt dessen Serverzugriff auf das Mathe-Verzeichnis und prüft ihn vor dem Hochladen. Weitere Aufrufe verwenden denselben Schlüssel.

PDFs (`dist/.pdf-cache/math`) und Thumbnails (`public/thumbnails`) werden mit einem Schlüssel aus den Build-Eingaben zwischengespeichert. Ein erneuter manueller Lauf mit unveränderten Eingaben verwendet denselben Cache.

## Neue Themen hinzufügen (Checkliste)

1. Neues Thema mit zweistelligem Kürzel unter `src/book<n>/<Kürzel>/<Kürzel>.vue` anlegen.
2. Route in `src/route-meta.js` eintragen und `meta.book` setzen.
3. Den Titel in die jeweilige Sprachdatei eintragen oder `meta.title` setzen. `meta.index` und `meta.order` bestimmen die Aufnahme und Position im Index.
4. Formeln über `<Katex ... />` reinwerfen.
5. 
## Lizenz

Dieses Subprojekt `eddie_does_the_maths` steht unter der MIT-Lizenz.
Siehe `LICENSE`.
