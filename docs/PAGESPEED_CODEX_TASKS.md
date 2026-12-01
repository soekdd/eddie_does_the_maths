# PageSpeed-Prüfung: Befunde und Codex-Aufträge

Geprüft: `main` bei `809b8ab7b8472cdd584f73988deeddf118d12beb` und der [vom Autor verlinkte Desktop-Bericht](https://pagespeed.web.dev/analysis/https-eddies-world-math/bgye5u0uigf0cb26vgskla?utm_source=search_console&form_factor=desktop&hl=de).

Der Bericht zeigt 63 Leistung, 97 Barrierefreiheit, 96 Best Practices und **100 SEO**. Die folgenden Performance-Befunde sind deshalb keine fehlgeschlagenen SEO-Basisprüfungen. Es liegen keine CrUX-Felddaten vor; die Messwerte sind ein einzelner Lighthouse-Laborlauf.

| Messwert im Bericht | Ausgangswert |
| --- | --- |
| First Contentful Paint | 0,4 s |
| Largest Contentful Paint | 2,9 s |
| Total Blocking Time | 280 ms |
| Cumulative Layout Shift | 0,142 |
| Speed Index | 2,3 s |
| Netzwerktransfer insgesamt | 6.099 KiB |

## In diesem PR umgesetzt

- Das Welcome-LCP-Bild lädt mit `loading="eager"` und `fetchpriority="high"`. Andere Bilder bleiben standardmäßig lazy.
- Der vorhandene Thumbnail-Build erzeugt zusätzlich Bildabmessungen. `AniImage` und von `ImageZoomer` ersetzte HTML-Bilder geben diese schon beim SSG aus. Der Browser kann vor dem Download Platz reservieren. Originalbilder für die Zoomansicht bleiben unverändert.
- WebP-Vorschaubilder verwenden Qualität 70 statt 82 bei unveränderter Maximalbreite von 360 px. Ein Konfigurationsstempel invalidiert vorhandene Thumbnail-Caches bei Änderungen der Encoder-Einstellungen.
- Das Favicon bekommt eine 64-px-Vorschau. Browser-Favicon, Home-Link und Eddie-Kommentar verwenden sie; die kleinen Bilder erhalten feste Abmessungen. Der Home-Link ist bereits benannt, sein dekoratives Bild hat deshalb einen leeren Alternativtext.
- Schwierigkeits-Tooltips erhalten explizite zugängliche Namen.
- Für die erst im Browser eingeblendeten Buch-Tabs wird die Höhe von 44 px plus 16 px Abstand im statischen Layout reserviert.
- Die Änderungszeit verwendet bei SSG und im Browser dieselbe Zeitzone (`Europe/Berlin`). Das beseitigt diese konkrete mögliche Quelle für Hydration-Abweichungen, ohne zu behaupten, damit seien alle Hydration-Fehler behoben.
- Zusätzlich bei der Quellcodeprüfung gefunden: Das erzeugte HTML hatte auf lokalisierten Seiten `lang="en"`. `RouteSeoHead` setzt die Sprache nun aus der Route; der interne schwedische Routencode `se` wird im HTML zu `sv`. Auch die clientseitige Sprachumschaltung verwendet `sv`.

Vergleich mit identischem Sharp-Encoder über `src/book1/*/*.webp`: 1.738.356 Byte vorher, 1.292.662 Byte nachher (−25,6 %, 445.694 Byte weniger). Das ist die Summe der generierten Kapitelvorschaubilder, keine Messung des Erstaufruf-Transfers. Das kleine Icon ist 1.390 statt 51.766 Byte groß. Keine neue Lighthouse-Punktzahl wird daraus abgeleitet.

Validierung: Dependency-Installation per `npm ci`; Vite-Produktionsbuild und kompletter ViteSSG-HTML-Build erfolgreich (95 statische HTML-Seiten). Für den HTML-Prüflauf wurde ausschließlich der `onFinished`-PDF-Hook über die Build-API überschrieben; PDFs wurden nicht neu erzeugt. Die vier statischen Welcome-Sprachversionen wurden auf `lang`, Hero-Abmessungen, Ladepriorität, Tab-Platzhalter und Favicon-Pfad geprüft. Ein lokaler Browseraufruf aus der separaten Browserumgebung erreichte den Testserver nicht; Browser-Hydration und eine neue Lighthouse-Messung sind daher noch nicht validiert.

## Größere Aufgaben: diese Prompts einzeln ausführen

### 1. Priorität hoch: JavaScript und CSS nach Bedarf laden

```text
Arbeite in soekdd/eddie_does_the_maths auf dem aktuellen main und beachte AGENTS.md.
Ziel: Den initialen Download und die Hauptthread-Arbeit der Welcome-Seite deutlich reduzieren, ohne SSG, direkte Kapitelaufrufe, Mathematik, Mehrsprachigkeit oder PDF-Export zu beschädigen.

Befund: Der Desktop-PageSpeed-Bericht meldet 1.334 KiB übertragenes App-JavaScript, davon geschätzt 644 KiB ungenutzt, 1,7 s JS-Ausführung und 73 KiB ungenutztes CSS. src/router.js importiert fast alle Kapitel synchron. ContentIndex.vue und App.vue importieren Routenmetadaten aus demselben Modul; Kapitel und Metadaten hängen damit zusammen. src/utils/i18n.mjs importiert und parst sämtliche YAML-Dateien eager. App.vue bindet ForumThreadPocketBase.vue und MarkdownDownload.vue synchron ein. Die Welcome-Seite lädt bereits giacggb und cbi mit.

Erstelle zuerst eine Bundle- und Netzwerk-Baseline für /math/en/ und /math/de/ (übertragene gzip/Brotli-Größen getrennt von Rohgrößen). Trenne Kapitel-Metadaten von Komponentenauflösung, verwende Vue-Router-Lazy-Imports und löse dabei die Importzyklen auf. Untersuche anschließend Kapitel-/Sprachkataloge, KaTeX, Forum/Tiptap, Three.js und Mathematik-Engines. Lade nur benötigte Teile; Metadaten, Titel und Suchmaschinen-HTML müssen weiter beim SSG vollständig vorhanden sein. Dynamische Imports allein reichen nicht, wenn ein anderer eager Import dieselben Module wieder in den Einstieg zieht. CSS für nur selten verwendete Module soll nicht die Welcome-Seite blockieren; Vuetify/Katex-Klassen nicht blind per Purge entfernen.

Akzeptanz: Welcome lädt keine nicht benötigten Kapitel-Engines/Editoren; initiales App-JS ist gegenüber der Baseline deutlich kleiner. Alle zuvor erzeugten statischen Routen bleiben vorhanden. Prüfe direkte Aufrufe und Client-Navigation für Welcome, O1, DG, BA, RC und QC, Sprachwechsel, Forum, KaTeX und mindestens einen PDF-Export. Dokumentiere neue Bundle-Größen und Unterschiede im Request-Waterfall. Prüfe benötigte Source Maps gesondert; ihre Veröffentlichung ist kein SEO-Fix.
```

### 2. Priorität hoch: Hydration und verbleibende Layout Shifts

```text
Arbeite in soekdd/eddie_does_the_maths auf dem aktuellen main und beachte AGENTS.md.
Reproduziere den Konsolenfehler "Hydration completed but contains mismatches." im Produktions-SSG, nicht nur mit dem Vite-Devserver. Im ursprünglichen Desktop-Bericht beträgt CLS 0,142. Als betroffene Elemente erscheinen section#interactiv und div.mainBackdrop. Der PR hat Bildabmessungen, einen Tab-Platzhalter und eine feste Zeitzone ergänzt; messe daher zunächst die verbleibenden Fehler neu.

Prüfe insbesondere: Der ViteSSG-Hook in src/main.js liest router.currentRoute vor der ersten fertigen Navigation; das i18n-Modul besitzt einen globalen locale-Ref, während SSG mehrere Routen erzeugt. Die Sprachinitialisierung liest localStorage/navigator; der Root-Pfad /math/ führt eine sprachabhängige Weiterleitung aus. App.vue setzt die Sprache nochmals in einem unmittelbaren Watcher. Vergleiche bei parallelen SSG-Läufen Seitentitel, Body-Sprache, html lang, Datumsangaben und Route. Prüfe Vuetify-Instanz/IDs, client-only-Komponenten, Breakpoints und EinsteinHatFill (ResizeObserver, Größenwechsel und polygonbasierte Animation).

Behebe Ursachen mit deterministischem Initialzustand und gegebenenfalls pro App isoliertem Zustand. Ersetze den sichtbaren SSG-Inhalt nicht pauschal durch ClientOnly und unterdrücke keine Warnungen mit data-allow-mismatch. Die gewünschte Weiterleitung nach Browser-/Nutzersprache muss konsistent mit dem ausgelieferten Root-HTML sein.

Akzeptanz: Keine Hydration-Warnungen beim direkten Öffnen von /math/, /math/de/, /math/en/, /math/sv/, /math/fi/ und repräsentativen Kapiteln; prüfe Desktop und Mobile, helle/dunkle Systemdarstellung und unterschiedliche Browserzeitzonen. Alle Sprachvarianten müssen im statischen HTML korrekt sein (Schwedisch: sv). Zeichne Layout-Shift-Einträge auf und vergleiche unter gleichen Bedingungen. Ziel CLS < 0,1. Dokumentiere verbleibende Trade-offs.
```

### 3. Priorität mittel: Animationen und Index-Bilder aus dem Ladepfad nehmen

```text
Arbeite in soekdd/eddie_does_the_maths auf dem aktuellen main und beachte AGENTS.md.
Untersuche src/components/AniImage.vue, Welcome.vue und ContentIndex.vue. AniImage holt bei hasAnimation direkt nach onMounted die komplette MP4 als Blob; welcome.mp4 ist etwa 3,49 MB groß. ContentIndex setzt CSS-Hintergrundbilder auf sämtliche Kacheln und lädt zusätzlich über new Image() alle Bilder zur Canvas-Helligkeitsanalyse. Deshalb würde loading=lazy an einem einzelnen <img> das Problem nicht vollständig lösen.

Entkopple die Animationen vom initialen Bildaufbau. Erhalte das statische Motiv und die Zoomfunktion. Spiele Animationen nur nach Sichtbarkeit und einem geeigneten Startsignal ab; prüfe prefers-reduced-motion und Save-Data. Verhindere doppelte Downloads, parallele Animationen für Vorschau/Zoom sowie übrig gebliebene Fetches/Object-URLs bei Navigation. Offscreen-Kacheln sollen ihre Bilder bedarfsgerecht laden, die Links und Titel jedoch weiterhin im SSG-HTML enthalten. Verlege die Helligkeitsanalyse möglichst in den bereits existierenden Sharp-Build und liefere das Ergebnis als Metadaten aus; prüfe Lesbarkeit der hellen und dunklen Beschriftung.

Akzeptanz: Keine MP4 und keine Offscreen-Bildserie während des kritischen Erstaufbaus; sichtbare Motive erscheinen zuverlässig. Teste Scrollen, Öffnen/Schließen des Zoomdialogs, Routenwechsel, Reduced Motion, Save-Data und langsame Verbindung. Vergleiche Requests/Transfer vor und nach der Änderung und prüfe, dass keine neuen Layout Shifts entstehen. Vermeide eine feste lange Verzögerung nur zur Verbesserung des Lighthouse-Scores.
```

### 4. Priorität mittel: Cache-Regeln am tatsächlichen Webserver

```text
Arbeite zunächst lesend an soekdd/eddie_does_the_maths und prüfe die echte Hosting-Konfiguration von eddies.world, sobald sie im Arbeitskontext verfügbar ist. Im Repository ist nur das Deployment per SSH/rsync nach /var/www/soek.de/eddie/math dokumentiert (.github/workflows/build.yml), keine Webserver-Konfiguration. Ermittle daher zuerst, ob Nginx, Apache, ein Reverse Proxy oder CDN die Response-Header setzt. Eine _headers-Datei im Vite-public-Ordner ist bei diesem Setup keine nachgewiesene Lösung.

Der Desktop-Bericht meldet fehlende Cache-TTL für ca. 2.659 KiB eigene Ressourcen und 22 KiB Matomo. Bereite für den tatsächlich eingesetzten Server konkrete Regeln vor: /math/assets/ mit Vite-Inhaltshash darf langfristig public und immutable gecacht werden. /math/thumbnails/ hat stabile Dateinamen und darf ohne Fingerprinting nicht ein Jahr immutable bekommen; verwende zunächst begrenzte TTL plus ETag/Last-Modified oder implementiere Content-Hashes samt aktualisierter Manifest-Verweise. HTML, Locale-Root/Redirects und Fehlerseiten müssen nach Deployments zeitnah aktualisiert werden. PocketBase-Kommentare und API-Antworten nicht pauschal öffentlich cachen. Matomo liegt auf einem separaten Host und braucht eine eigene geprüfte Regel. Prüfe Brotli/gzip für JS/CSS/HTML/WASM.

Liefere eine konkrete Konfigurationsänderung für das erkannte Serverprodukt und einen Reload-/Rollback-Plan. Spiele sie erst ein, wenn der Arbeitsauftrag auch den Serverbetrieb umfasst. Akzeptanz: curl -I und wiederholte GETs belegen korrekte Cache-Control-, Validator- und Content-Encoding-Header für HTML, gehashte Assets und Thumbnails. Teste einen Deployment-Wechsel ohne veraltete Vorschaubilder, direkte Kapitelaufrufe und bestehende Sprachweiterleitungen.
```

## Einordnung weiterer Hinweise

- CSP, HSTS, COOP, XFO/`frame-ancestors` und Trusted Types stehen im Bericht als Sicherheitsprüfungen. Nicht jede dort aufgeführte Prüfung ist ein fehlgeschlagenes, punktwirksames Audit. Diese Header brauchen wegen PocketBase, Matomo, WASM und eingebetteter Inhalte eine eigene Kompatibilitätsprüfung; nicht blind aktivieren.
- Der experimentelle Bereich „Agentisches Browsing“ steht bei 0/2. Das ist kein SEO-Score. Zunächst Layout und Barrierefreiheit beheben; WebMCP ist für diese Website keine Voraussetzung für gute SEO.
- Strukturierte Daten sind eine manuelle Zusatzprüfung. Der Bericht weist keinen konkreten JSON-LD-Defekt nach. Eine gültige Basisbewertung sagt nichts über Vollständigkeit von Canonicals, hreflang oder die tatsächliche Indexierung aller Kapitel aus.
- ESLint ließ sich nach frischem `npm ci` nicht starten: `eslint.config.mjs` importiert `@typescript-eslint/eslint-plugin`, das im Projekt nicht als Dependency vorhanden ist. Das ist ein vorhandenes Tooling-Problem und kein bestandener Check.
- Nach Merge muss der manuelle Workflow „Build and deploy math“ auf dem neuen Stand laufen. Ein PR allein aktualisiert die Live-Seite nicht. Erst danach denselben PageSpeed-Test für Desktop und Mobile wiederholen; neue Werte sind vor dem Deployment nicht belegt.
