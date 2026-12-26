# Bilder für das Glossar

## Bildnachweise

Die vier folgenden Vorlagen stammen aus Wikimedia Commons. Sie wurden proportional verkleinert und als WebP gespeichert. Die verlinkten Dateiseiten dokumentieren den jeweiligen Rechtehinweis.

| Datei | Motiv und Urheber | Quelle und Freigabe |
| --- | --- | --- |
| [adaLovelace.webp](adaLovelace.webp) | Porträt von Ada Lovelace, Alfred Edward Chalon, 1840 | [Gemeinfrei](https://commons.wikimedia.org/wiki/File:Ada_Lovelace_Chalon_portrait.jpg) |
| [analyticalEngine.webp](analyticalEngine.webp) | Versuchsmodell der Analytical Engine im Science Museum London, Foto von Daderot | [CC0 1.0](https://commons.wikimedia.org/wiki/File:Analytical_engine_trial_model,_Charles_Babbage,_1834-1871_-_Science_Museum,_London_-_DSC05565.jpg) |
| [casioFx7000G.webp](casioFx7000G.webp) | Casio fx-7000G, Foto von ML5 | [Vom Urheber gemeinfrei freigegeben](https://commons.wikimedia.org/wiki/File:Casio_fx-7000G_FullLength.JPG) |
| [charlesBabbage.webp](charlesBabbage.webp) | Porträt von Charles Babbage, Thomas Dewell Scott, 1871 | [Gemeinfrei](https://commons.wikimedia.org/wiki/File:Charles_Babbage_1860.jpg) |

Die übrigen Bilder sind eigens für dieses Glossar gezeichnete Diagramme und Skizzen. Sie beruhen auf den Beispielen der Glossartexte und verwenden keine fremden Bildvorlagen.

## Einbindung

Die WebPs sind für eine Anzeige bis 96 × 128 CSS-Pixel in doppelter Auflösung ausgelegt. Der Build kopiert sie ohne erneute Kompression nach `public/thumbnails/images/glossary/`. Der Browser lädt das jeweilige Bild beim Öffnen des Glossareintrags.

Der Dateiname entspricht dem Schlüssel in den [Sprachdateien](../../components/glossary). Alle Sprachen verwenden denselben Bildpfad und einen eigenen Alternativtext.

```yaml
  image: thumbnails/images/glossary/angleBisector.webp
  alt: Ein Strahl teilt den Winkel in zwei gleich markierte Teilwinkel.
```
