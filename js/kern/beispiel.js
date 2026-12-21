// Beispieldaten zum Ausprobieren, angelehnt an den Entwurf Index A (Stand 27.10.2026).
// Alle Namen sind erfunden – dieses Repo ist öffentlich, echte Kunden gehören nicht hierher.

import { leereDaten, neueId } from './daten.js';
import { alsText, ausText, plusTage } from './datum.js';
import { neueZulagen, neueAufgabenTypen } from './angebot.js';

export function beispielDaten() {
  const d = leereDaten();
  const id = {};
  const projekt = (schluessel, p) => {
    id[schluessel] = neueId();
    d.projekte.push({ id: id[schluessel], prioritaet: 2, puffer: 10, positionen: [], ...p });
  };
  const meilenstein = (schluessel, datum, titel, typ, erledigt = false) =>
    d.meilensteine.push({ id: neueId(), projektId: id[schluessel], datum, titel, typ, erledigt, erinnerungTage: [7, 2] });
  const zeit = (schluessel, datum, positionNr, stunden, notiz = '', spanne = null) =>
    d.zeiteintraege.push({ id: neueId(), datum, projektId: id[schluessel], positionNr, stunden, notiz, ...(spanne ? { von: spanne[0], bis: spanne[1], quelle: 'timer' } : {}) });

  // Laufende Aufträge
  projekt('empfang', {
    nr: '26-041', name: 'Kanzlei Muster · Empfang', kunde: 'Kanzlei Muster', art: 'Werkplanung',
    status: 'laeuft', schaetzungH: 42, start: '2026-10-19', deadline: '2026-11-20', prioritaet: 1, farbe: '#445F6E',
    positionen: [
      { nr: '1', bezeichnung: 'Empfangstheke', sollH: 18 },
      { nr: '2', bezeichnung: 'Wandverkleidung', sollH: 12 },
      { nr: '3', bezeichnung: 'Garderobe', sollH: 8 },
      { nr: '4', bezeichnung: 'Details und Stückliste', sollH: 4 },
    ],
  });
  projekt('frankfurt', {
    nr: '26-044', name: 'Projekt Frankfurt', kunde: 'Beispiel Bau GmbH', art: 'Werkplanung',
    status: 'laeuft', schaetzungH: 54.5, start: '2026-10-26', deadline: '2026-11-27', prioritaet: 1, farbe: '#7C93A0',
    positionen: [
      { nr: '1', bezeichnung: 'Schrankwand Flur', sollH: 10 },
      { nr: '2', bezeichnung: 'Teeküche', sollH: 12 },
      { nr: '3', bezeichnung: 'Verkleidung IT', sollH: 8 },
      { nr: '4', bezeichnung: 'Besprechungstisch', sollH: 6 },
      { nr: '5', bezeichnung: 'Sideboards', sollH: 10 },
      { nr: '6', bezeichnung: 'Akustikpaneele', sollH: 8.5 },
    ],
  });
  projekt('bar', {
    nr: '26-047', name: 'Gastro Getränkebar', kunde: 'Gasthaus Beispiel', art: 'Werkplanung',
    status: 'auftrag', schaetzungH: 57, start: '2026-11-02', deadline: '2026-12-11', farbe: '#B4C3CC',
    positionen: [
      { nr: '1', bezeichnung: 'Theke', sollH: 24 },
      { nr: '2', bezeichnung: 'Rückbuffet', sollH: 16 },
      { nr: '3', bezeichnung: 'Werkplanung komplett', sollH: 17 },
    ],
  });

  // Anfrage, noch nicht fest
  projekt('cafe', {
    nr: '', name: 'Café Rösterei · Entwurf', kunde: 'Rösterei Beispiel', art: 'Entwurf',
    status: 'anfrage', schaetzungH: 56, start: '2026-11-30', deadline: '2026-12-18', prioritaet: 2, farbe: '',
  });

  // Abgeschlossen, für den Lernwert (3 × Werkplanung)
  projekt('alt1', { nr: '26-012', name: 'Praxis Beispiel · Empfang', kunde: 'Praxis Beispiel', art: 'Werkplanung', status: 'abgeschlossen', schaetzungH: 30, start: '2026-03-02', deadline: '2026-03-27', farbe: '' });
  projekt('alt2', { nr: '26-019', name: 'Büro Muster · Möblierung', kunde: 'Muster AG', art: 'Werkplanung', status: 'abgeschlossen', schaetzungH: 40, start: '2026-05-04', deadline: '2026-06-05', farbe: '' });
  projekt('alt3', { nr: '26-027', name: 'Laden Beispiel · Regale', kunde: 'Laden Beispiel', art: 'Werkplanung', status: 'abgeschlossen', schaetzungH: 24, start: '2026-07-06', deadline: '2026-07-24', farbe: '' });

  meilenstein('empfang', '2026-11-06', 'Freigabe Entwurf', 'meilenstein');
  meilenstein('empfang', '2026-11-20', 'Deadline Werkplanung', 'deadline');
  meilenstein('frankfurt', '2026-11-13', 'Pos. 1–3 an Kunde', 'meilenstein');
  meilenstein('frankfurt', '2026-11-27', 'Deadline Abgabe', 'deadline');
  meilenstein('bar', '2026-11-27', 'Theke freigegeben', 'meilenstein');
  meilenstein('bar', '2026-12-11', 'Deadline Werkplanung komplett', 'deadline');

  // Ist 21 h bzw. 8 h wie im Entwurf
  zeit('empfang', '2026-10-19', '1', 4); zeit('empfang', '2026-10-20', '1', 5);
  zeit('empfang', '2026-10-21', '1', 3); zeit('empfang', '2026-10-22', '2', 4.5);
  // KW 44 mit Uhrzeit (Timer), damit der Kalender gebuchte Zeit im Stundenraster zeigt
  zeit('empfang', '2026-10-26', '2', 3, '', ['07:00', '10:00']); zeit('empfang', '2026-10-27', '2', 1.5, '', ['08:00', '09:30']);
  zeit('frankfurt', '2026-10-26', '1', 4, '', ['11:00', '15:00']); zeit('frankfurt', '2026-10-27', '1', 4, '', ['09:30', '13:30']);

  // Abgeschlossene: Ist über der Schätzung (+20 %, +15 %, +25 %)
  const verteilt = (schluessel, ab, summe) => {
    let tag = ausText(ab);
    for (let rest = summe; rest > 0; tag = plusTage(tag, 1)) {
      if (tag.getDay() === 0 || tag.getDay() === 6) continue;
      const h = Math.min(6, rest);
      zeit(schluessel, alsText(tag), null, h);
      rest -= h;
    }
  };
  verteilt('alt1', '2026-03-02', 36);
  verteilt('alt2', '2026-05-04', 46);
  verteilt('alt3', '2026-07-06', 30);

  // Von Hand festgelegt (fixiert): Getränkebar parallel in KW 45–48. Dadurch wird Frankfurt knapp,
  // die Warnung erscheint und das Tool schlägt „verschieben“, „kürzen“, Samstag und längere Tage vor.
  for (const [woche, stunden] of [['2026-W45', 8], ['2026-W46', 12], ['2026-W47', 14], ['2026-W48', 10]]) {
    d.einplanungen.push({ id: neueId(), projektId: id.bar, woche, stunden, art: 'regulaer', fixiert: true });
  }

  d.blockzeiten.push(
    { id: neueId(), titel: 'Büro, Rechnungen, lexoffice', art: 'buero', stundenProWoche: 4, wochentag: [5], von: '08:00', bis: '12:00', kuerzbar: false, verschiebbar: false },
    { id: neueId(), titel: 'Entwicklung neuer Dinge', art: 'entwicklung', stundenProWoche: 6, wochentag: [1, 3], von: '14:00', bis: '17:00', kuerzbar: true, verschiebbar: false },
  );
  d.abwesenheiten.push({ id: neueId(), von: '2026-12-28', bis: '2027-01-01', art: 'urlaub' });

  // Angebote wie im Entwurf Index B (Angebote.dc.html), Namen erfunden
  d.kunden.push(
    { id: neueId(), name: 'Café Rösterei', stundensatz: 75 },
    { id: neueId(), name: 'Beispiel Bau GmbH', stundensatz: 72 },
    { id: neueId(), name: 'Kanzlei Muster', stundensatz: 68 },
  );
  // Nachkalkulation: erfundene Werte zum Ausprobieren
  d.einstellungen.nachkalk = { zielSatz: 72, selbstkosten: 35, jahresstunden: 1300, kmSatz: 0.3 };
  d.einstellungen.jahresziel = { umsatz: 9000, stunden: 180 }; // passend zu den wenigen Beispielrechnungen
  d.kosten.push(
    { id: neueId(), projektId: id.frankfurt, art: 'reise', bez: 'Aufmaß vor Ort', datum: '2026-10-26', km: 120, betrag: 36, positionNr: null, weiter: false },
    { id: neueId(), projektId: id.alt1, art: 'material', bez: 'Plots', datum: '2026-03-20', betrag: 24, positionNr: null, weiter: false },
  );
  // Abgeschlossene Projekte sind längst abgerechnet
  const zu = new Set(d.projekte.filter((p) => p.status === 'abgeschlossen').map((p) => p.id));
  d.zeiteintraege.forEach((z) => { if (zu.has(z.projektId)) z.abgerechnet = z.datum; });
  const pos = (bezeichnung, beschreibung, grundH, extra = {}) => ({
    id: neueId(), bezeichnung, beschreibung, grundH, abrechnung: 'stunden', pauschalpreis: null, ...extra,
  });
  const angebot = (a) => ({ id: neueId(), stundensatz: null, pufferImPreis: true, zulagen: neueZulagen(), aufgabenTypen: neueAufgabenTypen(), gewinnProzent: 0, rabattH: 0, kopftext: '', fusstext: '', zahlungsbedingungen: '', projektId: null, angenommenAm: null, lexwareId: null, ...a });
  d.angebote.push(
    angebot({
      nummer: 'AN 26-031', datum: '2026-10-28', gueltigBis: '2026-11-27', kunde: 'Café Rösterei', projektname: 'Entwurfsplanung Café', art: 'Entwurf', status: 'entwurf',
      positionen: [
        pos('Bestandsaufnahme und Aufmaß', 'Aufmaß vor Ort, Bestandsplan als Grundlage', 6),
        pos('Konzept und Raumaufteilung', 'Zonen Theke, Rösterei, Gastraum · 2 Varianten', 14),
        pos('Entwurf Theke und Rückbuffet', 'Ansichten, Schnitte, Materialvorschlag', 20),
        pos('Visualisierung 3D', '3 Perspektiven', 10, { abrechnung: 'pauschal', pauschalpreis: 850 }),
        pos('Abstimmung und Änderungen', 'zwei Änderungsrunden', 6),
      ],
    }),
    angebot({
      nummer: 'AN 26-030', datum: '2026-10-12', gueltigBis: '2026-11-11', versendetAm: '2026-10-12', kunde: 'Beispiel Bau GmbH', projektname: 'Ergänzung Werkplanung', art: 'Werkplanung', status: 'versendet',
      positionen: [pos('Werkplanung Ergänzung', 'Zusätzliche Schränke Flur', 22)],
    }),
    angebot({
      nummer: 'AN 26-025', datum: '2026-09-22', gueltigBis: '2026-10-22', kunde: 'Schreinerei Beispiel', projektname: 'Konstruktion Empfangstheke', art: 'Konstruktion', status: 'abgelehnt',
      stundensatz: 72, positionen: [pos('Konstruktion Empfangstheke', '', 16)],
    }),
  );

  return d;
}

