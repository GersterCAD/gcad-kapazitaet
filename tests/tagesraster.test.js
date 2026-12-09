// Tests für das Stundenraster der Kalender-Woche (B5). Start: npm test
// Keine Tagesstände: nur Uhrzeiten. Die Spanne 07–18 kommt aus dem Entwurf Kalender.dc.html (hours 07 … 18).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { minuten, uhrText, rasterSpanne, spuren } from '../js/kern/tagesraster.js';

test('Uhrzeit in Minuten und zurück', () => {
  assert.equal(minuten('07:30'), 450);
  assert.equal(minuten('24:00'), 1440);   // Timer über Mitternacht endet mit 24:00
  assert.equal(minuten('7:05'), 425);
  assert.equal(minuten('12:60'), null);
  assert.equal(minuten(''), null);
  assert.equal(minuten(undefined), null);
  assert.equal(uhrText(450), '07:30');
});

test('Spanne mindestens 07–18 Uhr, weiter nur wenn nötig', () => {
  assert.deepEqual(rasterSpanne([]), { ab: 7, bis: 19 });
  assert.deepEqual(rasterSpanne([{ von: 540, bis: 600 }]), { ab: 7, bis: 19 });
  // Termin 06:30–08:00 → ab 06; Termin bis 20:15 → Zeile 20 noch zeigen, also bis 21
  assert.deepEqual(rasterSpanne([{ von: 390, bis: 480 }, { von: 1140, bis: 1215 }]), { ab: 6, bis: 21 });
  // leere oder verdrehte Einträge zählen nicht
  assert.deepEqual(rasterSpanne([{ von: 300, bis: 300 }, { von: 1300, bis: 60 }]), { ab: 7, bis: 19 });
});

test('Spuren: ohne Überschneidung eine Spur, sonst nebeneinander', () => {
  const r = spuren([{ id: 'b', von: 600, bis: 660 }, { id: 'a', von: 480, bis: 600 }]);
  assert.deepEqual(r.map((e) => [e.id, e.spur, e.spuren]), [['a', 0, 1], ['b', 0, 1]]);  // 10:00 Ende = 10:00 Beginn: keine Überschneidung

  // a 08–12, b 09–10, c 10–11: b und c teilen sich Spur 1, die Gruppe hat 2 Spuren; d 13–14 steht allein
  const s = spuren([{ id: 'a', von: 480, bis: 720 }, { id: 'b', von: 540, bis: 600 }, { id: 'c', von: 600, bis: 660 }, { id: 'd', von: 780, bis: 840 }]);
  assert.deepEqual(s.map((e) => [e.id, e.spur, e.spuren]), [['a', 0, 2], ['b', 1, 2], ['c', 1, 2], ['d', 0, 1]]);

  // drei gleichzeitig → drei Spuren
  const t = spuren([{ id: 'x', von: 540, bis: 600 }, { id: 'y', von: 540, bis: 600 }, { id: 'z', von: 550, bis: 560 }]);
  assert.deepEqual(t.map((e) => e.spuren), [3, 3, 3]);
  assert.deepEqual(t.map((e) => e.spur).sort(), [0, 1, 2]);
});

test('Spuren: Einträge ohne Dauer fallen weg, Eingabe bleibt unverändert', () => {
  const ein = [{ id: 'a', von: 600, bis: 600 }, { id: 'b', von: 600, bis: 660 }];
  const r = spuren(ein);
  assert.deepEqual(r.map((e) => e.id), ['b']);
  assert.equal(ein[1].spur, undefined);
});
