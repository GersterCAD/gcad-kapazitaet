// Tests für das Buchen von Hand (Tag, von–bis, Position, Notiz).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eintragAnlegen } from '../js/kern/timer.js';
import { leereDaten } from '../js/kern/daten.js';

const d0 = () => { const d = leereDaten(); d.projekte.push({ id: 'p', name: 'Test', status: 'laeuft', positionen: [] }); return d; };

test('Eintrag mit Tag, von, bis und Notiz', () => {
  const d = d0();
  assert.equal(eintragAnlegen(d, { projektId: 'p', datum: '2026-12-01', von: '20:48', bis: '23:13', notiz: ' Angebot ' }), null);
  const z = d.zeiteintraege[0];
  assert.equal(z.datum, '2026-12-01'); assert.equal(z.von, '20:48'); assert.equal(z.bis, '23:13');
  assert.equal(z.stunden, 2.5); assert.equal(z.notiz, 'Angebot'); assert.equal(z.quelle, 'hand');
});

test('Viertelstunden werden nicht mehr auf Halbstunden gezwungen', () => {
  const d = d0();
  assert.equal(eintragAnlegen(d, { projektId: 'p', datum: '2026-12-01', von: '17:01', bis: '18:29' }), null);
  assert.equal(d.zeiteintraege[0].stunden, 1.5);
});

test('Fehler: bis vor von, ungültige Zeit, kein Tag, kein Projekt', () => {
  const d = d0();
  assert.ok(eintragAnlegen(d, { projektId: 'p', datum: '2026-12-01', von: '10:00', bis: '09:00' }));
  assert.ok(eintragAnlegen(d, { projektId: 'p', datum: '2026-12-01', von: '25:00', bis: '26:00' }));
  assert.ok(eintragAnlegen(d, { projektId: 'p', datum: '', von: '08:00', bis: '09:00' }));
  assert.ok(eintragAnlegen(d, { projektId: null, datum: '2026-12-01', von: '08:00', bis: '09:00' }));
  assert.equal(d.zeiteintraege.length, 0);
});

test('Mehr als 24 h am Tag wird abgelehnt', () => {
  const d = d0();
  assert.equal(eintragAnlegen(d, { projektId: 'p', datum: '2026-12-01', von: '00:00', bis: '23:00' }), null);
  const fehler = eintragAnlegen(d, { projektId: 'p', datum: '2026-12-01', von: '22:00', bis: '23:30' });
  assert.ok(fehler && fehler.includes('24 h'));
  assert.equal(d.zeiteintraege.length, 1);
});
