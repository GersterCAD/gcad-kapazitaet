// Offene Punkte als Terminrisiko (Leitstand t34). Ohne Oberfläche, ohne DOM.
//
// Der Leitstand schreibt offene-punkte.json ins private Daten-Repo (aus projektstand.json, also aus dem Infobuch).
// Darin stehen nur Zahlen je Projektnummer, keine Texte. Die App liest sie nur.
// Format (abgestimmt mit dem Leitstand am 09.12.2026):
//   { stand, quelle, erfasst: ['26-002', …], projekte: { '26-002': { blockiert, aufgaben, entscheidungen, sonstige,
//     aeltesteBlockade: 'YYYY-MM-DD' | null, aeltesterPunkt: 'YYYY-MM-DD' | null } } }
// blockiert = Fragen und Abstimmungen, die auf eine Antwort warten – das Terminrisiko.
// Wichtig: Ein Projekt, das nicht in „erfasst“ steht, ist NICHT ohne offene Punkte, sondern unbekannt.

import { ausText } from './datum.js';

export const BLOCKADE_WARNEN_AB_TAGE = 14;  // „Deine Woche“ meldet, was länger wartet
export const STAND_ALT_AB_TAGE = 3;         // ab da steht „Stand vom …“ dabei
const STATUS_AKTIV = ['auftrag', 'laeuft', 'pausiert'];

const DATUM = /^\d{4}-\d{2}-\d{2}$/;
const zahl = (x) => (Number.isFinite(x) && x >= 0 ? Math.round(x) : 0);
const datum = (x) => (typeof x === 'string' && DATUM.test(x) ? x : null);
const tageZwischen = (a, b) => Math.round((ausText(b) - ausText(a)) / 86400000);

/**
 * Datei prüfen und auf erlaubte Felder kürzen (nur Zahlen und Daten, nie Texte aus dem Infobuch).
 * Wirft bei einer Datei, die nicht passt. Ergebnis: { stand, quelle, quelleDatum, erfasst: Set, projekte }
 */
export function offenePunktePruefen(roh) {
  const d = typeof roh === 'string' ? JSON.parse(roh) : roh;
  if (!d || typeof d !== 'object' || !d.projekte || typeof d.projekte !== 'object' || !Array.isArray(d.erfasst)) {
    throw new Error('Das ist keine Datei mit offenen Punkten (offene-punkte.json).');
  }
  const projekte = {};
  for (const [nr, x] of Object.entries(d.projekte)) {
    if (!x || typeof x !== 'object') continue;
    projekte[nr] = {
      blockiert: zahl(x.blockiert), aufgaben: zahl(x.aufgaben), entscheidungen: zahl(x.entscheidungen), sonstige: zahl(x.sonstige),
      aeltesteBlockade: datum(x.aeltesteBlockade), aeltesterPunkt: datum(x.aeltesterPunkt),
    };
  }
  const quelle = typeof d.quelle === 'string' ? d.quelle.slice(0, 200) : '';
  // Wie alt die Zahlen sind, sagt der Projektstand-Lauf („projektstand.json vom 2026-12-02 …“), nicht die Erzeugung der Datei
  const ausQuelle = /(\d{4}-\d{2}-\d{2})/.exec(quelle)?.[1] ?? null;
  const stand = typeof d.stand === 'string' ? d.stand : null;
  return {
    stand, quelle, quelleDatum: ausQuelle ?? (stand ? stand.slice(0, 10) : null),
    erfasst: d.erfasst.filter((nr) => typeof nr === 'string'), projekte,
  };
}

/**
 * Lage eines Projekts. datei = Ergebnis von offenePunktePruefen() oder null.
 * Ergebnis: { lage, blockiert, aeltesteBlockade, seitTagen, standDatum, standAlt }
 *   lage: 'keineDatei'  – vom Leitstand ist noch nichts da
 *         'nichtErfasst' – das Projekt steht nicht im Infobuch: unbekannt, nicht „nichts offen“
 *         'nichtsOffen'  – erfasst, nichts wartet auf eine Antwort
 *         'blockiert'    – es wartet etwas auf eine Antwort
 */
export function offenePunkteLage(datei, projekt, heute) {
  if (!datei) return { lage: 'keineDatei' };
  const nr = projekt.nr || null;
  const standDatum = datei.quelleDatum;
  const standAlt = !!standDatum && tageZwischen(standDatum, heute) > STAND_ALT_AB_TAGE;
  const basis = { standDatum, standAlt };
  if (!nr || !datei.erfasst.includes(nr)) return { ...basis, lage: 'nichtErfasst' };
  const x = datei.projekte[nr];
  if (!x || x.blockiert === 0) return { ...basis, lage: 'nichtsOffen', blockiert: 0 };
  return {
    ...basis, lage: 'blockiert', blockiert: x.blockiert, aeltesteBlockade: x.aeltesteBlockade,
    seitTagen: x.aeltesteBlockade ? Math.max(0, tageZwischen(x.aeltesteBlockade, heute)) : null,
  };
}

/** Satz für die Projektseite, oder null, wenn es nichts zu sagen gibt */
export function offenePunkteSatz(l) {
  const datumText = (s) => { const [j, m, t] = s.split('-'); return `${t}.${m}.${j}`; };
  const stand = l.standAlt ? ` Stand vom ${datumText(l.standDatum)}.` : '';
  if (l.lage === 'keineDatei') return 'Offene Punkte: Vom Leitstand liegen noch keine Zahlen vor.';
  if (l.lage === 'nichtErfasst') return 'Offene Punkte: keine Daten. Das Projekt ist im Infobuch nicht erfasst.';
  if (l.lage !== 'blockiert') return null;
  const seit = l.seitTagen == null ? '' : l.seitTagen === 1 ? ' seit 1 Tag' : ` seit ${l.seitTagen} Tagen`;
  return l.blockiert === 1
    ? `1 Punkt wartet auf eine Antwort${seit}.${stand}`
    : `${l.blockiert} Punkte warten auf eine Antwort, der älteste${seit}.${stand}`;
}

/** Für „Deine Woche“: aktive Projekte, bei denen etwas länger als 14 Tage auf eine Antwort wartet, längste zuerst */
export function langeBlockaden(daten, datei, heute, ab = BLOCKADE_WARNEN_AB_TAGE) {
  if (!datei) return [];
  return daten.projekte
    .filter((p) => STATUS_AKTIV.includes(p.status))
    .map((p) => ({ projekt: p, ...offenePunkteLage(datei, p, heute) }))
    .filter((x) => x.lage === 'blockiert' && x.seitTagen != null && x.seitTagen > ab)
    .sort((a, b) => b.seitTagen - a.seitTagen);
}
