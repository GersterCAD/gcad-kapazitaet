// Tests: Projekte aus der Ablage übernehmen und Angebot zu einem bestehenden Projekt. Start: npm test
// Fester „heute“, erfundene Namen. Stunden: Angebot ohne Zulagen, damit geplant = Grundstunden.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leereDaten, ablagePruefen, neueAusAblage, ausAblageAnlegen, ablageIgnorieren, neuePositionen, positionenErgaenzen } from '../js/kern/index.js';
import { angebotAusProjekt, angebotFuerProjekt, angebotAnnehmen, annahmeZuruecknehmen, angebotsStundenAbweichung, angebotsStundenUebernehmen, neuePosition } from '../js/kern/angebot.js';
import { beispielAblage } from '../js/kern/beispiel.js';

const HEUTE = '2027-01-11';
const ABLAGE = {
  version: 1, stand: '2027-01-11T06:30:00Z', jahre: [2027],
  projekte: [
    { nr: '27-001', kuerzel: 'EMPF', name: 'Empfang', kunde: 'Muster GmbH', status: 'aktiv', ordner: '10_Projekte-2027/27-001_Muster_Empfang',
      positionen: [{ nr: '200', bezeichnung: 'Wand' }, { nr: '100', bezeichnung: 'Theke' }, { nr: '000', bezeichnung: 'Allgemein' }] },
    { nr: '27-002', name: 'Regal', kunde: 'Beispiel', status: 'angebot', positionen: [] },
    { nr: '27-003', name: 'Alt', kunde: 'Beispiel', status: 'abgeschlossen', positionen: [] },
    { nr: '27-002', name: 'doppelt', positionen: [] },
    { nr: '27-0xx', name: 'ohne Nummer', positionen: [] },
    { nr: 27004, name: 'keine Zeichenkette' },
  ],
};
const ohneZulagen = (a) => { a.zulagen = []; a.gewinnProzent = 0; return a; };

test('prüfen: nur gültige Nummern, keine doppelten, 000_Allgemein ist keine Position', () => {
  const a = ablagePruefen(JSON.stringify(ABLAGE));
  assert.deepEqual(a.projekte.map((p) => p.nr), ['27-001', '27-002', '27-003']);
  assert.deepEqual(a.projekte[0].positionen.map((x) => x.nr), ['100', '200']);
  assert.equal(a.projekte[1].name, 'Regal');
  assert.equal(ablagePruefen('kein json'), null);
  assert.equal(ablagePruefen({ projekte: 'x' }), null);
});

test('neue Projekte: nicht schon da, nicht ignoriert, nicht abgeschlossen', () => {
  const d = leereDaten();
  const a = ablagePruefen(ABLAGE);
  assert.deepEqual(neueAusAblage(d, a).map((e) => e.nr), ['27-001', '27-002']);
  d.projekte.push({ id: 'x', nr: '27-002', name: 'Von Hand', status: 'anfrage', positionen: [] });
  assert.deepEqual(neueAusAblage(d, a).map((e) => e.nr), ['27-001']);
  ablageIgnorieren(d, '27-001');
  assert.deepEqual(neueAusAblage(d, a), []);
  ablageIgnorieren(d, '27-001', false);
  assert.deepEqual(neueAusAblage(d, a).map((e) => e.nr), ['27-001']);
  assert.deepEqual(neueAusAblage(d, null), []);
});

test('übernehmen: Projekt mit Positionen ohne Stunden, Status aus dem Steckbrief, nicht doppelt', () => {
  const d = leereDaten();
  const a = ablagePruefen(ABLAGE);
  const id = ausAblageAnlegen(d, '27-001', { ablage: a, heute: HEUTE });
  const p = d.projekte.find((x) => x.id === id);
  assert.equal(p.status, 'anfrage');
  assert.deepEqual(p.positionen, [{ nr: '100', bezeichnung: 'Theke', sollH: 0 }, { nr: '200', bezeichnung: 'Wand', sollH: 0 }]);
  assert.deepEqual(p.ablage, { nr: '27-001', ordner: '10_Projekte-2027/27-001_Muster_Empfang', uebernommen: HEUTE });
  assert.equal(p.schaetzungH, 0);
  assert.throws(() => ausAblageAnlegen(d, '27-001', { ablage: a, heute: HEUTE }));
  const id2 = ausAblageAnlegen(d, '27-002', { ablage: a, heute: HEUTE });
  assert.equal(d.projekte.find((x) => x.id === id2).status, 'angebot');
});

test('neue Positionsordner werden ergänzt, nichts wird gelöscht; nur bei Projekten aus der Ablage', () => {
  const d = leereDaten();
  const a = ablagePruefen(ABLAGE);
  const id = ausAblageAnlegen(d, '27-001', { ablage: a, heute: HEUTE });
  const p = d.projekte.find((x) => x.id === id);
  p.positionen[0].sollH = 12;
  p.positionen.push({ nr: '900', bezeichnung: 'nur in der App', sollH: 3 });
  // Von Hand angelegt mit gleicher Nummer wie ein Ablage-Ordner: wird nicht angefasst
  d.projekte.push({ id: 'h', nr: '27-002', name: 'Von Hand', status: 'anfrage', positionen: [] });
  const neu = structuredClone(ABLAGE);
  neu.projekte[0].positionen.push({ nr: '1000', bezeichnung: 'zu lang' }, { nr: '300', bezeichnung: 'Garderobe' });
  neu.projekte[1].positionen.push({ nr: '100', bezeichnung: 'Regal' });
  const b = ablagePruefen(neu);
  assert.deepEqual(neuePositionen(d, b).map((x) => x.nr), ['300']);
  assert.equal(positionenErgaenzen(d, b), 1);
  assert.deepEqual(p.positionen.map((x) => [x.nr, x.sollH]), [['100', 12], ['200', 0], ['300', 0], ['900', 3]]);
  assert.equal(positionenErgaenzen(d, b), 0);
  p.status = 'abgeschlossen';
  neu.projekte[0].positionen.push({ nr: '400', bezeichnung: 'später' });
  assert.equal(positionenErgaenzen(d, ablagePruefen(neu)), 0);
});