/** Beispiel für den Zahlungsstand aus Lexware Office (wie lexware/zahlungen.json), Namen und Beträge erfunden */
/** Erfundene Lexware-Kontakte für die Beispieldaten: genau, mit Rechtsform, nur das erste Wort, fehlt */
export function beispielKontakte() {
  return [
    { id: 'b0000000-0000-4000-8000-000000000001', name: 'Beispiel Bau GmbH', nummer: 10001 },
    { id: 'b0000000-0000-4000-8000-000000000002', name: 'Kanzlei Muster GbR', nummer: 10002 },
    { id: 'b0000000-0000-4000-8000-000000000003', name: 'Gasthaus Beispiel Gastronomie GmbH', nummer: 10003 },
    { id: 'b0000000-0000-4000-8000-000000000004', name: 'Muster AG', nummer: 10004 },
    { id: 'b0000000-0000-4000-8000-000000000005', name: 'Rösterei am Markt', nummer: 10005 },
    { id: 'b0000000-0000-4000-8000-000000000006', name: 'Schreinerei Beispiel', nummer: 10006 },
    { id: 'b0000000-0000-4000-8000-000000000007', name: 'Laden Beispiel e.K.', nummer: 10007 },
  ];
}

export function beispielZahlungen() {
  const r = (id, nummer, status, kunde, datum, faellig, gesamt, offen, geaendert, art = 'rechnung') => ({ id: `beispiel-${id}`, nummer, art, status, kunde, datum, faellig, gesamt, offen, geaendert });
  return [
    r('1', 'RE 26-104', 'overdue', 'Muster AG', '2026-10-06', '2026-10-20', 3427.2, 3427.2, '2026-10-06'),
    r('2', 'RE 26-101', 'paid', 'Praxis Beispiel', '2026-09-28', '2026-10-12', 2570.4, 0, '2026-10-05'),
    r('3', 'RE 26-108', 'open', 'Laden Beispiel', '2026-10-23', '2026-11-06', 2056.32, 2056.32, '2026-10-23'),
    r('4', 'AR 26-110', 'open', 'Gasthaus Beispiel', '2026-10-29', '2026-11-12', 1190, 1190, '2026-10-29', 'abschlag'),
  ];
}

