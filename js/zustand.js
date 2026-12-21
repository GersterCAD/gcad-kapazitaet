// Aktueller Stand der App: welcher Datensatz aktiv ist und dessen Daten.
// Jede Änderung läuft über aendern(), wird sofort gespeichert und an die Ansichten gemeldet.

import * as speicher from './speicher.js';
import { leereDaten, pruefeDaten } from './kern/daten.js';
import { beispielDaten, beispielTermine, beispielOffenePunkte, beispielAblage } from './kern/beispiel.js';
import { offenePunktePruefen } from './kern/offenepunkte.js';
import { alsText } from './kern/datum.js';
import * as kalender from './kalender.js';
import * as offenePunkteQuelle from './offenepunkte.js';
import * as ablageQuelle from './ablage.js';
import { ablagePruefen } from './kern/ablage.js';

let satz = 'echt';
let daten = leereDaten();
const hoerer = new Set();

export const aktiverSatz = () => satz;
export const istBeispiel = () => satz === 'beispiel';
export const aktuell = () => daten;

/** Heute als Text (YYYY-MM-DD) */
export const heute = () => alsText(new Date());

/** Optionen für plane(): heute und Termine. Bei den Beispieldaten erfundene Termine, sonst die aus dem Kalender. */
export const planOptionen = () => ({ heute: heute(), termine: istBeispiel() ? beispielTermine() : kalender.termine() });

/** Offene Punkte aus dem Leitstand (geprüft), bei den Beispieldaten erfundene Zahlen. null = noch keine Datei. */
export const offenePunkte = () => (istBeispiel() ? offenePunktePruefen(beispielOffenePunkte()) : offenePunkteQuelle.datei());

/** Projekte aus der Ablage (geprüft), bei den Beispieldaten erfundene Ordner. null = noch keine Datei. */
export const ablage = () => (istBeispiel() ? ablagePruefen(beispielAblage()) : ablageQuelle.datei());

/** Jetzigen Stand sichern, z. B. vor dem Löschen eines Projekts */
export const sichern = (anlass) => speicher.sicherungAnlegen(satz, daten, anlass);

export function abonnieren(f) { hoerer.add(f); return () => hoerer.delete(f); }
const melden = () => hoerer.forEach((f) => f(daten));

// Wer wissen will, wann sich die Daten wirklich geändert haben (z. B. der Abgleich)
const aenderungsHoerer = new Set();
export function beiAenderung(f) { aenderungsHoerer.add(f); return () => aenderungsHoerer.delete(f); }
const geaendert = (anlass) => aenderungsHoerer.forEach((f) => f(anlass));

/** Ansicht neu zeichnen, ohne Daten zu ändern (z. B. Formular auf- oder zuklappen) */
export const neuZeichnen = () => melden();

/** Beim Start: zuletzt aktiven Datensatz laden. Beim allerersten Start die Beispieldaten zeigen. */
export async function starten() {
  const gemerkt = await speicher.metaLaden('aktiverSatz');
  const echt = await speicher.satzLaden('echt');
  satz = gemerkt ?? (echt ? 'echt' : 'beispiel');
  await laden(satz);
  speicher.dauerhaftAnfragen().catch(() => {});
}

async function laden(name) {
  let d = await speicher.satzLaden(name);
  if (!d) {
    d = name === 'beispiel' ? beispielDaten() : leereDaten();
    await speicher.satzSpeichern(name, d);
  }
  const p = pruefeDaten(d);
  if (!p.ok) console.warn('Gespeicherte Daten mit Hinweisen:', p.fehler);
  daten = p.daten ?? leereDaten();
}

/** Beispieldaten an/aus. Deine echten Daten bleiben dabei unberührt. */
export async function beispielSchalten(an) {
  satz = an ? 'beispiel' : 'echt';
  await speicher.metaSpeichern('aktiverSatz', satz);
  await laden(satz);
  melden();
  geaendert('umschalten');
}

/** Beispieldaten auf den Anfangsstand zurücksetzen */
export async function beispielZuruecksetzen() {
  await speicher.satzLoeschen('beispiel');
  if (satz === 'beispiel') { await laden('beispiel'); melden(); }
}

/** Daten ändern: fn bekommt eine Kopie und ändert sie. */
export async function aendern(fn) {
  const neu = structuredClone(daten);
  fn(neu);
  daten = neu;
  await speicher.satzSpeichern(satz, daten);
  melden();
  geaendert('aendern');
}

/** Daten komplett ersetzen (Import, Wiederherstellen). Vorher wird der alte Stand gesichert. */
export async function ersetzen(neu, anlass) {
  await speicher.sicherungAnlegen(satz, daten, anlass);
  daten = neu;
  await speicher.satzSpeichern(satz, daten);
  melden();
  geaendert(anlass);
}
