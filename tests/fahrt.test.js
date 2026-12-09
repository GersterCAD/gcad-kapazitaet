// Tests für Buchen von Hand mit Notiz und Fahrt (09.12.2026). Fester Tag, keine Tagesstände.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buchungEintraege, kmPreisVon, fahrtText } from '../js/kern/fahrt.js';
import { rechnungsZeilen, abrechnungUeberblick } from '../js/kern/abrechnung.js';
import { rechnungBerechnen, offenUebersicht, lexwareRechnung } from '../js/kern/rechnung.js';
import { leereDaten, ist, pruefeDaten } from '../js/kern/daten.js';
import { eintragBearbeiten } from '../js/kern/timer.js';

const TAG = '2026-12-09';

function daten({ pauschal = false } = {}) {
  const d = leereDaten();
  d.kunden.push({ id: 'k', name: 'Kanzlei Muster', stundensatz: 68 });
  d.projekte.push({ id: 'p', name: 'Empfang', kunde: 'Kanzlei Muster', status: 'laeuft', schaetzungH: 20, puffer: 10, prioritaet: 2,
    abrechnungsart: pauschal ? 'pauschal' : 'stunden', pauschalpreis: pauschal ? 1000 : undefined,
    positionen: [{ nr: '1', bezeichnung: 'Theke', sollH: 10 }] });
  return d;
}
const buchen = (d, b) => d.zeiteintraege.push(...buchungEintraege({ datum: TAG, projektId: 'p', positionNr: '1', ...b }));

test('Buchung mit Notiz, von–bis und Fahrt ergibt Haupteintrag und Fahrt-Eintrag', () => {
  const [a, f] = buchungEintraege({ datum: TAG, projektId: 'p', positionNr: '1', stunden: 1.25, von: '09:15', bis: '10:35', notiz: ' Aufmaß ', fahrt: { art: 'km', km: 84.4 } });
  assert.deepEqual([a.stunden, a.von, a.bis, a.notiz, a.fahrt], [1.25, '09:15', '10:35', 'Aufmaß', undefined]);
  assert.deepEqual([f.fahrt, f.km, f.stunden, f.positionNr], ['km', 84, 0, '1']);
  assert.equal(fahrtText(f), 'Fahrt 84 km');
  // ohne Fahrt nur ein Eintrag, Fahrzeit als eigener Eintrag
  assert.equal(buchungEintraege({ datum: TAG, projektId: 'p', stunden: 1, fahrt: { art: 'keine', km: 50 } }).length, 1);
  const z = buchungEintraege({ datum: TAG, projektId: 'p', stunden: 1, fahrt: { art: 'zeit', stunden: 0.75 } });
  assert.deepEqual(z.map((x) => [x.stunden, x.fahrt ?? '']), [[1, ''], [0.75, 'zeit']]);
});

test('Fahrzeit zählt als Ist, Kilometer nicht', () => {
  const d = daten();
  buchen(d, { stunden: 2, fahrt: { art: 'zeit', stunden: 1 } });
  buchen(d, { stunden: 1, fahrt: { art: 'km', km: 50 } });
  assert.equal(ist(d, 'p'), 4);
  assert.deepEqual(pruefeDaten(d).fehler ?? [], []);
});

test('km-Preis: Kunde vor Standard vor km-Satz der Nachkalkulation', () => {
  const d = daten();
  const p = d.projekte[0];
  // 0,3 = km-Satz aus STANDARD_NACHKALK
  assert.deepEqual(kmPreisVon(d, p), { preis: 0.3, quelle: 'standard' });
  d.einstellungen.kmPreis = 0.5;
  assert.deepEqual(kmPreisVon(d, p), { preis: 0.5, quelle: 'standard' });
  d.kunden[0].kmPreis = 0.9;
  assert.deepEqual(kmPreisVon(d, p), { preis: 0.9, quelle: 'kunde' });
});

