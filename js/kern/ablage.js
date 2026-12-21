// Projekte aus der Ablage (NAS) übernehmen. Ohne Oberfläche, ohne DOM.
//
// Ein Programm auf Joachims Mac (werkzeuge/ablage/ablage-lesen.py) liest die Projektordner ab 2027
// (10_Projekte-JJJJ, auch Sammelordner wie JJ-100_Kunde mit JJ-101_…) und legt ablage.json im privaten Daten-Repo ab:
//   { version: 1, stand, jahre: [2027], projekte: [{ nr, kuerzel, name, kunde, kundenProjektNr, status, ordner,
//     positionen: [{ nr, bezeichnung }] }] }
// Positionen sind die Ordner NNN_Bezeichnung in 02_Positionen (ohne 000_Allgemein und die Vorlage).
// Die App legt nichts von selbst an: neue Projekte werden vorgeschlagen (Joachims Wahl: ein Klick, alte Ordner
// bleiben draußen). Bei übernommenen Projekten ergänzt sie neue Positionsordner, gelöscht wird nie etwas.

import { neueId } from './daten.js';

const NR = /^\d{2}-\d{3}$/;
const POS_NR = /^\d{3}$/;
const text = (x, max = 300) => (typeof x === 'string' ? x.trim().slice(0, max) : '');

/** ablage.json prüfen: nur bekannte Felder, nur Text. Gibt null zurück, wenn die Datei nicht lesbar ist. */
export function ablagePruefen(roh) {
  let j = roh;
  if (typeof roh === 'string') { try { j = JSON.parse(roh); } catch { return null; } }
  if (!j || typeof j !== 'object' || !Array.isArray(j.projekte)) return null;
  const gesehen = new Set();
  const projekte = [];
  for (const p of j.projekte) {
    const nr = text(p?.nr, 6);
    if (!NR.test(nr) || gesehen.has(nr)) continue;
    gesehen.add(nr);
    const posGesehen = new Set();
    const positionen = (Array.isArray(p.positionen) ? p.positionen : [])
      .map((x) => ({ nr: text(x?.nr, 3), bezeichnung: text(x?.bezeichnung, 120) }))
      .filter((x) => POS_NR.test(x.nr) && x.nr !== '000' && !posGesehen.has(x.nr) && posGesehen.add(x.nr))
      .sort((a, b) => a.nr.localeCompare(b.nr));
    projekte.push({
      nr, kuerzel: text(p.kuerzel, 40), name: text(p.name, 160) || nr, kunde: text(p.kunde, 120),
      kundenProjektNr: text(p.kundenProjektNr, 60), status: text(p.status, 40).toLowerCase(), ordner: text(p.ordner, 300),
      positionen,
    });
  }
  projekte.sort((a, b) => a.nr.localeCompare(b.nr));
  return { stand: text(j.stand, 40) || null, jahre: Array.isArray(j.jahre) ? j.jahre.filter(Number.isInteger) : [], projekte };
}

/** Projekt der App zu einem Ablage-Eintrag: zuerst über die Verknüpfung, dann über die Nummer */
export function projektZurAblage(daten, eintrag) {
  return daten.projekte.find((p) => p.ablage?.nr === eintrag.nr) ?? daten.projekte.find((p) => p.nr === eintrag.nr) ?? null;
}

/** Status aus dem Steckbrief: „angebot“ → Angebot, sonst Anfrage. Abgeschlossene werden nicht vorgeschlagen. */
export function statusAusAblage(eintrag) {
  return eintrag.status.startsWith('angebot') ? 'angebot' : 'anfrage';
}
const vorbei = (e) => /^(abgeschlossen|abgesagt|storniert)/.test(e.status);

/** Neue Projekte aus der Ablage: noch nicht in der App, nicht ignoriert, nicht abgeschlossen */
export function neueAusAblage(daten, ablage) {
  if (!ablage) return [];
  const ignoriert = new Set(daten.einstellungen?.ablageIgnoriert ?? []);
  return ablage.projekte.filter((e) => !ignoriert.has(e.nr) && !vorbei(e) && !projektZurAblage(daten, e));
}

const positionAus = (x) => ({ nr: x.nr, bezeichnung: x.bezeichnung, sollH: 0 });

/** Projekt aus einem Ablage-Eintrag anlegen (ändert daten). Ohne Stunden – die kommen von dir oder aus dem Angebot. */
export function ausAblageAnlegen(daten, nr, { ablage, heute }) {
  const e = ablage?.projekte.find((x) => x.nr === nr);
  if (!e) throw new Error('Das Projekt steht nicht in der Ablage.');
  if (projektZurAblage(daten, e)) throw new Error(`Projekt ${nr} gibt es schon.`);
  const id = neueId();
  daten.projekte.push({
    id, nr: e.nr, name: e.name, kunde: e.kunde, art: '', status: statusAusAblage(e),
    start: '', deadline: '', prioritaet: 2, farbe: '', schaetzungH: 0, puffer: daten.einstellungen.standardPuffer ?? 10,
    positionen: e.positionen.map(positionAus),
    abrechnungsart: 'stunden', stundensatz: null, pauschalpreis: null,
    ablage: { nr: e.nr, ordner: e.ordner, uebernommen: heute },
  });
  return id;
}

/** Ablage-Eintrag ausblenden (gilt auf allen Geräten) oder wieder zeigen */
export function ablageIgnorieren(daten, nr, an = true) {
  const liste = new Set(daten.einstellungen.ablageIgnoriert ?? []);
  if (an) liste.add(nr); else liste.delete(nr);
  daten.einstellungen.ablageIgnoriert = [...liste].sort();
}

/**
 * Neue Positionsordner bei Projekten, die aus der Ablage kommen. Nur ergänzen, nie löschen oder umbenennen
 * (Positionen mit gebuchter Zeit oder Preis aus dem Angebot sollen bleiben). Gibt [{ projektId, nr, bezeichnung }] zurück.
 */
export function neuePositionen(daten, ablage) {
  if (!ablage) return [];
  const neu = [];
  for (const e of ablage.projekte) {
    const p = daten.projekte.find((x) => x.ablage?.nr === e.nr);
    if (!p || ['abgeschlossen', 'abgesagt'].includes(p.status)) continue;
    const da = new Set(p.positionen.map((x) => x.nr));
    for (const x of e.positionen) if (!da.has(x.nr)) neu.push({ projektId: p.id, nr: x.nr, bezeichnung: x.bezeichnung });
  }
  return neu;
}

/** Neue Positionen eintragen (ändert daten). Gibt die Anzahl zurück. */
export function positionenErgaenzen(daten, ablage) {
  const neu = neuePositionen(daten, ablage);
  for (const x of neu) {
    const p = daten.projekte.find((y) => y.id === x.projektId);
    p.positionen.push(positionAus(x));
    p.positionen.sort((a, b) => String(a.nr).localeCompare(String(b.nr), 'de', { numeric: true }));
  }
  return neu.length;
}
