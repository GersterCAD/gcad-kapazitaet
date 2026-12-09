// Buchen von Hand mit Notiz und Fahrt (Joachims Wunsch vom 09.12.2026). Ohne Oberfläche, ohne DOM.
//
// Fahrt ist ein eigener Zeiteintrag am selben Tag, damit sie auf der Rechnung eine eigene Zeile bekommt:
//   Fahrzeit:  { fahrt: 'zeit', stunden }        – zählt als Ist, auf der Rechnung Stunden × Stundensatz
//   Kilometer: { fahrt: 'km', km, stunden: 0 }   – zählt nicht als Ist, auf der Rechnung km × km-Preis

import { neueId } from './daten.js';

// Art der Leistung: Besprechungen stehen auf der Rechnung immer in eigener Zeile (Joachims Wunsch 09.12.2026)
export const LEISTUNG_ART = [
  { id: 'planung', name: 'Planung', titel: 'Planungsleistung' },
  { id: 'besprechung', name: 'Besprechung', titel: 'Besprechung' },
];
export const leistungArt = (z) => (z?.art === 'besprechung' ? 'besprechung' : 'planung');

export const FAHRT_ART = [
  { id: 'keine', name: 'Keine' },
  { id: 'zeit', name: 'Fahrzeit' },
  { id: 'km', name: 'Kilometer' },
];

export const STANDARD_KM_PREIS = 0.3;

/**
 * km-Preis auf der Rechnung (Joachims Wunsch 09.12.2026: Standard + Preis je Kunde, z. B. 0,90 €, wenn die Fahrzeit drinsteckt).
 * Kunde vor Standard (Einstellungen → Abrechnung) vor km-Satz der Nachkalkulation. Ergebnis: { preis, quelle: 'kunde' | 'standard' }
 */
export function kmPreisVon(daten, p) {
  const k = p?.kunde ? (daten.kunden ?? []).find((x) => x.name === p.kunde.trim()) : null;
  if (k?.kmPreis > 0) return { preis: k.kmPreis, quelle: 'kunde' };
  return { preis: daten.einstellungen.kmPreis ?? daten.einstellungen.nachkalk?.kmSatz ?? STANDARD_KM_PREIS, quelle: 'standard' };
}

/** km-Preis als Zahl (siehe kmPreisVon) */
export const kmPreis = (daten, p) => kmPreisVon(daten, p).preis;

/**
 * Zeiteinträge für eine Buchung von Hand (ändert nichts).
 * b: { datum, projektId, positionNr, stunden, von?, bis?, notiz, art?: 'planung' | 'besprechung', fahrt: { art: 'keine' | 'zeit' | 'km', stunden, km } }
 * Ergebnis: [Haupteintrag, Fahrt?] – leere Arbeitszeit (0 h) fällt weg, damit man auch nur eine Fahrt buchen kann.
 */
export function buchungEintraege(b) {
  const basis = { datum: b.datum, projektId: b.projektId, positionNr: b.positionNr ?? null };
  const liste = [];
  if (b.stunden > 0) liste.push({ id: neueId(), ...basis, stunden: b.stunden, ...(b.von && b.bis ? { von: b.von, bis: b.bis } : {}), ...(b.art === 'besprechung' ? { art: 'besprechung' } : {}), notiz: (b.notiz ?? '').trim() });
  const f = b.fahrt ?? {};
  if (f.art === 'zeit' && f.stunden > 0) liste.push({ id: neueId(), ...basis, stunden: f.stunden, notiz: '', fahrt: 'zeit' });
  if (f.art === 'km' && f.km > 0) liste.push({ id: neueId(), ...basis, stunden: 0, km: Math.round(f.km), notiz: '', fahrt: 'km' });
  return liste;
}

/** Text für die Buchungsliste: „Fahrzeit“ oder „Fahrt 84 km“ */
export const fahrtText = (z) => (z.fahrt === 'km' ? `Fahrt ${z.km} km` : z.fahrt === 'zeit' ? 'Fahrzeit' : '');
