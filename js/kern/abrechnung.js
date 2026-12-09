// Rechnungszeilen aus Zeiteinträgen – Vorbereitung für Lexware Office. Ohne Oberfläche, ohne DOM.
// Standard: je Tag und Projekt eine Zeile, damit viele kleine Einträge (0,5 h + 0,75 h + 2 h) nicht kleinlich wirken.

import { ausText, tagLang, tagKurz } from './datum.js';
import { ist } from './daten.js';
import { kmPreis, leistungArt } from './fahrt.js';

export const ZUSAMMENFASSEN = [
  { id: 'tag', name: 'je Tag', text: 'Eine Zeile je Tag und Projekt' },
  { id: 'tagPosition', name: 'je Tag und Position', text: 'Eine Zeile je Tag und Position' },
  { id: 'einzeln', name: 'jeder Eintrag', text: 'Jeder Zeiteintrag als eigene Zeile' },
];
export const STANDARD_ZUSAMMENFASSEN = 'tag';

const runde = (h) => Math.round(h * 100) / 100;

export const ABRECHNUNGSART = [
  { id: 'stunden', name: 'nach Stunden' },
  { id: 'pauschal', name: 'Pauschal' },
];

/** Kunde zu einem Projekt (über den Namen im Projekt) */
export const kundeVon = (daten, p) => (p?.kunde ? (daten.kunden ?? []).find((k) => k.name === p.kunde.trim()) ?? null : null);

/** Stundensatz: am Auftrag eingetragen, sonst vom Kunden, sonst null */
export function stundensatz(daten, p) {
  if (p?.stundensatz > 0) return { satz: p.stundensatz, quelle: 'auftrag' };
  const k = kundeVon(daten, p);
  if (k?.stundensatz > 0) return { satz: k.stundensatz, quelle: 'kunde' };
  return { satz: null, quelle: null };
}

/**
 * Überblick für ein Projekt.
 * Stunden: { art, satz, quelle, offenH, offenBetrag }
 * Pauschal: { art, pauschalpreis, istH, effektiverSatz } – was eine Stunde bei diesem Pauschalpreis bisher wert war
 */
export function abrechnungUeberblick(daten, p) {
  if (p.abrechnungsart === 'pauschal') {
    const istH = ist(daten, p.id);
    return { art: 'pauschal', pauschalpreis: p.pauschalpreis ?? null, istH: runde(istH), effektiverSatz: p.pauschalpreis > 0 && istH > 0 ? runde(p.pauschalpreis / istH) : null };
  }
  const { satz, quelle } = stundensatz(daten, p);
  const offenH = offeneStunden(daten, p.id);
  const km = offeneKm(daten, p.id);
  return { art: 'stunden', satz, quelle, offenH, km: km.km, kmBetrag: km.betrag, offenBetrag: satz ? runde(offenH * satz + km.betrag) : null };
}

/** Betrag deutsch: „1.234,50 €“ */
export const euro = (x) => new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(x);

/**
 * Rechnungszeilen eines Projekts: noch nicht abgerechnete Zeiteinträge, optional im Zeitraum [von, bis].
 * Ergebnis: [{ datum, stunden, satz, betrag, text, positionen: [nr], eintraege: [id] }], nach Datum sortiert.
 * Bei Pauschal-Aufträgen ohne Satz und Betrag (die Stunden sind dann nur zur Information).
 */
