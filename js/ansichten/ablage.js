// Projektliste: „Neu aus der Ablage“. Kein eigener Entwurf: Karte, Zeilen und Pillen wie „Termin vorbei“.

import { el } from '../ui.js';
import * as zustand from '../zustand.js';
import { neueAusAblage, ausAblageAnlegen, ablageIgnorieren, statusAusAblage } from '../kern/ablage.js';
import { STATUS_NAME } from '../kern/daten.js';

const anzahl = (n, eins, mehr) => `${n} ${n === 1 ? eins : mehr}`;

/** Karte über der Projektliste, nur wenn es neue Projektordner gibt */
export function ablageKarte(d) {
  const ablage = zustand.ablage();
  const neu = neueAusAblage(d, ablage);
  if (!neu.length) return null;
  const heute = zustand.heute();
  return el('section', { class: 'karte termin-frage', 'aria-labelledby': 'h-ablage' }, [
    el('div', { class: 'label' }, 'Neu aus der Ablage'),
    el('h2', { id: 'h-ablage' }, neu.length === 1 ? 'Ein neuer Projektordner' : `${neu.length} neue Projektordner`),
    el('p', { class: 'kartentext' }, 'Übernehmen legt das Projekt mit seinen Positionen an, noch ohne Stunden. Die trägst du ein oder übernimmst sie aus dem Angebot.'),
    el('div', {}, neu.map((e) => el('div', { class: 'termin-frage-zeile' }, [
      el('div', { class: 'termin-wann zahl' }, [e.nr, e.kuerzel ? el('div', { class: 'termin-meta' }, e.kuerzel) : null]),
      el('div', { class: 'termin-was fuellung' }, [
        el('div', { class: 'zeile-text' }, e.name),
        el('div', { class: 'termin-meta' }, [
          e.kunde, e.positionen.length ? anzahl(e.positionen.length, 'Position', 'Positionen') : 'ohne Positionen', `als ${STATUS_NAME[statusAusAblage(e)]}`,
        ].filter(Boolean).join(' · ')),
      ]),
      el('div', { class: 'knopfreihe eng' }, [
        el('button', {
          type: 'button', class: 'pille haupt', 'data-fokus': `abl-ja-${e.nr}`,
          onclick: () => zustand.aendern((x) => { ausAblageAnlegen(x, e.nr, { ablage, heute }); }),
        }, 'Übernehmen'),
        el('button', {
          type: 'button', class: 'pille leise', 'data-fokus': `abl-nein-${e.nr}`, title: 'Nicht mehr vorschlagen (gilt auf allen Geräten)',
          onclick: () => zustand.aendern((x) => { ablageIgnorieren(x, e.nr); }),
        }, 'Ignorieren'),
      ]),
    ]))),
  ]);
}

/** Kleiner Hinweis unter der Liste: ausgeblendete Ordner wieder zeigen */
export function ablageAusgeblendet(d) {
  const ablage = zustand.ablage();
  const nrs = new Set(ablage?.projekte.map((e) => e.nr) ?? []);
  const aus = (d.einstellungen.ablageIgnoriert ?? []).filter((nr) => nrs.has(nr));
  if (!aus.length) return null;
  return el('p', { class: 'zeile-hinweis mit-abstand-mittel' }, [
    `${anzahl(aus.length, 'Ordner', 'Ordner')} aus der Ablage ausgeblendet (${aus.join(', ')}). `,
    el('button', {
      type: 'button', class: 'textknopf', 'data-fokus': 'abl-wieder',
      onclick: () => zustand.aendern((x) => { aus.forEach((nr) => ablageIgnorieren(x, nr, false)); }),
    }, 'Wieder zeigen'),
  ]);
}