test('Angebot aus dem Projekt: Positionen mit Nummer, Annahme ändert das bestehende Projekt', () => {
  const d = leereDaten();
  const pid = ausAblageAnlegen(d, '27-001', { ablage: ablagePruefen(ABLAGE), heute: HEUTE });
  const p = d.projekte.find((x) => x.id === pid);
  p.positionen[1].sollH = 6;   // eigene Schätzung für 200 Wand
  const aid = angebotAusProjekt(d, pid, HEUTE);
  const a = ohneZulagen(d.angebote.find((x) => x.id === aid));
  assert.equal(angebotFuerProjekt(d, pid), a);
  assert.deepEqual(a.positionen.map((x) => [x.bezeichnung, x.grundH, x.projektPositionNr]), [['Theke', 0, '100'], ['Wand', 6, '200']]);
  a.positionen[0].grundH = 20;
  a.positionen[1].grundH = 10;
  a.positionen.push(neuePosition({ bezeichnung: 'Garderobe', grundH: 4 }));
  a.stundensatz = 80;

  const vorher = structuredClone(p);
  const anzahl = d.projekte.length;
  assert.equal(angebotAnnehmen(d, aid, { start: HEUTE, deadline: '2027-02-26', puffer: 0, heute: HEUTE }), pid);
  assert.equal(d.projekte.length, anzahl);
  assert.equal(p.status, 'auftrag');
  assert.equal(p.angebotId, aid);
  // Soll = geplante Stunden aus dem Angebot; Garderobe bekommt die nächste Hunderter-Nummer
  assert.deepEqual(p.positionen.map((x) => [x.nr, x.sollH, x.preis]), [['100', 20, 1600], ['200', 10, 800], ['300', 4, 320]]);
  assert.equal(p.schaetzungH, 34);
  assert.equal(d.meilensteine.filter((m) => m.projektId === pid && m.typ === 'deadline').length, 1);
  assert.equal(angebotFuerProjekt(d, pid), null);

  // Zurücknehmen stellt das Projekt wieder her
  assert.equal(annahmeZuruecknehmen(d, aid), true);
  assert.deepEqual(d.projekte.find((x) => x.id === pid), vorher);
  assert.equal(d.meilensteine.length, 0);
  assert.equal(a.status, 'entwurf');
});

test('ohne „Angebotsstunden übernehmen“ bleiben eingetragene Stunden, leere Positionen bekommen die aus dem Angebot; der Knopf holt den Rest später', () => {
  const d = leereDaten();
  const pid = ausAblageAnlegen(d, '27-001', { ablage: ablagePruefen(ABLAGE), heute: HEUTE });
  const p = d.projekte.find((x) => x.id === pid);
  p.positionen[0].sollH = 15;
  const aid = angebotAusProjekt(d, pid, HEUTE);
  const a = ohneZulagen(d.angebote.find((x) => x.id === aid));
  a.positionen[0].grundH = 20;
  a.positionen[1].grundH = 10;
  angebotAnnehmen(d, aid, { heute: HEUTE, stundenUebernehmen: false });
  assert.deepEqual(p.positionen.map((x) => x.sollH), [15, 10]);
  assert.deepEqual(angebotsStundenAbweichung(d, p).map((x) => [x.nr, x.jetzt, x.angebot]), [['100', 15, 20]]);
  assert.equal(angebotsStundenUebernehmen(d, pid), 1);
  assert.deepEqual(p.positionen.map((x) => x.sollH), [20, 10]);
  assert.equal(p.schaetzungH, 30);
  assert.deepEqual(angebotsStundenAbweichung(d, p), []);
});

test('Zurücknehmen nicht, wenn auf einer neuen Position aus dem Angebot schon Zeit gebucht ist', () => {
  const d = leereDaten();
  const pid = ausAblageAnlegen(d, '27-001', { ablage: ablagePruefen(ABLAGE), heute: HEUTE });
  const aid = angebotAusProjekt(d, pid, HEUTE);
  const a = d.angebote.find((x) => x.id === aid);
  a.positionen.push(neuePosition({ bezeichnung: 'Garderobe', grundH: 4 }));
  angebotAnnehmen(d, aid, { heute: HEUTE });
  d.zeiteintraege.push({ id: 'z', projektId: pid, positionNr: '300', datum: HEUTE, stunden: 2 });
  assert.equal(annahmeZuruecknehmen(d, aid), false);
  assert.equal(d.projekte.find((x) => x.id === pid).status, 'auftrag');
});

test('Beispiel-Ablage: zwei neue Ordner, der abgeschlossene nicht', () => {
  const a = ablagePruefen(beispielAblage());
  assert.deepEqual(neueAusAblage(leereDaten(), a).map((e) => e.nr), ['27-001', '27-101']);
});