test('Rechnung nach Stunden: Arbeit, Fahrzeit und Kilometer als eigene Zeilen', () => {
  const d = daten();
  d.kunden[0].kmPreis = 0.9;
  buchen(d, { stunden: 1.25, notiz: 'Aufmaß', fahrt: { art: 'km', km: 84 } });
  buchen(d, { stunden: 1, fahrt: { art: 'zeit', stunden: 0.5 } });
  const z = rechnungsZeilen(d, 'p');
  assert.deepEqual(z.map((x) => x.titel), ['Planungsleistung Mi 09.12.', 'Fahrzeit Mi 09.12.', 'Fahrtkosten Mi 09.12.']);
  assert.equal(z[0].stunden, 2.25);
  const r = rechnungBerechnen(d, 'p');
  // 2,25 h × 68 = 153; 0,5 h × 68 = 34; 84 km × 0,90 = 75,60
  assert.deepEqual(r.zeilen.map((x) => [x.menge, x.einheit, x.betrag]), [[2.25, 'Stunden', 153], [0.5, 'Stunden', 34], [84, 'km', 75.6]]);
  assert.equal(r.netto, 262.6);
  assert.equal(r.eintraege.length, 4);
  // Lexware kennt nur Stunden/Pauschal: km als 1 × Pauschal mit dem Betrag
  const lx = lexwareRechnung(d, { ...r, projektId: 'p', erstellt: TAG });
  assert.deepEqual(lx.zeilen[2], { name: 'Fahrtkosten Mi 09.12.', beschreibung: '84 km × 0,90 €', menge: 1, einheit: 'Pauschal', preisNetto: 75.6 });
  // offener Betrag enthält die Kilometer
  assert.equal(abrechnungUeberblick(d, d.projekte[0]).offenBetrag, 262.6);
  assert.equal(offenUebersicht(d, TAG)[0].offenBetrag, 262.6);
});

test('Pauschal: Kilometer kommen auf die Schlussrechnung, Fahrzeit steckt im Preis', () => {
  const d = daten({ pauschal: true });
  buchen(d, { stunden: 2, fahrt: { art: 'km', km: 100 } });
  buchen(d, { stunden: 1, fahrt: { art: 'zeit', stunden: 1 } });
  const r = rechnungBerechnen(d, 'p');
  // 1000 Pauschal + 100 km × 0,30
  assert.deepEqual(r.zeilen.map((x) => [x.einheit, x.betrag]), [['Pauschal', 1000], ['km', 30]]);
  assert.equal(offenUebersicht(d, TAG)[0].offenBetrag, 1030);
});

test('Besprechung steht nie mit Planungsleistung in einer Zeile', () => {
  const d = daten();
  buchen(d, { stunden: 2, notiz: 'Layout' });
  buchen(d, { stunden: 1.5, art: 'besprechung', notiz: 'Abstimmung Bauleitung', fahrt: { art: 'zeit', stunden: 1 } });
  for (const art of ['tag', 'tagPosition']) {
    const z = rechnungsZeilen(d, 'p', { art });
    assert.deepEqual(z.map((x) => [x.titel, x.stunden]), [['Planungsleistung Mi 09.12.', 2], ['Besprechung Mi 09.12.', 1.5], ['Fahrzeit Mi 09.12.', 1]], art);
  }
  assert.equal(rechnungsZeilen(d, 'p')[1].beschreibung, 'Pos. 1 Theke · Abstimmung Bauleitung');
});

test('Buchung ändern: Art umstellen, Kilometer ändern', () => {
  const d = daten();
  buchen(d, { stunden: 2, fahrt: { art: 'km', km: 40 } });
  const [a, k] = d.zeiteintraege;
  assert.equal(eintragBearbeiten(d, a.id, { datum: TAG, stunden: 2, positionNr: '1', art: 'besprechung' }), null);
  assert.equal(a.art, 'besprechung');
  assert.equal(eintragBearbeiten(d, a.id, { datum: TAG, stunden: 2, positionNr: '1', art: 'planung' }), null);
  assert.equal(a.art, undefined);
  // ohne art bleibt die Art, wie sie ist
  a.art = 'besprechung';
  eintragBearbeiten(d, a.id, { datum: TAG, stunden: 1, positionNr: '1' });
  assert.equal(a.art, 'besprechung');
  assert.equal(eintragBearbeiten(d, k.id, { datum: TAG, km: 55, positionNr: '1' }), null);
  assert.deepEqual([k.km, k.stunden], [55, 0]);
  assert.match(eintragBearbeiten(d, k.id, { datum: TAG, km: 0 }), /Kilometer/);
});
