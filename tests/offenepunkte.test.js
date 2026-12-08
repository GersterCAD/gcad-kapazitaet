// Tests für die offenen Punkte aus dem Leitstand (t34). Start: npm test
// Fester „heute“. Die Datei ist die erste echte Datei aus der Antwort des Leitstands vom 09.12.2026 (nur Zahlen, keine Texte).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leereDaten, offenePunktePruefen, offenePunkteLage, offenePunkteSatz, langeBlockaden } from '../js/kern/index.js';
import { beispielOffenePunkte } from '../js/kern/beispiel.js';

const HEUTE = '2026-12-09';
const DATEI = {
  stand: '2026-12-08T23:29:17Z',
  quelle: 'projektstand.json vom 2026-12-02 12:35 (gcad_projektstand 1 (2026-11-21))',
  erfasst: ['26-002', '26-011'],
  projekte: {
    '26-002': { blockiert: 6, aufgaben: 51, entscheidungen: 42, sonstige: 1, aeltesteBlockade: '2026-08-10', aeltesterPunkt: '2026-01-30' },
  },
};
const projekt = (nr, status = 'laeuft') => ({ id: nr || 'ohne', nr, name: `Projekt ${nr}`, status });

test('prüfen: nur Zahlen und Daten bleiben, Texte fallen weg', () => {
  const roh = structuredClone(DATEI);
  roh.projekte['26-002'].titel = 'darf nicht durch';
  roh.projekte['26-002'].aeltesteBlockade = 'gestern';
  const d = offenePunktePruefen(JSON.stringify(roh));
  assert.deepEqual(Object.keys(d.projekte['26-002']).sort(), ['aeltesteBlockade', 'aeltesterPunkt', 'aufgaben', 'blockiert', 'entscheidungen', 'sonstige']);
  assert.equal(d.projekte['26-002'].aeltesteBlockade, null);
  assert.equal(d.quelleDatum, '2026-12-02');   // Alter der Zahlen = Projektstand-Lauf, nicht die Erzeugung
  assert.throws(() => offenePunktePruefen({ projekte: {} }), /keine Datei mit offenen Punkten/);
});

test('blockiert: Zahl, ältester seit Tagen, Stand vom … weil älter als 3 Tage', () => {
  const l = offenePunkteLage(offenePunktePruefen(DATEI), projekt('26-002'), HEUTE);
  assert.equal(l.lage, 'blockiert');
  assert.equal(l.blockiert, 6);
  assert.equal(l.seitTagen, 121);   // 10.08. → 09.12.2026, so auch der Leitstand („seit 121 Tagen“)
  assert.equal(offenePunkteSatz(l), '6 Punkte warten auf eine Antwort, der älteste seit 121 Tagen. Stand vom 02.12.2026.');
  // Am 04.12. ist der Stand vom 02.12. noch frisch
  assert.equal(offenePunkteSatz(offenePunkteLage(offenePunktePruefen(DATEI), projekt('26-002'), '2026-12-04')),
    '6 Punkte warten auf eine Antwort, der älteste seit 116 Tagen.');
});

test('drei Lagen: erfasst ohne Blockade schweigt, nicht erfasst sagt „keine Daten“, ohne Datei auch', () => {
  const d = offenePunktePruefen(DATEI);
  const erfasstLeer = offenePunkteLage(d, projekt('26-011'), HEUTE);
  assert.equal(erfasstLeer.lage, 'nichtsOffen');
  assert.equal(offenePunkteSatz(erfasstLeer), null);
  for (const p of [projekt('26-099'), projekt('')]) {
    const l = offenePunkteLage(d, p, HEUTE);
    assert.equal(l.lage, 'nichtErfasst');
    assert.match(offenePunkteSatz(l), /keine Daten/);
  }
  assert.equal(offenePunkteLage(null, projekt('26-002'), HEUTE).lage, 'keineDatei');
  assert.match(offenePunkteSatz({ lage: 'keineDatei' }), /noch keine Zahlen/);
});

test('ein Punkt: Einzahl', () => {
  const roh = structuredClone(DATEI);
  roh.projekte['26-002'].blockiert = 1;
  roh.stand = '2026-12-09T06:00:00Z'; roh.quelle = 'projektstand.json vom 2026-12-09 06:00';
  assert.equal(offenePunkteSatz(offenePunkteLage(offenePunktePruefen(roh), projekt('26-002'), HEUTE)), '1 Punkt wartet auf eine Antwort seit 121 Tagen.');
});

test('Deine Woche: nur aktive Projekte, nur über 14 Tage, längste zuerst', () => {
  const d = leereDaten();
  d.projekte.push(projekt('26-041', 'auftrag'), projekt('26-044', 'laeuft'), projekt('26-002', 'abgeschlossen'));
  const datei = offenePunktePruefen(beispielOffenePunkte());
  // Beispiel: 26-044 wartet seit 30.10.2026; am 13.11. sind es genau 14 Tage → noch nicht, am 14.11. 15 Tage → ja
  assert.deepEqual(langeBlockaden(d, datei, '2026-11-13'), []);
  assert.deepEqual(langeBlockaden(d, datei, '2026-11-14').map((x) => [x.projekt.nr, x.seitTagen]), [['26-044', 15]]);
  // abgeschlossenes Projekt mit Blockade zählt nicht
  const echt = offenePunktePruefen(DATEI);
  assert.deepEqual(langeBlockaden(d, echt, HEUTE), []);
  assert.deepEqual(langeBlockaden(d, null, HEUTE), []);
});
