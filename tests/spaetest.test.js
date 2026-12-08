// Tests für den spätesten Startzeitpunkt (Leitstand t125). Start: npm test
// Fester „heute“, keine Tagesstände. Alle Zahlen kommen aus dem Regeltag 8 h (Standard) ohne Blockzeiten und Termine.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leereDaten, plane, spaetesterStart, spaetesteStarts } from '../js/kern/index.js';

const HEUTE = '2027-01-11'; // Montag, keine Feiertage in dieser und der nächsten Woche

function projekt(id, status, schaetzungH, deadline, mehr = {}) {
  return { id, name: id, kunde: 'Beispiel', status, schaetzungH, puffer: 0, prioritaet: 2, start: '2027-01-04', deadline, positionen: [], ...mehr };
}

function daten(...projekte) {
  const d = leereDaten();
  d.projekte.push(...projekte);
  return d;
}

test('pausiert: rückwärts von der Deadline, bis das Restsoll gedeckt ist', () => {
  // 20 h bis Fr 15.01.: Fr 8 + Do 8 = 16, Mi 8 = 24 ≥ 20 → spätestens Mi 13.01.
  const d = daten(projekt('p', 'pausiert', 20, '2027-01-15'));
  const s = spaetesterStart(d, 'p', { heute: HEUTE });
  assert.equal(s.art, 'reicht');
  assert.equal(s.spaetestens, '2027-01-13');
  assert.equal(s.satz, 'Wenn du nicht bis zum 13.01.2027 wieder anfangen kannst, reicht es nicht mehr.');
});

test('pausiert verbraucht keine Kapazität, belegte Tage anderer Projekte zählen nicht als frei', () => {
  // Auftrag a: 12 h bis Di 12.01. → Mo 8 + Di 4. Pausiert p: 30 h bis Fr 15.01.
  // Frei für p: Fr 8 + Do 8 + Mi 8 + Di 4 + Mo 0 = 28 → es fehlen 2 h.
  const d = daten(projekt('a', 'auftrag', 12, '2027-01-12'), projekt('p', 'pausiert', 30, '2027-01-15'));
  const plan = plane(d, { heute: HEUTE });
  assert.equal(plan.projekte.p, undefined);           // pausiert bleibt aus der Vorwärtsrechnung
  assert.equal(plan.projekte.a.fertig, '2027-01-12');
  const s = spaetesterStart(d, 'p', { heute: HEUTE, plan });
  assert.equal(s.art, 'reichtNicht');
  assert.equal(s.fehlenH, 2);
  assert.equal(s.freiBisDeadlineH, 28);
  assert.equal(s.satz, 'Auch wenn du heute anfängst, fehlen bis zur Deadline 2 h.');
});

test('laufendes Projekt: die eigenen geplanten Stunden blockieren es nicht', () => {
  // 40 h bis Fr 15.01. füllen Mo–Fr ganz. Ohne die eigenen Stunden wäre nichts frei → spätestens Mo 11.01.
  const d = daten(projekt('l', 'laeuft', 40, '2027-01-15'));
  const s = spaetesterStart(d, 'l', { heute: HEUTE });
  assert.equal(s.art, 'reicht');
  assert.equal(s.spaetestens, '2027-01-11');
  assert.equal(s.satz, 'Wenn du nicht bis zum 11.01.2027 anfangen kannst, reicht es nicht mehr.');
});

test('Restsoll = Soll − Ist: gebuchte Zeit rückt den Tag nach hinten', () => {
  // Soll 20 h × (1 + 10 %) = 22 h, gebucht 6 h → Rest 16 h = Fr 8 + Do 8 → spätestens Do 14.01.
  const d = daten(projekt('p', 'pausiert', 20, '2027-01-15', { puffer: 10 }));
  d.zeiteintraege.push({ id: 'z', datum: '2027-01-05', projektId: 'p', positionNr: null, stunden: 6, notiz: '' });
  const s = spaetesterStart(d, 'p', { heute: HEUTE });
  assert.equal(s.restH, 16);
  assert.equal(s.spaetestens, '2027-01-14');
});

test('Wochenende und Feiertag sind nicht frei, übernommene Samstage schon', () => {
  // 16 h bis Mo 18.01.: Mo 8, So 0, Sa 0, Fr 8 → Fr 15.01.
  const d = daten(projekt('p', 'pausiert', 16, '2027-01-18'));
  assert.equal(spaetesterStart(d, 'p', { heute: HEUTE }).spaetestens, '2027-01-15');
  // Samstag 16.01. als Vorschlag übernommen (samstagH 8) → Mo 8 + Sa 8 → Sa 16.01.
  d.vorschlaegeUebernommen.push({ id: 'v', typ: 'samstag', projektId: 'p', tage: ['2027-01-16'] });
  assert.equal(spaetesterStart(d, 'p', { heute: HEUTE }).spaetestens, '2027-01-16');
  // Heilige Drei Könige Mi 06.01.2027: 16 h bis Do 07.01. → Do 8, Mi 0, Di 8 → Di 05.01.
  const f = daten(projekt('p', 'pausiert', 16, '2027-01-07'));
  assert.equal(spaetesterStart(f, 'p', { heute: '2027-01-04' }).spaetestens, '2027-01-05');
});

test('ohne Deadline, schon fertig, Deadline vorbei', () => {
  const d = daten(
    projekt('o', 'pausiert', 10, null),
    projekt('f', 'laeuft', 4, '2027-01-15'),
    projekt('v', 'pausiert', 10, '2027-01-08'),
  );
  d.zeiteintraege.push({ id: 'z', datum: '2027-01-05', projektId: 'f', positionNr: null, stunden: 4, notiz: '' });
  assert.equal(spaetesterStart(d, 'o', { heute: HEUTE }).art, 'keineDeadline');
  assert.equal(spaetesterStart(d, 'f', { heute: HEUTE }).art, 'fertig');
  const v = spaetesterStart(d, 'v', { heute: HEUTE });
  assert.equal(v.art, 'vorbei');
  assert.equal(v.satz, 'Die Deadline am 08.01.2027 ist vorbei.');
});

test('spaetesteStarts: nur Auftrag, läuft, pausiert mit Deadline', () => {
  const d = daten(
    projekt('a', 'auftrag', 8, '2027-01-15'),
    projekt('p', 'pausiert', 8, '2027-01-22'),
    projekt('n', 'anfrage', 8, '2027-01-15'),
    projekt('o', 'laeuft', 8, null),
  );
  assert.deepEqual(spaetesteStarts(d, { heute: HEUTE }).map((s) => s.projektId), ['a', 'p']);
});
