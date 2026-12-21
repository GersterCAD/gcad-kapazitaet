# Kapazität von Gerster CAD

Web-App, mit der Joachim (Einzelunternehmer, CAD- und Innenausbauplanung) seine Aufträge nach Stunden plant: Auslastung der nächsten Wochen, passt eine Anfrage rein, wann ist sie realistisch fertig, Warnung bei zu vielen langen Wochen, Vorschläge zur Lösung.

Design-Vorlage: Claude Design Index A vom 27.10.2026, Folge-Entwurf Index B vom 28.10.2026 (`…/03_Design/26-10-28_Claude-Design_Index-B/Quelle_Design-Canvas/b/`, 18 Boards: Navigation, Timer, Projektseite, iPhone, Angebote, Angebot, Auftrag, Rechnung, Abrechnung, Nachkalkulation, Kunden, Projektliste, ProjektForm, Kalender, Einstellungen, Zustände, Datenmodell). Index B wird schrittweise umgesetzt, nach jedem Teil Joachims Freigabe.

## Quellen

- Anweisung: `GersterCAD-Firma/01_Unternehmen/03_Unternehmensentwicklung/Kapazitaetsplanung/02_Chat-Anweisungen/26-10-27_Anweisung_Claude-Code_Kapazitaetsplanung_Index-A.pdf`
- Entwurf (verbindlich): `…/Kapazitaetsplanung/03_Design/26-10-27_Claude-Design_Index-A/Quelle_Design-Canvas/` – `Main` = Übersicht, `Anfrage`, `Projekt`, `Einstellungen`, `Datenmodell`. Aufbau, Abstände, Farben und Texte genau so umsetzen. Die Rechenlogik in den `.dc.html` ist nur Beispiel.
- CI-Handbuch 1.9 (21.11.2026): `GersterCAD-Firma/04_Marketing-Vertrieb/01_Marke-CI/01_CI-Handbuch/26-11-21_GCAD_CI-Handbuch_v1.9.pdf`. Die Tabelle „CI-Regeln“ unten stammt noch aus 1.6 und ist gegen 1.9 nicht abgeglichen.
- Kopfzeile, Pillen, Labels und Statuschips sollen aussehen wie in Werk.ai (`~/werkai/renderer/styles.css`).
- `GersterCAD-Firma` ist die NAS-Freigabe `/Volumes/GersterCAD-Firma` (seit dem Umzug am 29.11.2026). Die alte Ablage unter `~/Vectorworks Cloud Services/` gilt nicht mehr.
- Chatanweisungen (gültig): `/Volumes/GersterCAD-Firma/00_Fundament/00_Chatanweisungen`. Austausch mit dem Leitstand: `00_Fundament/05_Quellen`.
- Übergabe an den Mac Studio: `…/Kapazitaetsplanung/02_Chat-Anweisungen/26-12-08_Anweisung_Uebergabe-Kapazitaetsplanung_v1.0.md`.

## Arbeitsregeln

- Joachim ist kein Programmierer: Rückmeldungen auf Deutsch, verständlich, kurz.
- Oberfläche und alle Texte Deutsch, per Du, kurze Sätze.
- Umsetzung in 8 Schritten (siehe Anweisung). Nach jedem Schritt kurz zusammenfassen und auf Joachims Freigabe warten.
- Keine eigene Gestaltung, die vom Entwurf abweicht. Verbesserungen kommen später aus der Nutzung.
- **Jede bewusste Abweichung wird dort dokumentiert, wo der Entwurf liegt** (Joachims Regel vom 21.11.2026): `…/03_Design/26-10-28_Claude-Design_Index-B/Abweichungen_Index-B.md`. Sonst meldet jede spätere Prüfung Entschiedenes wieder als offen.
- **Keine Daten in diesem Repo.** Es ist öffentlich (GitHub Pages). Kundennamen und Stunden nie committen, auch nicht in Beispieldaten mit echten Namen. Echte Daten nur im Browser (IndexedDB), in `kapazitaet-daten.json` (Export, per `.gitignore` ausgeschlossen) und im privaten Repo `gcad-kapazitaet-daten`.
- Nie automatisch Samstage oder lange Tage einplanen – immer nur als Vorschlag.
- Kein Werk.ai-Code. Keine fremden Schriften oder CDN-Bibliotheken, wenn es ohne geht.

## Aufbau

- Reines HTML, CSS und JavaScript (ES-Module), kein Build-Schritt. Veröffentlicht über GitHub Pages, Repo `gcad-kapazitaet`.
- `index.html` lädt `styles/ci.css` (CI-Farben, Schrift, Pillen, Chips, Karten), `styles/app.css` (Kopfzeile, Bereiche, Inhalt) und `js/app.js`.
- `js/app.js`: Kopfzeile, Navigation, Bereiche über die Adresse (`#/uebersicht`, `#/projekte`, `#/anfragen`, `#/kalender`, `#/einstellungen`).
  - Navigation nach Index B (`Navigation.dc.html`): Übersicht · Projekte · Angebote · (Abrechnung, sobald gebaut) · Kalender. Angebote hat den Umschalter „Anfragen · Angebote“ (Anfragen = Anfrage prüfen). Einstellungen als Zahnrad in der Kopfzeile.
  - Kopfzeile: Timer-Pille (läuft = dunkel mit Stopp, über 10 h = gelb „Timer prüfen“, sonst „… weiter“ mit dem zuletzt benutzten Projekt), ein Statuspunkt für die Verbindungen („Kalender“, später „· Lexware“), Zahnrad.
  - Bis 640 px (iPhone.dc.html): Seitentitel mit „‹“ statt Marke, Bereiche als Tab-Leiste unten mit Bildzeichen, laufender Timer als dunkle Leiste darüber (nicht auf der Projektseite des laufenden Projekts).
- `js/kern/`: Rechenkern **ohne Oberfläche** (kein DOM, kein `window`), damit er später in Werk.ai eingebunden werden kann. Tests in `tests/`.
- `js/ansichten/`: je Bereich ein Modul. `js/ui.js`: kleine DOM-Hilfen (`el()`).
- Daten: `js/kern/daten.js` (Struktur `schemaVersion: 2`, `leereDaten()`, `pruefeDaten()` für Laden/Import, berechnet `soll()`, `ist()`, `rest()`). Neue Version → `SCHEMA_VERSION` hochzählen und in `migriere()` umrechnen.
  - Ergänzungen zur Anweisung: Blockzeit hat `art` (`buero` | `entwicklung`, für die Farbe im Diagramm), `wochentag` ist eine Liste (1 = Mo … 6 = Sa), z. B. Entwicklung Mo und Mi = `[1, 3]`.