/** Beispiel für offene-punkte.json aus dem Leitstand (nur Zahlen). Kanzlei erfasst ohne Blockade, Getränkebar nicht erfasst. */
export function beispielOffenePunkte() {
  return {
    stand: '2026-12-08T06:00:00Z', quelle: 'Beispieldaten',
    erfasst: ['26-041', '26-044'],
    projekte: {
      '26-041': { blockiert: 0, aufgaben: 4, entscheidungen: 2, sonstige: 0, aeltesteBlockade: null, aeltesterPunkt: '2026-11-20' },
      '26-044': { blockiert: 3, aufgaben: 9, entscheidungen: 5, sonstige: 0, aeltesteBlockade: '2026-10-30', aeltesterPunkt: '2026-10-12' },
    },
  };
}

/** Beispiel für ablage.json (Projektordner ab 2027, erfundene Namen). 27-003 ist abgeschlossen und wird nicht vorgeschlagen. */
export function beispielAblage() {
  return {
    version: 1, stand: '2026-12-21T06:30:00Z', jahre: [2027],
    projekte: [
      {
        nr: '27-001', kuerzel: 'SONN', name: 'Praxis Sonnenhof · Empfang', kunde: 'Muster Möbelbau GmbH', kundenProjektNr: 'MM-27-014',
        status: 'aktiv', ordner: '10_Projekte-2027/27-001_Muster_Praxis-Sonnenhof',
        positionen: [{ nr: '100', bezeichnung: 'Empfangstheke' }, { nr: '200', bezeichnung: 'Wartebereich' }, { nr: '300', bezeichnung: 'Garderobe' }],
      },
      {
        nr: '27-003', kuerzel: '', name: 'Lager Regale', kunde: 'Beispiel Bau GmbH', kundenProjektNr: '',
        status: 'abgeschlossen', ordner: '10_Projekte-2027/27-003_Beispiel_Lager-Regale', positionen: [],
      },
      {
        nr: '27-101', kuerzel: '', name: 'Küche Hansen', kunde: 'Schreinerei Beispiel', kundenProjektNr: '',
        status: 'angebot', ordner: '10_Projekte-2027/27-100_Schreinerei-Beispiel/27-101_Schreinerei-Beispiel_Kueche-Hansen',
        positionen: [{ nr: '100', bezeichnung: 'Küche' }, { nr: '200', bezeichnung: 'Speisekammer' }],
      },
    ],
  };
}

