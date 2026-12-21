// Projektliste nach Index B (Projektliste.dc.html): Titel „Projekte“, Filter als Pillen,
// je Projekt eine graue Kachel mit Farbstreifen, Status, Plan, Balken Ist/Soll, Abgabe und Startknopf.

import { el, plusIcon, zahlText } from '../ui.js';
import { abrechnungsText } from './projekt.js';
import * as zustand from '../zustand.js';
import { STATUS_FEST, soll, ist } from '../kern/daten.js';
import { plane } from '../kern/planung.js';
import { ausText, tagKurz } from '../kern/datum.js';
import { statusChip, planChip } from './projekt.js';
import { startKnopf } from './zeitstopper.js';
import * as stoppuhr from '../stoppuhr.js';
import { ablageKarte, ablageAusgeblendet } from './ablage.js';
import { projekteUnterseiten } from './kunden.js';

const FILTER = [
  { id: 'aktiv', name: 'Aktiv', status: ['auftrag', 'laeuft', 'pausiert'] },
  { id: 'anfragen', name: 'Anfragen', status: ['anfrage', 'angebot'] },
  { id: 'abgeschlossen', name: 'Abgeschlossen', status: ['abgeschlossen', 'abgesagt'] },
  { id: 'alle', name: 'Alle', status: null },
];
let filter = 'aktiv';

export function projektliste() {
  const d = zustand.aktuell();
  const plan = plane(d, zustand.planOptionen());
  const f = FILTER.find((x) => x.id === filter);
  const projekte = d.projekte
    .filter((p) => !f.status || f.status.includes(p.status))
    .sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999') || a.name.localeCompare(b.name));
  const anzahl = (x) => d.projekte.filter((p) => !x.status || x.status.includes(p.status)).length;

  return el('div', { class: 'seite' }, [
    el('div', { class: 'seitenkopf mitte' }, [
      el('h1', {}, 'Projekte'),
      projekteUnterseiten('projekte'),
      el('a', { class: 'pille haupt gross', href: '#/projekte/neu' }, [plusIcon(), 'Projekt anlegen']),
    ]),
    ablageKarte(d),
    el('div', { class: 'filterpillen', role: 'group', 'aria-label': 'Projekte filtern' }, FILTER.map((x) =>
      el('button', {
        type: 'button', class: 'pille filter', 'aria-pressed': String(x.id === filter), 'data-fokus': `filter-${x.id}`,
        onclick: () => { filter = x.id; zustand.neuZeichnen(); },
      }, [x.name, el('span', { class: 'filter-zahl zahl' }, ` ${anzahl(x)}`)]))),
    projekte.length
      ? el('section', { class: 'projektkacheln', 'aria-label': 'Projektliste' }, projekte.map((p) => projektKachel(d, plan, p, stoppuhr.zuletzt()[0]?.projektId)))
      : el('section', { class: 'karte', 'aria-label': 'Projektliste' }, [el('p', { class: 'zeile-hinweis' }, filter === 'aktiv' ? 'Keine laufenden Projekte. Leg eins an oder schau bei den Anfragen.' : 'Hier ist nichts.')]),
    ablageAusgeblendet(d),
  ]);
}

// Aktive Aufträge bekommen den Startknopf für den Schnellstart (Timer.dc.html)
const MIT_START = ['auftrag', 'laeuft'];

function projektKachel(d, plan, p, zuletztId) {
  const sollH = soll(p);
  const istH = ist(d, p.id);
  const info = STATUS_FEST.includes(p.status) ? plan.projekte[p.id] : null;
  const anfrage = ['anfrage', 'angebot'].includes(p.status);
  const angebot = anfrage ? (d.angebote ?? []).find((a) => a.projektId === p.id) : null;
  // Unterzeile wie im Entwurf: Kunde · nach Stunden/pauschal (Anfragen: Angebot AN …), vorne die Projektnummer
  const unter = [p.nr, p.kunde, angebot ? `Angebot ${angebot.nummer}` : abrechnungsText(p)].filter(Boolean).join(' · ');
  const anteil = sollH > 0 ? Math.min(100, (istH / sollH) * 100) : 0;
  return el('div', { class: 'projektkachel' }, [
    el('span', {
      class: `farbstreifen${anfrage ? ' anfrage' : ''}`, 'aria-hidden': 'true',
      style: p.farbe && !anfrage ? `background:${p.farbe}` : null,
    }),
    el('a', { class: 'projektkachel-name', href: `#/projekte/${p.id}` }, [
      el('div', { class: 'zeile-titel' }, p.name),
      unter ? el('div', { class: 'zeile-hinweis' }, unter) : null,
    ]),
    el('div', { class: 'projektkachel-chips' }, [
      el('span', { class: 'spalte-status' }, (() => { const c = statusChip(p); if (anfrage) c.classList.add('rand-stahl'); else if (!STATUS_FEST.includes(p.status)) c.classList.add('weiss'); return c; })()),
      el('span', { class: 'spalte-plan' }, info ? planChip(info.status) : null),
    ]),
    el('div', { class: 'spalte-istsoll' }, [
      el('div', { class: 'istsoll-text zahl' }, [el('span', { class: 'sekundaer' }, 'Ist / Soll'), el('span', { class: 'fett' }, `${zahlText(istH)} / ${zahlText(sollH)} h`)]),
      el('div', { class: 'istsoll-balken', 'aria-hidden': 'true' }, el('div', { class: istH > sollH ? 'drueber' : null, style: `width:${anteil.toFixed(0)}%` })),
    ]),
    el('div', { class: 'spalte-abgabe zahl' }, [el('div', { class: 'klein-label' }, 'Abgabe'), p.deadline ? tagKurz(ausText(p.deadline)) : '–']),
    el('div', { class: 'spalte-start' }, MIT_START.includes(p.status) ? startKnopf(p, { hervor: p.id === zuletztId }) : null),
  ]);
}