export function rechnungsZeilen(daten, projektId, { von, bis, art, nur } = {}) {
  art ??= daten.einstellungen.abrechnungZusammenfassen ?? STANDARD_ZUSAMMENFASSEN;
  const p = daten.projekte.find((x) => x.id === projektId);
  const satz = p?.abrechnungsart === 'pauschal' ? null : stundensatz(daten, p).satz;
  const posName = (nr) => {
    const pos = p?.positionen.find((x) => x.nr === nr);
    return pos ? `Pos. ${pos.nr} ${pos.bezeichnung}`.trim() : nr ? `Pos. ${nr}` : '';
  };
  const alle = daten.zeiteintraege
    .filter((z) => z.projektId === projektId && offen(z) && (z.stunden > 0 || z.km > 0) && (!von || z.datum >= von) && (!bis || z.datum <= bis) && (!nur || nur.has(z.id)))
    .sort((a, b) => a.datum.localeCompare(b.datum) || (a.von ?? '').localeCompare(b.von ?? ''));
  const eintraege = alle.filter((z) => !z.fahrt && z.stunden > 0);

  const gruppen = new Map();
  for (const z of eintraege) {
    // Besprechungen nie mit Planungsleistung zusammenfassen
    const la = leistungArt(z);
    const schluessel = art === 'einzeln' ? z.id : art === 'tagPosition' ? `${z.datum}|${la}|${z.positionNr ?? ''}` : `${z.datum}|${la}`;
    if (!gruppen.has(schluessel)) gruppen.set(schluessel, { datum: z.datum, leistung: la, stunden: 0, positionen: [], notizen: [], eintraege: [], zeiten: [] });
    const g = gruppen.get(schluessel);
    g.stunden += z.stunden;
    if (z.positionNr != null && !g.positionen.includes(z.positionNr)) g.positionen.push(z.positionNr);
    if (z.notiz && !z.notiz.startsWith('Termin: ') && !g.notizen.includes(z.notiz)) g.notizen.push(z.notiz);
    if (z.notiz?.startsWith('Termin: ')) g.notizen.push(z.notiz.slice(8));
    if (z.von && z.bis) g.zeiten.push(`${z.von}–${z.bis}`);
    g.eintraege.push(z.id);
  }

  const arbeit = [...gruppen.values()].map((g) => {
    const teile = [tagLang(ausText(g.datum))];
    const bespr = g.leistung === 'besprechung';
    if (bespr) teile.push('Besprechung');
    const wort = bespr ? 'Besprechung' : 'Planungsleistung';
    const pos = g.positionen.map(posName).filter(Boolean);
    if (pos.length) teile.push(pos.join(', '));
    if (art === 'einzeln' && g.zeiten.length) teile.push(g.zeiten.join(', '));
    if (g.notizen.length) teile.push(g.notizen.join('; '));
    const stunden = runde(g.stunden);
    // Für Lexware: Leistung „Planungsleistung Fr 23.10.“, darunter Positionen und Notizen (Rechnung.dc.html)
    const titel = art === 'einzeln' && g.zeiten.length ? `${wort} ${tagKurz(ausText(g.datum))} ${g.zeiten.join(', ')}` : `${wort} ${tagKurz(ausText(g.datum))}`;
    const beschreibung = [pos.join(', '), g.notizen.join('; ')].filter(Boolean).join(' · ');
    return { datum: g.datum, leistung: g.leistung, stunden, satz, betrag: satz ? runde(stunden * satz) : null, text: teile.join(' · '), titel, beschreibung, positionen: g.positionen, eintraege: g.eintraege };
  });
  return [...arbeit, ...fahrtZeilen(daten, alle, satz, p)].sort((a, b) => a.datum.localeCompare(b.datum) || rang(a) - rang(b));
}

const rang = (z) => (z.fahrt === 'km' ? 3 : z.fahrt === 'zeit' ? 2 : z.leistung === 'besprechung' ? 1 : 0);

/**
 * Fahrt als eigene Rechnungszeilen, je Tag und Art eine Zeile (Buchen von Hand, 09.12.2026):
 * Fahrzeit = Stunden × Stundensatz, Kilometer = km × km-Preis (auch bei Pauschal-Aufträgen ein Betrag).
 */
export function fahrtZeilen(daten, eintraege, satz, p) {
  const gruppen = new Map();
  for (const z of eintraege.filter((x) => x.fahrt === 'zeit' || x.fahrt === 'km')) {
    const k = `${z.datum}|${z.fahrt}`;
    if (!gruppen.has(k)) gruppen.set(k, { datum: z.datum, fahrt: z.fahrt, stunden: 0, km: 0, eintraege: [] });
    const g = gruppen.get(k);
    if (z.fahrt === 'km') g.km += z.km ?? 0; else g.stunden += z.stunden;
    g.eintraege.push(z.id);
  }
  const preis = kmPreis(daten, p);
  return [...gruppen.values()].map((g) => {
    const tag = tagKurz(ausText(g.datum));
    if (g.fahrt === 'km') {
      return {
        datum: g.datum, fahrt: 'km', stunden: 0, km: g.km, menge: g.km, einheit: 'km', preis, satz: null, betrag: runde(g.km * preis),
        text: `${tagLang(ausText(g.datum))} · Fahrtkosten ${g.km} km`, titel: `Fahrtkosten ${tag}`, beschreibung: '', positionen: [], eintraege: g.eintraege,
      };
    }
    const stunden = runde(g.stunden);
    return {
      datum: g.datum, fahrt: 'zeit', stunden, satz, betrag: satz ? runde(stunden * satz) : null,
      text: `${tagLang(ausText(g.datum))} · Fahrzeit`, titel: `Fahrzeit ${tag}`, beschreibung: '', positionen: [], eintraege: g.eintraege,
    };
  });
}

/** Offen = noch nicht abgerechnet und in keiner Rechnung */
export const offen = (z) => !z.abgerechnet && !z.rechnungId;

/** Summe der offenen Stunden eines Projekts */
export const offeneStunden = (daten, projektId) => runde(
  daten.zeiteintraege.filter((z) => z.projektId === projektId && offen(z)).reduce((s, z) => s + z.stunden, 0));

/** Offene Kilometer eines Projekts: { km, betrag, eintraege } (km × km-Preis) */
export function offeneKm(daten, projektId) {
  const liste = daten.zeiteintraege.filter((z) => z.projektId === projektId && offen(z) && z.fahrt === 'km' && z.km > 0);
  const km = liste.reduce((s, z) => s + z.km, 0);
  const p = daten.projekte.find((x) => x.id === projektId);
  return { km, betrag: runde(km * kmPreis(daten, p)), eintraege: liste.map((z) => z.id) };
}
