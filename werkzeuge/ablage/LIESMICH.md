# Projekte aus der Ablage → Kapazitätsplanung

Liest die Projektordner ab 2027 und legt `ablage.json` ins private Daten-Repo. Keine Daten in diesem Ordner.

- `ablage-lesen.py` – liest `/Volumes/GersterCAD-Projekte/10_Projekte-JJJJ` (ab 2027, ältere nur über die Zeile `AUCH=` im Command), auch Sammelordner wie `27-100_Kunde` mit `27-101_…`. Angaben aus `00_Projekt/projekt.txt`, Positionen aus `02_Positionen/NNN_Bezeichnung` (ohne `000_Allgemein` und Vorlage). Nur lesen, nur Python 3.
- `Ablage-Veroeffentlichen.command` – Doppelklick: holt das Daten-Repo (`~/gcad-daten/gcad-kapazitaet-daten`), schreibt `ablage.json`, schiebt nur diese Datei. Kein Force.
- `Ablage-automatisch-einschalten.command` / `…-ausschalten.command` – Mo–Fr 7:30 und 12:30 von selbst (launchd), Protokoll in `~/Library/Logs/gcad-ablage.log`.

Die App schlägt neue Projekte unter Projekte → „Neu aus der Ablage“ vor (Übernehmen / Ignorieren) und ergänzt bei übernommenen Projekten neue Positionsordner. Gelöscht wird nie etwas.