- `js/zustand.js`: aktiver Datensatz im Speicher, Änderungen nur über `aendern(fn)` (speichert sofort, meldet an die Ansichten). `js/speicher.js`: IndexedDB `gcad-kapazitaet` mit den Datensätzen `echt` und `beispiel` (mischen sich nie), `meta`, `sicherungen` (letzte 20).
- `js/austausch.js`: Export `kapazitaet-daten.json` (legt vorher automatisch eine Sicherung im Browser an), Import nur nach erfolgreicher Prüfung, alter Stand wird vorher gesichert.
- Beispieldaten: `js/kern/beispiel.js`, nur erfundene Namen. Beim allerersten Start aktiv, in Einstellungen → Daten abschaltbar. Kopfzeile zeigt dann den Chip „Beispieldaten“.
- Tests: `npm test` (Node, keine Abhängigkeiten).
  - Keine Tagesstände behaupten: Tests prüfen Verhalten, nicht die Zahl des Tages (kein `new Date()`, fester `heute`). Wird eine Zahl geprüft, steht im Kommentar, woher sie kommt.
  - Gegenprobe bei neuen Tests: zwei absichtliche Fehler in eine Kopie des Moduls einbauen – die Reihe muss rot werden.
  - Befunde über echte Daten an der Quelle prüfen (privates Repo, aktueller Stand), nicht an einer Kopie.

## Rechenkern (`js/kern/`, Einstieg `index.js`)

- `feiertage.js`: Feiertage BW je Jahr, Ostersonntag nach Gauß.
- `kapazitaet.js`: `tagesRechner()` – Tageskapazität = Regeltag (0 an Wochenende, Feiertag, Urlaub) − Blockzeiten − Termine nach Kalenderregel (`alle` | `ganztaegig` | `ignorieren`, `terminRegeln[uid].zaehltH` ersetzt Stunden). Ganztägige Termine belegen den ganzen Tag. Übernommene Vorschläge (Samstag, langer Tag, Kürzung) wirken hier.
- `planung.js`: `plane(daten, { heute, termine })` plant feste Projekte (Auftrag, läuft): fixierte Einplanungen zuerst, dann früheste Deadline → Priorität → Start, so früh wie möglich in die freie Zeit. Reicht es bis zur Deadline nicht: Rest als **Überlast** gleichmäßig vor der Deadline bis zum längsten Tag (Status `knapp`) – kein geplanter langer Tag, sondern ein Engpass, der Vorschläge auslöst. Reicht auch das nicht: regulär über die Deadline hinaus (`zuSpaet`). Vergangene Tage zeigen die gebuchte Zeit. `wochen()` fasst für Diagramm und Warnung zusammen, `warnung()`, `kennzahlen()`.
- `spaetest.js` (Leitstand t125): `spaetesterStart(daten, id, { heute, termine, plan })` rechnet rückwärts von der Deadline durch die freien Stunden aus `plane()` (plus die eigenen geplanten Stunden), bis das Restsoll gedeckt ist. Ergebnis `art` (`reicht` | `reichtNicht` | `vorbei` | `fertig` | `keineDeadline`), `spaetestens`, `fehlenH` und ein Satz („Wenn du nicht bis zum … wieder anfangen kannst, reicht es nicht mehr.“). Gilt auch für pausierte Projekte – die bleiben trotzdem aus `plane()` und `STATUS_FEST` heraus. `spaetesteStarts()` für alle (Auftrag, läuft, pausiert). Projektseite (ohne Entwurf, Abweichung dokumentiert): bei pausierten Projekten Kachel „Spätester Start“ statt Prognose, darunter Hinweisband mit dem Satz (pausiert immer, laufend nur bei knapp/zu spät; Chip rot = reicht nicht, gelb = in ≤ 14 Tagen).
- `offenepunkte.js` (Leitstand t34, Format abgestimmt 09.12.2026): `offene-punkte.json` im privaten Repo, geschrieben vom Leitstand (aus `projektstand.json`), nur Zahlen je Projektnummer: `{ stand, quelle, erfasst: [nr], projekte: { nr: { blockiert, aufgaben, entscheidungen, sonstige, aeltesteBlockade, aeltesterPunkt } } }`. `offenePunktePruefen()` behält nur Zahlen/Daten, `offenePunkteLage()` unterscheidet `keineDatei` | `nichtErfasst` | `nichtsOffen` | `blockiert` – **nicht erfasst ist unbekannt, nicht „nichts offen“** und wird ausdrücklich als „keine Daten“ gezeigt. Alter = Datum in `quelle` (Projektstand-Lauf), ab 3 Tagen „Stand vom …“. `langeBlockaden()` für „Deine Woche“ (> 14 Tage). Laden: `js/offenepunkte.js` (wie Kalender, meta `offenePunkte`), Beispiel `beispielOffenePunkte()`. Nie `leitstand.json` lesen (Abzug). Anzeige: Zeile im Hinweisband der Projektseite (Auftrag, läuft, pausiert), Engpässe im Wochenstart, „Prüfen“ im Wochenabschluss.
- `vorschlaege.js`: je Projekt mit Engpass in dieser Reihenfolge: verschieben (fixierte Einplanungen anderer Projekte, deren Deadline hält) → Entwicklung kürzen → Samstage → längere Tage. Jeder Vorschlag wird durchgerechnet (`loest`, `warnungDanach`). `uebernehmen()` legt ihn in `vorschlaegeUebernommen` ab, `rueckgaengig()` nimmt ihn heraus. Nie automatisch.
- `anfrage.js`: `anfragePruefen()` – drei Varianten (Regulär, Samstage, Längere Tage) mit den heute freien Stunden, ohne bestehende Projekte zu verschieben. Fertigtag: freie Stunden einer Woche gleichmäßig auf ihre Arbeitstage. Empfohlen = erste Variante, die den Wunschtermin hält.
- `lernwert.js`: Mittel aus (Ist − Schätzung) / Schätzung je Projektart, ab 3 abgeschlossenen Projekten.
- Beispieltermine (`beispielTermine()` in `beispiel.js`) ersetzen bei den Beispieldaten das Kalender-JSON. Die Beispieldaten sind so gewählt, dass die Anfrage aus dem Entwurf (56 h + 10 % ab KW 49) am Do 17.12.2026 fertig ist – bei Änderungen an `beispiel.js` den Test laufen lassen.
- Ergänzung zur Datenstruktur: Einplanungen haben eine `id` (für „verschieben“).
## Ansichten (`js/ansichten/`)

