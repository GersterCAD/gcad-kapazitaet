// Offene Punkte aus dem Leitstand (offene-punkte.json im privaten Daten-Repo, geschrieben vom Leitstand, Leitstand t34).
// Nur Zahlen je Projektnummer. Liegt nur im Browser (IndexedDB, meta 'offenePunkte'), nicht in den Kapazitätsdaten.

import * as speicher from './speicher.js';
import * as github from './github.js';
import { offenePunktePruefen } from './kern/offenepunkte.js';

let stand = { datei: null, abgeglichen: null, fehler: null };
const hoerer = new Set();
const melden = () => hoerer.forEach((f) => f());

export const abonnieren = (f) => { hoerer.add(f); return () => hoerer.delete(f); };
export const datei = () => stand.datei;
export const info = () => stand;

export async function starten() {
  stand = { ...stand, ...((await speicher.metaLaden('offenePunkte')) ?? {}) };
}

/** Von GitHub holen (wenn verbunden). Fehlt die Datei, bleibt „keine Datei“; bei Fehlern bleibt der alte Stand. */
export async function abgleichen() {
  if (!github.verbunden()) return false;
  try {
    const text = await github.dateiHolen('offene-punkte.json');
    stand = { datei: text == null ? null : offenePunktePruefen(text), abgeglichen: new Date().toISOString(), fehler: null };
  } catch (f) {
    stand = { ...stand, fehler: f.message };
  }
  await speicher.metaSpeichern('offenePunkte', stand);
  melden();
  return !stand.fehler;
}

/** Alle 15 Minuten und beim Zurückkehren in die App */
export function automatisch() {
  const los = () => { if (github.verbunden()) abgleichen(); };
  los();
  setInterval(los, 15 * 60 * 1000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !github.verbunden()) return;
    const alt = stand.abgeglichen ? Date.now() - new Date(stand.abgeglichen) : Infinity;
    if (alt > 5 * 60 * 1000) abgleichen();
  });
}
