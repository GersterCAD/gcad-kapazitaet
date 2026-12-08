// Tests: gebuchte Zeiten von Hand ändern (eintragBearbeiten). Nur erfundene Daten.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eintragBearbeiten } from '../js/kern/timer.js';
import { leereDaten } from '../js/kern/daten.js';

const d0 = () => {
  const d = leereDaten();
  d.projekte.push({ id: 'p', name: 'Test', status: 'laeuft', schaetzungH: 10, puffer: 10, prioritaet: 2, positionen: [{ nr: '1', bezeichnung: 'A', sollH: 5 }, { nr: '2', bezeichnung: 'B', sollH: 5 }] });
  d.zeiteintraege.push({ id: 'z', datum: '2026-12-07', projektId: 'p', positionNr: '2', stunden: 1.3, notiz: '', von: '22:27', bis: '23:41', quelle: 'timer' });
  d.zeiteintraege.push({ id: 'h', datum: '2026-12-07', projektId: 'p', positionNr: '1', stunden: 2, notiz: '' });
  return d;
};

test('Tag, von–bis, Stunden, Position und Notiz ändern', () => {
  const d = d0();
  assert.equal(eintragBearbeiten(d, 'z', { datum: '2026-12-08', von: '7:03', bis: '08:50', stunden: '1.5', positionNr: '1', notiz: ' Pause abgezogen ' }), null);
  const z = d.zeiteintraege.find((x) => x.id === 'z');
  // Stunden bleiben wie eingetragen (1,5), auch wenn von–bis 1:47 ergibt
  assert.deepEqual({ datum: z.datum, von: z.von, bis: z.bis, stunden: z.stunden, positionNr: z.positionNr, notiz: z.notiz, quelle: z.quelle },
    { datum: '2026-12-08', von: '07:03', bis: '08:50', stunden: 1.5, positionNr: '1', notiz: 'Pause abgezogen', quelle: 'timer' });
});

test('von–bis leeren macht einen reinen Stunden-Eintrag', () => {
  const d = d0();
  assert.equal(eintragBearbeiten(d, 'z', { datum: '2026-12-07', von: '', bis: '', stunden: 2, positionNr: '2' }), null);
  const z = d.zeiteintraege.find((x) => x.id === 'z');
  assert.equal('von' in z, false);
  assert.equal('bis' in z, false);
  assert.equal(z.stunden, 2);
});

test('Fehler: nur eins von beiden, bis vor von, 0 h, falscher Tag, über 24 h am Tag', () => {
  const d = d0();
  assert.match(eintragBearbeiten(d, 'z', { datum: '2026-12-07', von: '09:00', bis: '', stunden: 1 }), /von und bis/);
  assert.match(eintragBearbeiten(d, 'z', { datum: '2026-12-07', von: '10:00', bis: '09:00', stunden: 1 }), /bis muss nach von/);
  assert.match(eintragBearbeiten(d, 'z', { datum: '2026-12-07', stunden: 0 }), /mehr als 0/);
  assert.match(eintragBearbeiten(d, 'z', { datum: '2026-02-30', stunden: 1 }), /Tag/);
  // am 07.12. stehen schon 2 h aus dem anderen Eintrag: 2 + 22,5 > 24
  assert.match(eintragBearbeiten(d, 'z', { datum: '2026-12-07', stunden: 22.5 }), /schon 2 h/);
  // der eigene alte Wert zählt nicht mit: 2 + 22 = 24 geht
  assert.equal(eintragBearbeiten(d, 'z', { datum: '2026-12-07', stunden: 22 }), null);
  // nichts geändert bei Fehlern davor
  assert.equal(d.zeiteintraege.find((x) => x.id === 'h').stunden, 2);
});

test('Abgerechnete Einträge bleiben gesperrt', () => {
  const d = d0();
  d.zeiteintraege[0].rechnungId = 'r1';
  assert.match(eintragBearbeiten(d, 'z', { datum: '2026-12-07', stunden: 3 }), /abgerechnet/);
  assert.equal(d.zeiteintraege[0].stunden, 1.3);
  d.zeiteintraege[1].abgerechnet = '2026-12-01';
  assert.match(eintragBearbeiten(d, 'h', { datum: '2026-12-07', stunden: 3 }), /abgerechnet/);
  assert.match(eintragBearbeiten(d, 'gibtsnicht', { datum: '2026-12-07', stunden: 3 }), /gibt es nicht/);
});