- `einstellungen.js`: Arbeitszeit (Stepper, Arbeitstage, Puffer-Regler), geblockte Zeiten, Urlaub und Feiertage, Kalender, Daten. Blockzeit und Urlaub: Kachel antippen = bearbeiten.
- `projekte.js`: Projektliste mit Filter (Aktiv, Anfragen, Abgeschlossen, Alle). `projekt.js`: Projektseite nach `Projekt.dc.html`. `projektformular.js`: anlegen/bearbeiten (`#/projekte/neu`, `#/projekte/<id>/bearbeiten`).
- `uebersicht.js`: Übersicht nach `Main.dc.html` – Kennzahlen, Warnband, Stunden je Woche (4 px je Stunde, schrumpft ab 60 h), Vorschläge (je Projekt höchstens einer pro Art; beim Verschieben der kleinste, der reicht; übernommene mit Rückgängig), diese Woche aus dem Kalender (Termine und Blockzeiten), Projektplan. Anfragen erscheinen gestrichelt mit der regulären Variante aus `anfragePruefen()` – jede Anfrage für sich, sie belegen sich gegenseitig nicht.
- `anfrage.js`: Anfrage prüfen nach `Anfrage.dc.html` (`#/anfragen` neu, `#/anfragen/<id>` gemerkte Anfrage). Empfohlen = erste Variante, die den Wunschtermin hält, sonst Regulär; Samstage zählen nicht, wenn sie in den Einstellungen aus sind. „Als Anfrage merken“ speichert ein Projekt mit Status Anfrage, „Als Auftrag einplanen“ mit Status Auftrag (Deadline = Wunschtermin, ohne Wunschtermin das reguläre Fertigdatum) und öffnet die Projektseite. Samstage oder lange Tage werden dabei nicht eingeplant – dafür gibt es danach die Vorschläge.
- Beispieldaten: Getränkebar hat fixierte Einplanungen in KW 45–48, damit Frankfurt knapp wird und Warnung und Vorschläge sichtbar sind.
- `kalender.js` (Ansicht): Woche und Monat mit Terminen, Blockzeiten und Meilensteinen. Termin antippen → `terminRegeln[uid].zaehltH` (eigene Stunden) und `projektId`. Mit Projekt wird ein Zeiteintrag mit `terminUid` angelegt (zählt als Ist) und beim Ändern ersetzt. Export der Meilensteine als `.ics`, danach `kalenderId` am Meilenstein („· Kalender“ in der Erinnerung).
  - B5 nach `Kalender.dc.html` (09.12.2026, Joachims Wahl nach Bildvergleich): Woche als Stundenraster 07–18 (`js/kern/tagesraster.js`: Spanne, Spuren für Überschneidungen), im Raster nur was eine Uhrzeit hat (Termine, Blockzeiten mit von–bis, Timer-Buchungen). Geplante Projekte, ganztägige Termine, Meilensteine und Zeit ohne Uhrzeit im Tageskopf. Mo–Fr, Sa/So nur wenn belegt. Seitenspalte „Termin“ (Editor) und „Woche gesamt“. Abweichungen dokumentiert.
- Für Liste, Formulare und den Bereich „Daten“ gibt es keinen Entwurf: nur Bausteine aus dem Entwurf verwenden (Karten, Zeilen, Pillen, Chips, Stepper, Schalter).
- Jede Änderung zeichnet die ganze Ansicht neu. Was nur die Oberfläche betrifft (offenes Formular, gewählte Position), liegt in Modulvariablen; `zustand.neuZeichnen()` zeichnet ohne Datenänderung. Knöpfe mit `data-fokus` bekommen nach dem Neuzeichnen den Fokus zurück.
- Löschen immer mit Rückfrage (`loeschKnopf`). Vor dem Löschen eines Projekts wird eine Sicherung angelegt.
- Regeln aus Schritt 4:
  - Samstag-Pille: an = Samstage dürfen vorgeschlagen werden (`samstagErlaubt: 'vorschlag'`), aus = nie. Nie automatisch.
  - Hat ein Projekt Positionen, ist die Schätzung die Summe ihrer Soll-Stunden. Soll je Position wird mit dem Projekt-Puffer angezeigt.
  - Neues Projekt mit Deadline bekommt den Meilenstein „Abgabe“ (Typ Deadline). Ändert sich die Deadline, wandert dieser Meilenstein mit.
  - Ergänzungen zur Datenstruktur: Meilenstein `notiz` (optional), Kalender `regelAn` (merkt die Regel, solange der Kalender ausgeschaltet ist).
  - Lernwert-Empfehlung: Abweichung in %, auf 0,5 gerundet, höchstens 20 %.
  - `verschiebbar` (Bürozeit) wird gespeichert, der Rechenkern nutzt es noch nicht.

## Kalender (Schritt 7)

- Lesen: Der Browser darf iCloud nicht direkt abfragen (CORS). Eine GitHub Action im privaten Repo `gcad-kapazitaet-daten` holt die ICS-Adressen (Secret `KALENDER_QUELLEN`) und schreibt `kalender.json`. Vorlage und Anleitung in `daten-repo/` – dort liegen keine Daten. Die Action checkt dieses öffentliche Repo aus und startet `daten-repo/kalender-holen.mjs`.
- `js/kern/ics.js`: ICS lesen (Zeitzonen über `Intl`, Serien DAILY/WEEKLY/MONTHLY/YEARLY mit INTERVAL, COUNT, UNTIL, BYDAY, BYMONTHDAY, EXDATE, geänderte Einzeltermine; „frei“ und abgesagte Termine fallen weg) und Meilensteine schreiben (ganztägig, VALARM um 9 Uhr, UID `<id>@kapazitaet.gerster-cad.de`, steigende SEQUENCE).
- Termine in `kalender.json`: `{ uid, kalender, titel, ganztaegig, start, ende }`, zeitgebundene in UTC (ISO), ganztägige als Datum mit exklusivem Ende. Serientermine: `uid|YYYYMMDDTHHMM`.
- `js/github.js`: Zugang (Repo + Fine-grained-Token) nur lokal in `meta.github`, lehnt öffentliche Repos ab. `js/kalender.js`: holt `kalender.json` beim Start, alle 15 Minuten und beim Zurückkehren, speichert sie lokal (`meta.kalender`), nicht in den Kapazitätsdaten. Zum Ausprobieren auch als Datei ladbar.
- Kostenloser GitHub-Plan: 2.000 Action-Minuten im Monat für private Repos – deshalb läuft die Action nur Mo–Sa 6–21 Uhr, alle 2 Stunden (so im privaten Repo seit 02.12.2026).

## Abgleich zwischen Geräten (Schritt 8)