/** Beispieltermine, wie sie später aus dem Kalender-JSON kommen (nur für die Beispieldaten). */
export function beispielTermine() {
  const t = (kalender, tag, von, bis, titel) => ({
    uid: `beispiel-${tag}-${von}`, kalender, titel, ganztaegig: false,
    start: `${tag}T${von}`, ende: `${tag}T${bis}`,
  });
  const g = (kalender, tag, bisExkl, titel) => ({ uid: `beispiel-${tag}-ganz`, kalender, titel, ganztaegig: true, start: tag, ende: bisExkl });
  return [
    t('Gerster CAD', '2026-10-26', '10:00', '11:00', 'Telefonat Gasthaus Beispiel'),
    t('Gerster CAD', '2026-10-28', '09:00', '12:00', 'Baustellentermin Getränkebar'),
    t('Gerster CAD', '2026-10-29', '14:00', '15:00', 'Abstimmung Kanzlei Muster'),
    t('Privat', '2026-10-29', '18:00', '20:00', 'Sport'),
    t('Gerster CAD', '2026-11-03', '09:00', '11:00', 'Aufmaß Frankfurt'),
    t('Gerster CAD', '2026-11-05', '13:00', '15:00', 'Werkstattbesuch Schreinerei'),
    g('Familie', '2026-11-07', '2026-11-08', 'Geburtstag'),
    t('Gerster CAD', '2026-11-10', '10:00', '12:00', 'Abstimmung Frankfurt'),
    t('Gerster CAD', '2026-11-16', '08:00', '11:00', 'Baustellentermin Kanzlei'),
    t('Gerster CAD', '2026-11-19', '14:00', '16:00', 'Abnahme Entwurf Getränkebar'),
    t('Gerster CAD', '2026-11-24', '09:00', '12:00', 'Messe Holz und Handwerk'),
    t('Gerster CAD', '2026-12-01', '10:00', '12:00', 'Erstgespräch Rösterei'),
    t('Gerster CAD', '2026-12-09', '14:00', '16:00', 'Steuerberater'),
    t('Gerster CAD', '2026-12-15', '09:00', '13:00', 'Jahresgespräch Kunden'),
  ];
}
