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
5. Bei Bedarf Fachbegriffe ins [Glossar](#glossar) aufnehmen.

## Glossar

`AppFrame` erkennt Begriffe in `bookPart` und `descriptionPart` automatisch, auch in Texten mit `v-html`. Trage neue Begriffe direkt in die passenden Sprachdateien unter [src/components/glossary](src/components/glossary) ein. Verwende in allen Sprachen denselben Schlüssel, zum Beispiel `bernoulliNumbers`. Die Kapiteltexte brauchen keine Markierung.

```yaml
bernoulliNumbers:
  term: Bernoulli-Zahlen
  aliases: [Bernoullizahlen]
  text: Mit dieser Zahlenfolge lassen sich Summen wie 1² + 2² + … + n² als Polynom in n schreiben.
```

`term` und `text` sind Pflicht. `aliases` ergänzt weitere Schreibweisen. Für ein Bild setzt du zusätzlich `image` auf einen Pfad relativ zu `public/` und ergänzt den übersetzten Alternativtext in `alt`. Ein Beispiel findest du unter `adaLovelace`.

Die Erkennung sucht ganze Begriffe innerhalb eines Textknotens und bevorzugt den längsten Treffer. Links, Code, Formeln und Bedienelemente bleiben unverändert. Mit `data-no-glossary` lässt sich ein weiterer Bereich ausnehmen.

Mit der Maus oder per Tab öffnest du die Erklärung. Klicken oder Tippen hält sie offen. Erneutes Auswählen, ein Klick außerhalb oder Escape schließt sie.

## Lizenz

Dieses Subprojekt `eddie_does_the_maths` steht unter der MIT-Lizenz.
Siehe `LICENSE`.
