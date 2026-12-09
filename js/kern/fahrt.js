// Buchen von Hand mit Notiz und Fahrt (Joachims Wunsch vom 09.12.2026). Ohne Oberfläche, ohne DOM.
//
// Fahrt ist ein eigener Zeiteintrag am selben Tag, damit sie auf der Rechnung eine eigene Zeile bekommt:
//   Fahrzeit:  { fahrt: 'zeit', stunden }        – zählt als Ist, auf der Rechnung Stunden × Stundensatz
//   Kilometer: { fahrt: 'km', km, stunden: 0 }   – zählt nicht als Ist, auf der Rechnung km × km-Preis

import { neueId } from './daten.js';

export const FAHRT_ART = [
  { id: 'keine', name: 'Keine' },
  { id: 'zeit', name: 'Fahrzeit' },
  { id: 'km', name: 'Kilometer' },
];

/** km-Preis für Rechnungen: eigener Wert, sonst der km-Satz aus der Nachkalkulation, sonst 0,30 € */
export const kmPreis = (daten) => daten.einstellungen.kmPreisRechnung ?? daten.einstellungen.nachkalk?.kmSatz ?? 0.3;

/**
 * Zeiteinträge für eine Buchung von Hand (ändert nichts).
 * b: { datum, projektId, positionNr, stunden, notiz, fahrt: { art: 'keine' | 'zeit' | 'km', stunden, km } }
 * Ergebnis: [Haupteintrag, Fahrt?] – leere Arbeitszeit (0 h) fällt weg, damit man auch nur eine Fahrt buchen kann.
 */
export function buchungEintraege(b) {
  const basis = { datum: b.datum, projektId: b.projektId, positionNr: b.positionNr ?? null };
  const liste = [];
  if (b.stunden > 0) liste.push({ id: neueId(), ...basis, stunden: b.stunden, notiz: (b.notiz ?? '').trim() });
  const f = b.fahrt ?? {};
  if (f.art === 'zeit' && f.stunden > 0) liste.push({ id: neueId(), ...basis, stunden: f.stunden, notiz: '', fahrt: 'zeit' });
  if (f.art === 'km' && f.km > 0) liste.push({ id: neueId(), ...basis, stunden: 0, km: Math.round(f.km), notiz: '', fahrt: 'km' });
  return liste;
}

/** Text für die Buchungsliste: „Fahrzeit“ oder „Fahrt 84 km“ */
export const fahrtText = (z) => (z.fahrt === 'km' ? `Fahrt ${z.km} km` : z.fahrt === 'zeit' ? 'Fahrzeit' : '');