- Datei `kapazitaet-daten.json` im privaten Repo, nur der echte Datensatz (nie Beispieldaten). `js/abgleich.js` gleicht ab: beim Start, 2 s nach jeder Änderung, alle 5 Minuten, beim Zurückkehren in die App und wenn das Netz wieder da ist.
- `js/kern/abgleich.js`: Drei-Wege-Zusammenführung mit dem Stand des letzten Abgleichs (`meta.abgleich`: Daten + sha). Einträge je ID, Einstellungen je Feld. Nur auf einer Seite geändert → übernehmen. Auf beiden verschieden geändert (oder hier gelöscht, dort geändert) → **Konflikt**: der Abgleich hält an (`meta.abgleichKonflikt`), die App zeigt ein Hinweisband und in Einstellungen → Daten je Eintrag „Dieses Gerät“ / „Anderes Gerät“. Vor jedem Übernehmen wird gesichert.
- Schreiben über die GitHub-API mit sha: Hat ein anderes Gerät inzwischen geschrieben (409), wird neu geholt und zusammengeführt.
- Repos: `GersterCAD/gcad-kapazitaet` (öffentlich, GitHub Pages https://gerstercad.github.io/gcad-kapazitaet/) und `GersterCAD/gcad-kapazitaet-daten` (privat, Daten + Kalender-Action). Commits mit der Noreply-Adresse `345525017+GersterCAD@users.noreply.github.com`.

## Angebote (Index B: Angebote, Angebot, Auftrag)

- `js/kern/angebot.js`: `daten.angebote = [{ id, nummer ('AN 26-031', laufend je Jahr), datum, gueltigBis (+30 Tage), kunde, projektname, art, status (entwurf | versendet | angenommen | abgelehnt), stundensatz (überschreibt den Kunden), pufferImPreis, kopftext, fusstext, zahlungsbedingungen, positionen, projektId, angenommenAm, lexwareId }]`.
  - Position: `{ id, bezeichnung, beschreibung, grundH, abrechnung ('stunden' | 'pauschal'), pauschalpreis }`.
  - **Zulagen am Angebot wie im Kalkulator** (Joachim wollte sie einzeln sehen und schalten): `a.zulagen = [{ id, name, art ('fest' | 'prozent'), wert, an }]`. Fest = Stunden je Auftrag, Prozent = auf die Summe der Grundstunden. Verteilt nach Stundenanteil auf die Positionen (`pufferH(pos, a)`), geplant = Grund + Anteil. Vorlage `einstellungen.angebotZulagen` (Standard `STANDARD_ZULAGEN`: Auftrag anlegen 1 h, Materialeinstellungen 1 h, Kommunikation 3 %, Rücksprachen 8 %, Risiko 5 %, Rückläufer 20 %), im Angebot „Als Vorlage speichern“ / „Vorlage übernehmen“. Ältere Angebote mit Puffer je Position stellt `zulagenUmstellen()` beim Laden um.
  - Betrag = Satz × geplant (bzw. × Grund, wenn „Zulagen im Preis“ aus) oder Pauschalpreis. MwSt 19 %.
  - **Zwei Puffer (Joachims Entscheidung):** die Zulagen bilden das Soll. Beim Einplanen kommt der Planungspuffer 0–20 % als Projekt-Puffer obendrauf. 0 % ist erlaubt.
  - Karte „Zulagen“ hat keinen Entwurf (Bausteine: Schalter, Felder, Einheitknopf); sie steht am Rand bzw. über die volle Breite über Summen/Kapazität, schmal zweizeilig (Container-Query).
  - `angebotAnnehmen()`: legt ein Projekt (Status Auftrag) mit den gewählten Positionen an, `sollH` = geplante Stunden, `angebotPositionId` und `preis` an der Projektposition, `angebotId` am Projekt, Meilenstein „Abgabe“ bei Deadline. Nur Pauschal-Positionen → Pauschalprojekt. Nie Samstage oder lange Tage. `annahmeZuruecknehmen()` nur, solange keine Zeit gebucht ist.
- `js/ansichten/angebote.js`: `#/angebote` (Liste mit Kennzahlen und Filter), `#/angebote/<id>` (bearbeiten, speichert sofort – deshalb kein „Speichern“-Knopf), `#/angebote/<id>/auftrag` (Auftrag einplanen, grauer Hintergrund wie im Entwurf). Positionen bis 1180 px als Karten, am iPhone Summe und Aktion unten fest.
- „An Lexware Office übertragen“ legt einen Angebotsentwurf an (`lexwareAngebot()` wie im Kalkulator: jede Position als 1 × Pauschal mit ihrem Preis, Zulagen, Gewinn und Rabatt stecken anteilig darin, 0-€-Positionen fallen weg, Hinweis „Alle Preise netto …“ in der Bemerkung). Noch offen: „PDF ansehen“ (macht Lexware), Kopf-/Fußtext-Vorlagen.
- Beispieldaten: drei erfundene Angebote (Entwurf, versendet, abgelehnt).
- **Rechnung des Kalkulators** (Anweisung 09.11.2026): `a.aufgabenTypen = [{ id, name, minuten }]` (Kopie der Vorlage `einstellungen.angebotAufgabenTypen`, feste Standard-IDs), `a.gewinnProzent`, `a.rabattH`, Position optional `aufgaben = [{ typId, menge }]`. `grundVon()` rechnet die Grundstunden daraus. Angebotspreis = Lohnsumme + Gewinn − Rabatt, Preis je Position nach Anteil an der Basis, die letzte Stunden-Position gleicht den Rundungs-Cent aus (Joachims Entscheidung, Summe der Positionen = Angebotspreis). Gewinn und Rabatt ändern keine Stunden. Ohne beides läuft die alte Rechnung unverändert (`ohneGewinn()`), damit bestehende Angebote gleich bleiben. Schema 2: `migriere()` setzt Gewinn und Rabatt auf 0, ohne neue IDs (sonst Konflikte im Abgleich). Standard-Gewinn für neue Angebote `einstellungen.angebotGewinnProzent` (10 %). Tests: `tests/kalkulator.test.js`.
  - Import alter Kalkulator-Dateien (`js/kern/kalkulatorimport.js`, Knopf „Kalkulation importieren“ in der Angebotsliste): Datei nur als Text, letzter `var _s = {…}`-Stand per Klammerzählen, `JSON.parse`, Feld für Feld geprüft, nie ausgeführt. Ergebnis: neues Angebot, Status Entwurf. Test-Datei `tests/beispiel-kalkulation.html` nur mit erfundenen Namen.
  - Oberfläche: je Position Umschalter „Stunden · Aufgaben“ mit Tabelle (Typ, Menge, Minuten, Stunden; `aufgabenAn/Aus` behalten Mengen und eingetippte Stunden), Karte „Aufgaben-Typen“ (`aufgabenTypenEditor`, auch in Einstellungen → Abrechnung, dort auch der Standard-Gewinn), Summen mit Lohnsumme, Gewinn (%), Rabatt (h), Feld `a.projektleiter` im Kopf. `aendereAngebot` führt `grundH` nach (`grundAusAufgaben`).

## Rechnungen und Lexware Office (Index B: Abrechnung, Rechnung, Zustände)

- `js/kern/rechnung.js`: `daten.rechnungen = [{ id, projektId, art (stunden | pauschal | abschlag | teil), titel, erstellt, leistungVon, leistungBis, zeilen: [{ titel, beschreibung, menge, einheit, preis, betrag }], eintraege, netto, status, lexwareId, uebertragen, fehler }]`.
  - Status: `entwurf` (in der App) → `sendet` → `uebertragen` (Entwurf in Lexware) oder `fehler`; ohne Lexware `erledigt` („von Hand abgerechnet“). Beim Anlegen bekommen die Zeiteinträge `rechnungId` (nicht mehr offen), bei `uebertragen`/`erledigt` zusätzlich `abgerechnet`. Löschen gibt sie wieder frei.
  - Stunden: Zeilen aus `rechnungsZeilen()` („Planungsleistung Fr 23.10.“, darunter Positionen und Notizen), Satz × Stunden. Pauschal = Schlussrechnung (Positionspreise aus dem Angebot oder Pauschalpreis, abzüglich Abschläge und Teilrechnungen, schließt die offenen Stunden mit ab). Abschlag in % vom Pauschalpreis. Teilrechnung = gewählte Positionen mit Preis.
  - `offenUebersicht()`: je Projekt offene Stunden/Beträge, „länger als 30 Tage“.
- Ansichten (`js/ansichten/abrechnung.js`): Bereich **Abrechnung** (5. Tab) mit Umschalter Offen · Rechnungen (Nachkalkulation folgt), `#/projekte/<id>/rechnung` = Rechnung erstellen. Projektseite: „Rechnung erstellen“ in „Offen zur Abrechnung“.
- **Lexware Office über GitHub** (Joachims Entscheidung, sicherer als ein eigener Dienst): die App legt `lexware/auftraege/<id>.json` im privaten Repo ab, die Action `daten-repo/lexware.yml` (dort `.github/workflows/lexware.yml`, Secret `LEXWARE_API_KEY`) startet bei diesem Push, ruft `api.lexware.io` auf (`daten-repo/lexware.mjs`) und schreibt `lexware/ergebnisse/<id>.json`, `status.json`, `kontakte.json`.
  - Nur drei Arten: `rechnung` (POST /v1/invoices), `angebot` (POST /v1/quotations), `kontakte`. Immer ohne `finalize` → nur Entwürfe. Die Nutzlast wird in der Action aus erlaubten Feldern neu gebaut (`rechnungNutzlast`, `angebotNutzlast`), Datum in deutscher Zeit, Leistungszeitraum als `serviceperiod`. Fehler werden übersetzt, der Originaltext steht unter „Details“.
  - `js/lexware.js`: Aufträge ablegen, alle 15 s nach dem Ergebnis schauen (offene Aufträge in `meta.lexware`, überleben Neuladen), Kontakt-ID über den Kundennamen (`lexwareKontaktId` am Kunden geht vor). Mit Beispieldaten aus. Der API-Schlüssel kommt nie in die App (Abweichung vom Entwurf, dort Eingabefeld).
  - Kopfzeile: „Kalender · Lexware“ mit einem Punkt, rot bei Lexware-Fehler. Einstellungen: Karte „Lexware Office verbinden“ mit „Verbindung prüfen“ (= Auftrag `kontakte`).
  - Anleitung für Joachim: `Kapazitaetsplanung/04_Anleitungen/26-11-09_Anleitung_Kapazitaet-Neustart.pdf`, Abschnitt 6 „Lexware Office verbinden“ (die alte Einzelanleitung vom 28.10. liegt in `04_Anleitungen/zu_loeschen/`). Tests: `tests/lexware.test.js` (mit nachgebautem fetch).
- **Vorabzug** (`#/projekte/<id>/vorabzug`, 08.12.2026): `rechnungSeite(id, { vorabzug: true })` – gleiche Vorschau mit „Stunden gesamt“, nur „Drucken / PDF“ (kopiert die Vorschau in `.druckblatt`, Druck-CSS blendet `#app` aus). Legt nichts an, nichts an Lexware. Abweichung dokumentiert.
- Deeplink nach Lexware: `https://app.lexoffice.de/permalink/<invoices|quotations>/edit/<id>` (in `lexware.link()`).

## Nachkalkulation (Index B: Nachkalkulation, NachkalkUebersicht)

- Rechnet wie Joachims Werkzeug „Nachkalk“ (Kalkulator-Modul, Analyse: `Kapazitaetsplanung/05_Analyse/26-10-28_Analyse_Nachkalkulation.md`). `js/kern/nachkalkulation.js`:
  - Ist je Position aus den Zeiteinträgen. Zeit ohne Position wird nach Preisanteil verteilt, auf Positionen ohne eigene Buchung, sonst auf alle (Mischbetrieb). Zeit auf abgelehnten Positionen zählt nicht.
  - Erlös je Position: Preis aus dem Angebot, sonst Pauschalpreis nach Soll-Anteil, sonst Ist × Satz (Satz von Auftrag/Kunde, sonst Ziel-Satz als Annahme). Status `unverguetet` = Erlös 0, `abgelehnt` = fällt raus.
  - Kosten `daten.kosten = [{ id, projektId, art (material | fremd | reise | sonstiges), bez, datum, betrag, km?, positionNr, weiter }]`. Fahrt: Betrag = km × km-Satz beim Eintragen. Ohne Position nach Erlösanteil umgelegt.
  - Kennzahlen: DB, Marge, **Ist-Satz = DB ÷ Ist**, Soll-Satz, Gewinn (DB − Ist × Selbstkosten), nicht erlöste Mehrleistung, Break-even, Kapazitätsbindung.
  - **Ampel nach Joachims Regel** (nicht die 10-%-Regel aus dem Entwurf): grün ≥ Ziel-Satz, gelb deckt die Selbstkosten, rot darunter.
  - Einstellungen `einstellungen.nachkalk = { zielSatz, selbstkosten, jahresstunden, kmSatz }` (Standard ohne Joachims Werte, die trägt er selbst ein). Rechenhilfe Fixkosten ÷ Jahresstunden.
- Projektpositionen: `typ` (auftrag | nachtrag | regie), `status` (verguetet | unverguetet | abgelehnt), im Projektformular als „Art“. Das Formular behält beim Speichern alle Felder der Position (`preis`, `angebotPositionId` …).
- Ansichten (`js/ansichten/nachkalkulation.js`): `#/projekte/<id>/nachkalkulation` (Knopf „Nachkalkulation“ auf der Projektseite) und `#/abrechnung/nachkalkulation` (dritter Reiter unter Abrechnung). Laufende Projekte: „vorläufig“, Abweichung erst nach Abschluss. Ergebnisrechnung und Kostenformular ohne eigenen Entwurf.
- Später: Export Excel/PDF. Alte Aufträge aus dem Werkzeug werden nicht übernommen.

## Erweiterungen nach Index B (Joachims Wunschliste, ohne Entwurf, aus vorhandenen Bausteinen)

Reihenfolge: 1. Nachtrag beim Timer + Wochenstart/-abschluss · 2. Zahlungen aus Lexware, Liquiditätsvorschau, Angebote nachfassen · 3. Urlaub/Was-wäre-wenn, Siri-Kurzbefehl, Termin vorbei → buchen, Jahresziel.

- **Nachtrag beim Timer** (`js/kern/nachtrag.js`): Knopf „Nachtrag“ im laufenden Timer (ab jetzt oder rückwirkend seit Start), „War Nachtrag“ nach dem Stoppen (umbuchen), „+ Nachtrag“ im bereiten Timer. Neue Position `N1`, `N2` … mit `typ: 'nachtrag'`, `status: 'verguetet'`, Soll 0 h.
  - Nachtrag und Regie **ohne eigenen Preis** werden nach Stunden abgerechnet, auch im Pauschalprojekt (`nachStundenPosition()`): eigene Zeilen in der Schlussrechnung, in `offenUebersicht()` (`nachtragH`, Art „Pauschal + Nachtrag“), Erlös in der Nachkalkulation = Ist × Satz.
- **Deine Woche** (`js/kern/woche.js`, `js/ansichten/woche.js`): Karte auf der Übersicht unter dem Warnband. Mo–Do Wochenstart (Deadlines/Meilensteine der Woche, Engpässe, Rechnungen > 30 Tage oder abgeschlossen, Angebote ohne Antwort seit 14 Tagen), Fr–So Wochenabschluss (gebucht je Tag gegen freie Zeit, Lücken > 1 h, Timer läuft noch, Nachtrag-Stunden, neu offen, nächste Woche). „Erledigt“ je Woche und Gerät in `meta.woche`.
  - Angebot bekommt beim Markieren als versendet `versendetAm`.
- **Zahlungsstand aus Lexware**: Die Action holt bei jedem Lauf (Push, morgens und mittags, „Zahlungsstand holen“ = Auftrag `zahlungen`) die Belegliste (`/v1/voucherlist`, Rechnungen und Abschläge der letzten 400 Tage, ohne Entwürfe, nur lesen) und schreibt `lexware/zahlungen.json`. `zahlungenUebernehmen()` hängt `r.lexware = { status, nummer, faellig, gesamt, offen, bezahltAm }` an die Rechnungen der App (`bezahltAm` = letztes Änderungsdatum in Lexware). Festgeschriebene Rechnungen lassen sich in der App nicht mehr rückgängig machen. `lexwareEntwurf(r)` = übertragen, aber noch nicht festgeschrieben.
- **Einnahmen** (`js/kern/einnahmen.js`, `js/ansichten/einnahmen.js`, `#/abrechnung/einnahmen`, vierter Reiter): brutto, 8 Wochen. Stufen `sicher` (in Lexware offen, zum Fälligkeitstag, überfällig extra), `bald` (App-Rechnungen noch nicht festgeschrieben, gearbeitete Stunden am Monatsende + Zahlungsziel), `geplant` (Pauschal-Rest zur Deadline, eingeplante Stunden je Monat × Satz). Alle Rechnungen aus Lexware zählen, auch die nicht aus der App. Zahlungsziel `einstellungen.zahlungszielTage` (7/14/30, Standard 14) in Einstellungen → Abrechnung. Beispieldaten: `beispielZahlungen()`.
- **Angebote nachfassen**: `nachfassen()` in `woche.js` (versendet bzw. zuletzt `nachgefasstAm` vor ≥ 14 Tagen). Hinweis über der Angebotsliste, Chip „nachfassen“ in der Zeile, auf der Angebotsseite Knopf „Nachgefasst“ (setzt die 14 Tage neu).
- **Was wäre, wenn** (`js/kern/planspiel.js`, `js/ansichten/planspiel.js`, `#/planspiel`, Knopf auf der Übersicht, „Passenden Urlaub finden“ in Einstellungen → Urlaub): `vergleichen()` rechnet auf einer Kopie (Urlaub `{ art: 'urlaub', von, bis }` oder Anfrage zusagen `{ art: 'zusagen', projektId }`) und vergleicht je Projekt Status, Fertigtag und Überlast. Schlechter = Status rutscht ab, ≥ 0,5 h mehr Überlast bei knapp/zu spät oder zu spät wird später. `urlaubFinden()` prüft Zeiträume ab Montag (1–3 Wochen, nächste 26 Wochen, ab nächster Woche). Gespeichert wird nur mit „Urlaub eintragen“.
- **Siri-Kurzbefehle**: `#/timer/start/<Nummer oder Name>`, `#/timer/stopp`, `#/timer/weiter` (`stoppuhr.befehl()`, in `app.js` nach dem Laden und bei hashchange, danach `replaceState` auf die Projektseite). Einstellungen → „Kurzbefehle für Siri“ listet die Adressen zum Kopieren. Am iPhone öffnet „URL öffnen“ Safari, nicht die Home-Bildschirm-App (getrennter Speicher) – dort Safari auch mit GitHub verbinden.
- **Termin vorbei → buchen** (`js/kern/terminbuchung.js`, `js/ansichten/terminfrage.js`, Karte oben auf der Übersicht): Termine mit Uhrzeit, in den letzten 3 Tagen zu Ende, aus Kalendern mit `nachfragen` (Standard: der erste Kalender; Pille „nachfragen“ in Einstellungen → Kalender), ohne `projektId` und ohne `keinProjekt` an der Terminregel. Vorschlag über gleiche Wörter in Name/Kunde/Nummer. Buchen wie im Kalender (Terminregel + Zeiteintrag mit `terminUid`). „Kein Projekt“ setzt `keinProjekt: true`.
- **Jahresziel** (`js/kern/jahresziel.js`, `js/ansichten/jahresziel.js`, Leiste auf der Übersicht unter „Deine Woche“): `einstellungen.jahresziel = { umsatz, stunden }` (Einstellungen → Nachkalkulation). Umsatz netto aus Lexware (alle Rechnungen des Jahres ohne Storno) plus App-Rechnungen, die nicht in Lexware stehen (erledigt/übertragen). Stunden = gebuchte Stunden im Jahr. Strich = anteilig bis heute, Ampel grün ≥ anteilig, gelb ≥ 85 %, rot darunter.

## Projekte aus der Ablage (ab 2027, 21.12.2026)

- Joachims Wunsch: nicht doppelt pflegen. Neue Projektordner ab 2027 kommen in die App, alte nicht. Neue Projekte werden mit einem Klick übernommen, nicht ganz automatisch (in den Sammelordnern liegen viele kleine Projekte).
- Mac: `werkzeuge/ablage/` (`ablage-lesen.py`, `Ablage-Veroeffentlichen.command`, automatisch per launchd). Liest `10_Projekte-JJJJ` ab 2027 inkl. Sammelordner (`JJ-100_…` mit `JJ-101_…`), Steckbrief `00_Projekt/projekt.txt`, Positionen `02_Positionen/NNN_Bezeichnung` (ohne `000_Allgemein`, ohne `_Vorlage…`). Ältere Projekte nur über `AUCH=` im Command (`--auch`). Schreibt `ablage.json` ins private Repo (Muster wie `Stamm-Veroeffentlichen.command`: pull, nur diese Datei, kein Force).
- `js/kern/ablage.js`: `ablagePruefen()`, `neueAusAblage()` (nicht in der App, nicht ignoriert, nicht abgeschlossen), `ausAblageAnlegen()` (Status Anfrage bzw. Angebot laut Steckbrief, Positionen mit Ordnernummer und 0 h, `p.ablage = { nr, ordner, uebernommen }`), `ablageIgnorieren()` (`einstellungen.ablageIgnoriert`), `positionenErgaenzen()` (nur Projekte mit `p.ablage`, nie löschen). Laden: `js/ablage.js` (wie Offene Punkte, meta `ablage`), `app.js` trägt neue Positionen ein. Beispiel: `beispielAblage()`.
- Projektliste: Karte „Neu aus der Ablage“ (`js/ansichten/ablage.js`, Bausteine wie „Termin vorbei“).
- Angebot zum Projekt (`angebotAusProjekt()`, Knopf „Angebot erstellen“ auf der Projektseite bei Anfrage/Angebot): `a.ausProjektId`, Positionen mit `projektPositionNr`. `angebotAnnehmen()` ändert dann das bestehende Projekt statt ein neues anzulegen (Schalter „Angebotsstunden übernehmen“, aus = eingetragene Stunden bleiben, leere Positionen bekommen die aus dem Angebot; neue Positionen bekommen die nächste Hunderter-Nummer). `a.projektVorher` erlaubt Rückgängig. Projektseite: „Angebotsstunden übernehmen“ in Soll-Ist, wenn das Soll vom Angebot abweicht (`angebotsStundenAbweichung()`). Tests: `tests/ablage.test.js`.

## Sicherheit (Anweisung 09.11.2026, Teil B)

- **App-Sperre mit PIN** (`js/kern/pin.js`, `js/sperre.js`, `js/ansichten/sperre.js`, Karte in den Einstellungen): je Gerät, 6–12 Ziffern. Ist sie an, liegt der GitHub-Token nur im Tresor (`meta.sperre`, PBKDF2 600.000 Runden + AES-GCM), `meta.github` hat dann nur `{ repo, gesichert: true }`. Sperrt nach 5/15/30/60 Min. ohne Nutzung (Standard 30) und spätestens einmal am Tag, nicht bei jedem Start: Bis dahin liegt der nicht auslesbare Schlüssel in `meta.sperreSitzung`. Gesperrt zeigt `zeigen()` nur den Sperrbildschirm, Hintergrundabgleiche und Kurzbefehle warten. Ab 5 Fehlversuchen Wartezeit. „PIN vergessen“ löscht Zugang und alle Daten des Geräts (das private Repo bleibt). Die Planungsdaten im Browser sind nicht verschlüsselt.
- **Action-Code festgenagelt:** `daten-repo/lexware.yml` und `kalender.yml` holen dieses Repo mit `ref:` auf einen geprüften Commit, `actions/checkout` (v6.1.0) und `setup-node` (v6.5.0) auf Commit-SHA, beide laufen mit Node 24, die Skripte auch (`node-version: 24`). Neue Action-Versionen nur mit SHA eintragen und in beiden Repos gleich halten. Ändert sich `daten-repo/*.mjs` oder `js/kern/ics.js`, muss `ref:` in beiden Dateien nachgezogen und im privaten Repo aktualisiert werden – nur nach Joachims Freigabe.

## Index B nachziehen (ab 21.11.2026)

- Abgleich aller Boards: `03_Design/26-11-21_Index-B_Stand-der-Umsetzung.pdf` (Arbeitsliste in 8 Schritten, 30 offene Fragen).
- **A8 Kunden** (`js/kern/kunden.js`, `js/ansichten/kunden.js`, `#/kunden`, Umschalter Projekte · Kunden): Kundenstamm = Lexware. Kunde `{ id, name, stundensatz, kmPreis, nummer, lexwareKontaktId }`, Nummer und ID immer zusammen, Name aus Lexware. In der App nur Stundensatz und km-Preis (auf der Kundenseite und weiter in Einstellungen → Abrechnung). Beim Zusammenlegen zweier Schreibweisen bleiben Satz und km-Preis erhalten. **Keine Anschrift** (Joachims Entscheidung 22.11.2026, auch nicht später), stattdessen Link auf den Kontakt (`lexware.link('kontakt', id)`). Die Action bleibt unverändert.
  - `finde()` ist eine **genaue Übertragung** von `finde()` aus `20_GersterCAD/90_CAM-Scripts/gcad_kunden.py`: 1 ID, 2 Kundennummer, 3 Name genau, 4 `schluesselform()` (ohne Rechtsform/Umlaute/Satzzeichen), 5 erstes Wort nur als Vorschlag. Ändert sich die Python-Regel, hier gleich nachziehen. `zuordnen()` verknüpft nur bei „treffer“ (läuft in `lexware.kundenZuordnen()` nach jedem Lesen von `kontakte.json`), sonst Vorschlag zur Bestätigung (`bestaetigen()` über die Kundennummer). Neue Kunden-ID aus Lexware: `k-<lexwareId>` (gleich auf jedem Gerät).
  - Projekte und Angebote hängen über den Namen am Kunden (kein `kundeId`, Abweichung dokumentiert). `verknuepfen()` stellt den Namen überall um und legt zwei Schreibweisen desselben Kontakts zusammen.
  - Beim Senden an Lexware: `kontaktIdFuer()` nur bei eindeutigem Treffer, sonst Name ohne Kontakt.
  - Beispieldaten: `beispielKontakte()` (erfunden), `lexware.kontakte()` liefert sie bei Beispieldaten.
- **Verkaufte Stunden** (`verkaufteStunden()` in `js/kern/angebot.js`): geplante Stunden der übernommenen Angebotspositionen + vergütete Nachträge und Regie. Projektformular: „Summe x h“ und Chip „x h über Angebot“, darunter immer die Herkunft „verkauft x h = Angebot … + Nachträge … + Regie …“ (`verkaufteStundenTeile()`, Auflage 22.11.2026; Abweichung vom Board, dokumentiert).
- **Zeitstopper gestoppt nach Timer.dc**: „Gebucht“, Spanne, „Gemessen … gerundet auf …“, Rückgängig, Bearbeiten (`eintragAendern()` in `js/kern/timer.js`, nicht bei abgerechneten Einträgen), Neu starten. Notizfeld im Zustand bereit.
- iPhone: keine Timer-Leiste, wo `.mobil-aktion` steht (`js/app.js`).
- **Von Hand buchen mit Notiz und Fahrt** (09.12.2026, `js/kern/fahrt.js`, ohne Entwurf, Abweichung dokumentiert): Zeit als Stunden oder von–bis (gerundet nach `timerRundung`), Notiz, Fahrt *Keine · Fahrzeit · Kilometer*. Fahrt = eigener Zeiteintrag: `{ fahrt: 'zeit', stunden }` (zählt als Ist, Rechnung h × Satz) oder `{ fahrt: 'km', km, stunden: 0 }` (kein Ist, Rechnung km × km-Preis). `kmPreisVon()`: Kunde (`kunden[].kmPreis`) vor `einstellungen.kmPreis` (Einstellungen → Abrechnung) vor `nachkalk.kmSatz`. Rechnung: eigene Zeilen „Fahrzeit …“ / „Fahrtkosten …“ (`fahrtZeilen()`), bei Pauschal nur km (Fahrzeit steckt im Preis). An Lexware geht km als 1 × Pauschal mit „84 km × 0,90 €“ (die Action kennt nur Stunden/Pauschal). Tests: `tests/fahrt.test.js`.
  - **Besprechung** (09.12.2026, Joachims Wunsch): Pillen „Leistung“ Planung · Besprechung (zurück auf Planung nach dem Buchen), Zeiteintrag `art: 'besprechung'` (`leistungArt()`, `LEISTUNG_ART` in `fahrt.js`). `rechnungsZeilen()` fasst Besprechung nie mit Planungsleistung zusammen (Schlüssel enthält die Art), Titel „Besprechung Mi 09.12.“, Reihenfolge je Tag Planung → Besprechung → Fahrzeit → km. „Buchung ändern“ hat „Leistung“, km-Fahrten ändern dort die km (`eintragBearbeiten(..., { art, km })`).
- **Gebuchte Zeiten ändern** (08.12.2026): Projektseite → „Von Hand buchen“, Zeile antippen = Formular (`eintragFormular()` in `projekt.js`), Kern `eintragBearbeiten()` in `js/kern/timer.js` (Tag, von/bis beide oder keins, Stunden wie eingetragen, max. 24 h am Tag, abgerechnete gesperrt). Tests: `tests/zeitenaendern.test.js`. Abweichung dokumentiert.

## Zeitstopper (ersetzt Tyme)

- `daten.timer = { projektId, positionNr, notiz, start }` – höchstens einer, liegt in den Daten und kommt per Abgleich auf alle Geräte (zwei verschiedene Timer = Konflikt).
- `js/kern/timer.js`: Start (stoppt einen laufenden vorher), Stopp → Zeiteinträge mit `von`/`bis` und `quelle: 'timer'`, über Mitternacht je Tag getrennt, gerundet nach `einstellungen.timerRundung` (6, 15 oder 30 Min., Standard 15, mindestens eine Stufe, unter 1 Min. nichts). Anderes Ende für vergessene Timer (ab 10 h fragt die Projektseite).
- Oberfläche nach Index B (`js/ansichten/zeitstopper.js`): Karte „Zeitstopper“ oben auf der Projektseite mit vier Zuständen (bereit mit Positions-Pillen, läuft dunkel mit „Position wechseln“, gestoppt mit „Gebucht: … (von–bis)“ + Rückgängig/Neu starten, vergessen über 10 h mit Uhrzeit-Pillen, Vorschlag und „Verwerfen“). Buchen von Hand steht daneben unter „Von Hand buchen“.
  - `endeVorschlag()`: Ende des letzten Termins am Starttag, sonst Start + Regeltag, auf die volle Stunde aufgerundet. `stundenBis()` zeigt vorher, was gebucht würde.
  - Schnellstart: runder Startknopf in Projektliste und Projektplan (aktive Aufträge), am iPhone „Weiterarbeiten“ auf der Übersicht. Startet mit der zuletzt benutzten Position (`zuletztBenutzt()`), der zuletzt benutzte Knopf ist gefüllt.
- `js/stoppuhr.js`: Bedienung, „Rückgängig“ nach dem Stoppen (Buchung weg, Timer läuft weiter), Sekundenanzeige über `data-timer-lauf` ohne Neuzeichnen. Kopfzeile zeigt den laufenden Timer mit „Stoppen“ in jeder Ansicht.
- Später Lexware Office (Public API, Tarif XL vorhanden): Rechnungsentwürfe aus Zeiteinträgen. `von`/`bis`/`notiz` sind dafür schon da.
- `js/kern/abrechnung.js`: `rechnungsZeilen()` fasst offene Zeiteinträge (ohne `abgerechnet`) zusammen, nach `einstellungen.abrechnungZusammenfassen`: `tag` (Standard, Joachims Wunsch: je Tag und Projekt eine Zeile, damit viele kleine Einträge nicht kleinlich wirken), `tagPosition`, `einzeln`. Text: Datum · Positionen · Notizen. Einsteller in Einstellungen → Abrechnung, Vorschau „Offen zur Abrechnung“ auf der Projektseite. Nach der Übergabe bekommen die Einträge `abgerechnet` (Datum).
- Stundensätze und Pauschalpreise: `daten.kunden = [{ id, name, stundensatz }]` (Zuordnung über den Kundennamen im Projekt, später auch die Lexware-Kontakt-ID). Projekt: `abrechnungsart` (`stunden` | `pauschal`), `stundensatz` (überschreibt den Satz des Kunden), `pauschalpreis`. `stundensatz()`: Auftrag vor Kunde. Bei Pauschal zeigt die Projektseite den effektiven Stundensatz (Pauschalpreis / Ist). Joachim will künftig mehr pauschal abrechnen.

- PWA: `manifest.json`, `sw.js` (Netz zuerst, ohne Netz aus dem Cache). **Bei jeder neuen oder geänderten Datei `VERSION` in `sw.js` hochzählen und die Datei in `HUELLE` eintragen.**
- Schrift: Inter als woff2 in `schrift/` (OFL), nicht von Google laden. Bildzeichen in `bilder/`.
- Lokal starten: `python3 -m http.server 8130` im Repo, dann http://localhost:8130.

## CI-Regeln (aus CI 1.6, gegen 1.9 noch nicht abgeglichen)

| Rolle | Wert | Einsatz |
|---|---|---|
| Graphit | `#1D1D1F` | Text, Kapazitätslinie, gewählte Pillen |
| Hellgrau | `#F5F5F7` | Kacheln, Seitenspalten, Eingabebereich |
| Grau · Linie | `#6E6E73` · `#D2D2D7` | Nebentext und Labels · Trennlinien, Rahmen |
| Greige | `#D6D1CA` / `#ECE9E4` | Blockzeiten Büro / Entwicklung |
| Stahlblau | `#445F6E`, hell `#7C93A0`, `#B4C3CC` | einzige Akzentfarbe: Haupt-Button, Links, Projektbalken. Anfragen: gestrichelter Rand |
| Prüffarben | Grün `#1E7D3C`/`#EAF4EC` · Gelb `#6B4500`/`#FFEFC2` · Rot `#A1261B`/`#FBE9E7` | im Plan · knapp, Warnung · zu spät |

- Inter 400, 500, 600, keine Kursiven. Display 64/40 px, Überschrift 32/22 px, Einleitung 21/19 px, Fließtext 17 px (in der App 13–14 px), Label 11–12 px Versalien gesperrt.
- Abstände in 8er-Schritten. Karten Radius 12 px, Eingabefelder 8 px, Buttons vollständig gerundet, Linien 1 px.
- Keine Schatten außer bei schwebenden Elementen. Keine Verläufe, keine Emojis, keine Deko-Icons.
- Zahlen mit `tabular-nums` (Klasse `.zahl`), deutsches Zahlenformat (Komma).
- Klickflächen mindestens 44 px (Pillen sind 32 px hoch, die Klickfläche wird per `::after` erweitert).
- Bei Handybreite stapeln sich die Spalten, Diagramm und Zeitplan scrollen waagerecht in ihrem Kasten.
- Prüfen bei 390 px (iPhone), 1024 px (iPad) und 1440 px, mit Bildschirmfotos.
