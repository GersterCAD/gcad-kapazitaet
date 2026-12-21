// Projektseite nach Index B (Projektseite.dc.html): Kopf mit „‹ Projekte“, Kennzahlen Soll, Ist, Rest,
// Prognose, Offen, Zeitstopper, Soll-Ist je Position, Offen zur Abrechnung, Karte für Pauschalprojekte.
// Dazu aus Index A: Meilensteine, Zeit buchen, Lernwert.

import { el, stepper, wahlPille, feldGruppe, zahlText, hakenIcon, glockeIcon, kreuzIcon, plusIcon } from '../ui.js';
import * as zustand from '../zustand.js';
import { STATUS_FEST, STATUS_NAME, soll, ist, neueId } from '../kern/daten.js';
import { plane } from '../kern/planung.js';
import { spaetesterStart, STATUS_SPAETEST } from '../kern/spaetest.js';
import { offenePunkteLage, offenePunkteSatz, BLOCKADE_WARNEN_AB_TAGE } from '../kern/offenepunkte.js';
import { lernwerte, LERNWERT_AB } from '../kern/lernwert.js';
import { ausText, alsText, plusTage, tagKurz, isoWoche } from '../kern/datum.js';
import { loeschKnopf } from './einstellungen.js';
import { meilensteineExportieren } from './kalender.js';
import { timerKarte, positionsRaster } from './zeitstopper.js';
import { eintragBearbeiten, minutenAus, runden, STANDARD_RUNDUNG } from '../kern/timer.js';
import { rechnungenVon, offenUebersicht } from '../kern/rechnung.js';
import { rechnungsZeilen, ZUSAMMENFASSEN, STANDARD_ZUSAMMENFASSEN, abrechnungUeberblick, euro, stundensatz } from '../kern/abrechnung.js';
import { angebotAusProjekt, angebotFuerProjekt, angebotsStundenAbweichung, angebotsStundenUebernehmen } from '../kern/angebot.js';
import { buchungEintraege, kmPreisVon, fahrtText, FAHRT_ART, LEISTUNG_ART, leistungArt } from '../kern/fahrt.js';

const PLAN_CHIP = { imPlan: ['gruen', 'im Plan'], knapp: ['gelb', 'knapp'], zuSpaet: ['rot', 'zu spät'] };

export function planChip(status) {
  const [art, text] = PLAN_CHIP[status] ?? ['', status];
  return el('span', { class: `chip ${art}` }, text);
}

/** Status als Chip: feste Aufträge graphit wie im Entwurf („Auftrag · läuft“), sonst hell */
export function statusChip(p) {
  const text = p.status === 'laeuft' ? 'Auftrag · läuft' : STATUS_NAME[p.status].replace(/^./, (c) => c.toUpperCase());
  return el('span', { class: `chip${STATUS_FEST.includes(p.status) ? ' dunkel' : ''}` }, text);
}

/** „1 Woche und 2 Tage vorher“, „am Tag“, „keine Erinnerung“ */
/** „nach Stunden“ oder „pauschal“ (Unterzeile in Liste und Kopf, Projektliste.dc.html) */
export function abrechnungsText(p) {
  return p.abrechnungsart === 'pauschal' ? 'pauschal' : 'nach Stunden';
}

/** Unterzeile im Kopf wie im Entwurf: „Kunde · nach Stunden · 72,00 €/h vom Kunden · Abgabe Fr 27.11.“ */
function kopfZeile(d, p) {
  let satz = null;
  if (p.abrechnungsart === 'pauschal') satz = p.pauschalpreis > 0 ? euro(p.pauschalpreis) : null;
  else {
    const s = stundensatz(d, p);
    if (s.satz) satz = `${euro(s.satz)}/h ${s.quelle === 'kunde' ? 'vom Kunden' : 'für diesen Auftrag'}`;
  }
  return [p.kunde, abrechnungsText(p), satz, p.deadline && `Abgabe ${tagKurz(ausText(p.deadline))}`].filter(Boolean).join(' · ');
}

export function erinnerungText(tage = []) {
  const vorher = [...new Set(tage)].filter((t) => t > 0).sort((a, b) => b - a).map((t) =>
    t % 7 === 0 ? `${t / 7} ${t === 7 ? 'Woche' : 'Wochen'}` : `${t} ${t === 1 ? 'Tag' : 'Tage'}`);
  const teile = [];
  if (vorher.length) teile.push(`${vorher.join(' und ')} vorher`);
  if (tage.includes(0)) teile.push('am Tag');
  return teile.length ? teile.join(' und ') : 'keine Erinnerung';
}

// Zustand der Seite, der beim Neuzeichnen erhalten bleibt
let seite = { projektId: null };
function seitenZustand(id) {
  if (seite.projektId !== id) {
    seite = { projektId: id, pos: null, stunden: 1, datum: null, datumOffen: false, meilensteinOffen: null, letzteBuchung: null, eintragOffen: null, eintragFehler: '', alleBuchungen: false, notiz: '', fahrtArt: 'keine', fahrtH: 1, km: '', vonBis: false, von: '', bis: '', art: 'planung' };
  }
  return seite;
}

export function projektKontext(p) {
  const n = p.positionen.length;
  return [p.name, n ? el('span', { class: 'sekundaer' }, ` · ${n} ${n === 1 ? 'Position' : 'Positionen'}`) : null];
}

export function projektseite(id) {
  const d = zustand.aktuell();
  const p = d.projekte.find((x) => x.id === id);
  if (!p) {
    return el('div', { class: 'seite' }, [
      el('div', { class: 'label' }, 'Projekt'),
      el('h1', {}, 'Projekt nicht gefunden'),
      el('p', { class: 'einleitung' }, ['Vielleicht wurde es gelöscht. ', el('a', { href: '#/projekte' }, 'Zur Projektliste')]),
    ]);
  }
  const s = seitenZustand(id);
  const optionen = zustand.planOptionen();
  const plan = plane(d, optionen);
  const info = STATUS_FEST.includes(p.status) ? plan.projekte[p.id] : null;
  const spaet = STATUS_SPAETEST.includes(p.status) && p.deadline ? spaetesterStart(d, p.id, { ...optionen, plan }) : null;

  const unterzeile = kopfZeile(d, p);

  return el('div', { class: 'seite projektseite' }, [
    el('div', { class: 'seitenkopf' }, [
      el('div', {}, [
        el('div', { class: 'kopf-zurueck-zeile' }, [
          el('a', { class: 'zurueck-link', href: '#/projekte' }, '‹ Projekte'),
          p.nr || p.art ? el('span', { class: 'sekundaer' }, ` · ${[p.nr, p.art].filter(Boolean).join(' · ')}`) : null,
        ]),
        el('h1', {}, p.positionen.length ? `${p.name} · ${p.positionen.length} ${p.positionen.length === 1 ? 'Position' : 'Positionen'}` : p.name),
        el('div', { class: 'knopfreihe mit-abstand-mittel' }, [
          statusChip(p),
          unterzeile ? el('span', { class: 'zeile-text sekundaer zahl' }, unterzeile) : null,
        ]),
      ]),
      el('div', { class: 'knopfreihe' }, [
        ['anfrage', 'angebot'].includes(p.status) ? el('a', { class: 'pille hoch', href: `#/anfragen/${p.id}` }, 'Anfrage prüfen') : null,
        angebotKnopf(d, p),
        STATUS_FEST.includes(p.status) || ['abgeschlossen', 'pausiert'].includes(p.status) ? el('a', { class: 'pille hoch', href: `#/projekte/${p.id}/nachkalkulation` }, 'Nachkalkulation') : null,
        el('a', { class: 'pille hoch', href: `#/projekte/${p.id}/bearbeiten` }, 'Bearbeiten'),
      ]),
    ]),
    kennzahlen(d, p, plan, info, spaet),
    hinweise(p, info, spaet, optionen.heute),
    el('div', { class: 'zweispaltig' }, [
      el('div', { class: 'spalte-haupt' }, [timerKarte(d, p, s), positionsRaster(p), meilensteine(d, p, s), sollIst(d, p)]),
      el('aside', { class: 'spalte-seite' }, [zeitBuchen(d, p, s), abrechnungKarte(d, p), pauschalKarte(d, p), lernwertKarte(d, p)]),
    ]),
  ]);
}

/** Angebot zum Projekt: erstellen (Positionen aus dem Projekt) oder das offene öffnen */
function angebotKnopf(d, p) {
  if (!['anfrage', 'angebot'].includes(p.status) || p.angebotId) return null;
  const a = angebotFuerProjekt(d, p.id);
  if (a) return el('a', { class: 'pille hoch', href: `#/angebote/${a.id}` }, `Angebot ${a.nummer}`);
  return el('button', {
    type: 'button', class: 'pille hoch', 'data-fokus': 'p-angebot',
    onclick: async () => {
      let id = null;
      await zustand.aendern((x) => { id = angebotAusProjekt(x, p.id, zustand.heute()); });
      location.hash = `#/angebote/${id}`;
    },
  }, 'Angebot erstellen');
}

// ---------- Kennzahlen ----------

function kachel(label, wert, unter) {
  return el('div', { class: 'kachel' }, [
    el('div', { class: 'label' }, label),
    el('div', { class: 'kennzahl zahl' }, wert),
    el('div', { class: 'kachel-unter' }, unter),
  ]);
}

function kennzahlen(d, p, plan, info, spaet) {
  const sollH = soll(p);
  const istH = ist(d, p.id);
  const restH = Math.max(0, sollH - istH);
  const pct = sollH > 0 ? Math.round((istH / sollH) * 100) : 0;

  let restText;
  if (restH <= 0.05) restText = 'alles gebucht';
  else if (info?.fertig) restText = `eingeplant bis KW ${isoWoche(ausText(info.fertig)).woche}`;
  else restText = 'zählt erst ab Auftrag';

  let prognose;
  if (!info && p.status === 'pausiert' && spaet) {
    // Pausiert: keine Prognose, aber der späteste Start hält die Deadline im Blick (Leitstand t125)
    if (spaet.art === 'reicht') prognose = kachel('Spätester Start', tagKurz(ausText(spaet.spaetestens)), `sonst hält die Deadline ${tagKurz(ausText(p.deadline))} nicht`);
    else if (spaet.art === 'reichtNicht') prognose = kachel('Spätester Start', 'zu spät', [planChip('zuSpaet'), el('span', {}, `ab heute fehlen ${zahlText(spaet.fehlenH)} h`)]);
    else if (spaet.art === 'vorbei') prognose = kachel('Spätester Start', '–', [planChip('zuSpaet'), el('span', {}, 'Deadline vorbei')]);
    else prognose = kachel('Spätester Start', '–', 'alles gebucht');
  } else if (!info) {
    prognose = kachel('Prognose', '–', p.status === 'abgeschlossen' ? 'abgeschlossen' : 'zählt erst ab Auftrag zur Planung');
  } else {
    let text;
    if (info.status === 'imPlan') text = p.deadline ? `hält die Deadline ${tagKurz(ausText(p.deadline))}` : 'ohne Deadline';
    else if (info.status === 'knapp') text = `nur mit Mehrarbeit ${kwSpanne(ueberlastWochen(plan, p.id, info))}`;
    else if (info.offenH) text = `${zahlText(info.offenH)} h passen gar nicht mehr`;
    else text = `${info.tageZuSpaet} ${info.tageZuSpaet === 1 ? 'Tag' : 'Tage'} nach der Deadline`;
    prognose = kachel('Prognose', restH <= 0.05 ? 'fertig' : tagKurz(ausText(info.fertig)), [planChip(info.status), el('span', {}, text)]);
  }

  return el('div', { class: 'raster-kacheln' }, [
    kachel('Soll', `${zahlText(sollH)} h`, `Schätzung ${zahlText(p.schaetzungH)} h + ${zahlText(p.puffer)} % Puffer`),
    kachel('Ist', `${zahlText(istH)} h`, `${pct} % vom Soll`),
    kachel('Rest', `${zahlText(restH)} h`, restText),
    prognose,
    offenKachel(d, p),
  ]);
}

/** Fünfte Kachel „Offen“ (Projektseite.dc.html): was noch nicht abgerechnet ist, in Euro */
function offenKachel(d, p) {
  if (['anfrage', 'angebot', 'abgesagt'].includes(p.status)) return null;
  const o = offenUebersicht(d, zustand.heute()).find((x) => x.projekt.id === p.id);
  if (!o) return kachel('Offen', euro(0), ist(d, p.id) > 0 ? 'alles abgerechnet' : 'noch nichts gebucht');
  if (o.offenBetrag == null) return kachel('Offen', `${zahlText(o.offenH, 2)} h`, 'noch nicht abgerechnet · Satz fehlt');
  return kachel('Offen', euro(o.offenBetrag), o.art === 'pauschal' ? 'pauschal, noch nicht abgerechnet' : 'noch nicht abgerechnet');
}

/** Hinweisband unter den Kennzahlen: spätester Start und offene Punkte (Terminrisiko), je eine Zeile */
function hinweise(p, info, spaet, heute) {
  const zeilen = [spaetZeile(p, info, spaet, heute), offeneZeile(p, heute)].filter(Boolean);
  if (!zeilen.length) return null;
  return el('div', { class: `hinweisband${zeilen.length > 1 ? ' gestapelt' : ''}`, role: 'status' }, zeilen);
}

/**
 * Spätester Start: immer bei pausierten Projekten, bei laufenden nur, wenn es eng ist (knapp, zu spät).
 * Rot = reicht nicht, gelb = in den nächsten 14 Tagen.
 */
function spaetZeile(p, info, spaet, heute) {
  if (!spaet || !['reicht', 'reichtNicht', 'vorbei'].includes(spaet.art)) return null;
  if (p.status !== 'pausiert' && (!info || info.status === 'imPlan')) return null;
  const tage = spaet.spaetestens ? Math.round((ausText(spaet.spaetestens) - ausText(heute)) / 86400000) : -1;
  const farbe = spaet.art !== 'reicht' ? 'rot' : tage <= 14 ? 'gelb' : '';
  const chipText = spaet.art !== 'reicht' ? 'reicht nicht' : tage <= 0 ? 'heute' : tage === 1 ? 'morgen' : `in ${tage} Tagen`;
  return el('div', { class: 'hinweis-zeile' }, [
    el('span', { class: `chip ${farbe}`.trim() }, chipText),
    el('div', { class: 'hinweisband-text' }, [
      `${spaet.satz} `,
      el('span', { class: 'sekundaer zahl' }, spaet.art === 'vorbei'
        ? `Rest ${zahlText(spaet.restH)} h.`
        : `Gerechnet mit ${zahlText(spaet.restH)} h Rest und deinen freien Stunden bis zur Deadline ${tagKurz(ausText(p.deadline))}`),
    ]),
  ]);
}

/**
 * Offene Punkte aus dem Infobuch (Leitstand t34), nur bei Auftrag, läuft, pausiert.
 * „Nicht erfasst“ wird ausdrücklich gezeigt: unbekannt darf nicht wie „nichts offen“ aussehen.
 */
function offeneZeile(p, heute) {
  if (!STATUS_SPAETEST.includes(p.status)) return null;
  const l = offenePunkteLage(zustand.offenePunkte(), p, heute);
  const satz = offenePunkteSatz(l);
  if (!satz) return null;
  const chip = l.lage === 'blockiert'
    ? el('span', { class: `chip${l.seitTagen > BLOCKADE_WARNEN_AB_TAGE ? ' gelb' : ''}` }, 'wartet')
    : el('span', { class: 'chip' }, 'keine Daten');
  return el('div', { class: 'hinweis-zeile' }, [
    chip,
    el('div', { class: `hinweisband-text${l.lage === 'blockiert' ? '' : ' sekundaer'}` }, satz),
  ]);
}

function ueberlastWochen(plan, id, info) {
  const kw = [];
  for (let t = ausText(plan.heute); alsText(t) <= info.fertig; t = plusTage(t, 1)) {
    if ((plan.tag(alsText(t)).ueberlast[id] || 0) > 0.05) kw.push(isoWoche(t).woche);
  }
  return [...new Set(kw)];
}

function kwSpanne(kw) {
  if (!kw.length) return '';
  return kw.length === 1 ? `KW ${kw[0]}` : `KW ${kw[0]}–${kw[kw.length - 1]}`;
}

// ---------- Meilensteine ----------

function meilensteine(d, p, s) {
  const liste = d.meilensteine.filter((m) => m.projektId === p.id).sort((a, b) => a.datum.localeCompare(b.datum));
  const zeilen = liste.map((m) => (s.meilensteinOffen === m.id ? meilensteinFormular(p, s, m) : meilensteinZeile(m, s)));
  if (s.meilensteinOffen === 'neu') zeilen.push(meilensteinFormular(p, s, null));
  if (!liste.length && s.meilensteinOffen !== 'neu') zeilen.push(el('p', { class: 'zeile-hinweis' }, 'Noch keine Meilensteine.'));

  return el('section', { class: 'karte', 'aria-labelledby': 'h-ms' }, [
    el('div', { class: 'kartenkopf' }, [
      el('h2', { id: 'h-ms', class: 'fuellung' }, 'Meilensteine und Deadlines'),
      el('button', {
        type: 'button', class: 'pille', 'data-fokus': 'ms-neu',
        onclick: () => { s.meilensteinOffen = 'neu'; zustand.neuZeichnen(); },
      }, [plusIcon(), 'Meilenstein']),
    ]),
    el('div', { class: 'mit-abstand' }, zeilen),
  ]);
}

function meilensteinZeile(m, s) {
  const erledigt = !!m.erledigt;
  return el('div', { class: 'zeile meilenstein' }, [
    el('button', {
      type: 'button', role: 'checkbox', class: 'haken', 'aria-checked': String(erledigt), 'aria-label': `${m.titel} erledigt`,
      'data-fokus': `ms-${m.id}`,
      onclick: () => zustand.aendern((x) => { const y = x.meilensteine.find((z) => z.id === m.id); y.erledigt = !y.erledigt; }),
    }, [el('span', { class: 'haken-kreis' }, erledigt ? hakenIcon() : null)]),
    el('div', { class: 'spalte-datum fett zahl' }, tagKurz(ausText(m.datum))),
    el('button', {
      type: 'button', class: 'meilenstein-text', 'aria-label': `${m.titel} bearbeiten`, 'data-fokus': `ms-text-${m.id}`,
      onclick: () => { s.meilensteinOffen = m.id; zustand.neuZeichnen(); },
    }, [
      el('span', { class: 'knopfreihe eng' }, [
        el('span', { class: `meilenstein-titel${erledigt ? ' erledigt' : ''}` }, m.titel),
        m.typ === 'deadline' ? el('span', { class: 'abzeichen' }, 'Deadline') : null,
      ]),
      m.notiz ? el('span', { class: 'zeile-hinweis block' }, m.notiz) : null,
    ]),
    el('span', { class: 'erinnerung' }, [glockeIcon(), erledigt ? 'erledigt' : `${erinnerungText(m.erinnerungTage)}${m.kalenderId ? ' · Kalender' : ''}`]),
  ]);
}

const ERINNERUNGEN = [[7, '1 Woche vorher'], [2, '2 Tage vorher'], [0, 'am Tag']];

function meilensteinFormular(p, s, m) {
  const f = {
    datum: m?.datum ?? p.deadline ?? zustand.heute(), titel: m?.titel ?? '', typ: m?.typ ?? 'meilenstein',
    notiz: m?.notiz ?? '', erinnerungTage: [...(m?.erinnerungTage ?? [2])],
  };
  const fehler = el('div', { class: 'meldung rot', role: 'alert' });
  const datum = el('input', { class: 'feld', type: 'date', value: f.datum, oninput: () => { f.datum = datum.value; } });
  const titel = el('input', { class: 'feld', type: 'text', value: f.titel, placeholder: 'z. B. Pos. 1–3 an Kunde', oninput: () => { f.titel = titel.value; } });
  const notiz = el('input', { class: 'feld', type: 'text', value: f.notiz, placeholder: 'optional, z. B. Werkplanung als PDF', oninput: () => { f.notiz = notiz.value; } });

  const typWahl = el('div', { class: 'umschalter', role: 'group', 'aria-label': 'Typ' });
  const zeigeTyp = () => typWahl.replaceChildren(...[['meilenstein', 'Meilenstein'], ['deadline', 'Deadline']].map(([k, n]) =>
    el('button', { type: 'button', 'aria-pressed': String(f.typ === k), onclick: () => { f.typ = k; zeigeTyp(); } }, n)));
  zeigeTyp();

  const erinnerung = el('div', { class: 'wahlreihe', role: 'group', 'aria-label': 'Erinnerung' });
  const zeigeErinnerung = () => erinnerung.replaceChildren(...ERINNERUNGEN.map(([t, n]) => wahlPille(n, f.erinnerungTage.includes(t), () => {
    f.erinnerungTage = f.erinnerungTage.includes(t) ? f.erinnerungTage.filter((x) => x !== t) : [...f.erinnerungTage, t];
    zeigeErinnerung();
  })));
  zeigeErinnerung();

  const schliessen = () => { s.meilensteinOffen = null; zustand.neuZeichnen(); };
  const speichern = () => {
    if (!f.titel.trim()) { fehler.textContent = 'Gib dem Meilenstein einen Titel.'; return; }
    if (!f.datum) { fehler.textContent = 'Wähle ein Datum.'; return; }
    s.meilensteinOffen = null;
    const neu = { datum: f.datum, titel: f.titel.trim(), typ: f.typ, notiz: f.notiz.trim(), erinnerungTage: f.erinnerungTage.sort((a, b) => b - a) };
    zustand.aendern((x) => {
      if (m) Object.assign(x.meilensteine.find((y) => y.id === m.id), neu);
      else x.meilensteine.push({ id: neueId(), projektId: p.id, erledigt: false, ...neu });
    });
  };

  return el('div', { class: 'kachel klein formular mit-abstand' }, [
    el('div', { class: 'zeile-titel' }, m ? 'Meilenstein bearbeiten' : 'Neuer Meilenstein'),
    el('div', { class: 'feldpaar' }, [feldGruppe('Datum', datum), el('div', { class: 'feldgruppe' }, [el('span', { class: 'feld-label' }, 'Typ'), typWahl])]),
    feldGruppe('Titel', titel),
    feldGruppe('Notiz', notiz),
    el('div', { class: 'feldgruppe' }, [el('span', { class: 'feld-label' }, 'Erinnerung'), erinnerung]),
    f.typ === 'deadline' && p.deadline && f.datum !== p.deadline
      ? el('div', { class: 'zeile-hinweis' }, `Geplant wird mit der Projekt-Deadline ${tagKurz(ausText(p.deadline))}. Die änderst du unter „Projekt bearbeiten“.`)
      : null,
    fehler,
    el('div', { class: 'knopfreihe' }, [
      el('button', { type: 'button', class: 'pille haupt', onclick: speichern }, 'Speichern'),
      el('button', { type: 'button', class: 'pille', onclick: schliessen }, 'Abbrechen'),
      el('div', { class: 'fuellung' }),
      m ? el('button', {
        type: 'button', class: 'pille', title: 'Als .ics herunterladen und in den Kalender „Kapazität · Gerster CAD“ importieren',
        onclick: async () => { s.meilensteinOffen = null; await meilensteineExportieren([m], `meilenstein-${m.datum}.ics`); },
      }, m.kalenderId ? 'Im Kalender aktualisieren (.ics)' : 'In den Kalender (.ics)') : null,
      m ? loeschKnopf('Löschen', () => { s.meilensteinOffen = null; zustand.aendern((x) => { x.meilensteine = x.meilensteine.filter((y) => y.id !== m.id); }); }) : null,
    ]),
  ]);
}

// ---------- Soll-Ist je Position ----------

function sollIst(d, p) {
  const zeilen = p.positionen.map((pos) => ({
    nr: pos.nr, name: pos.bezeichnung,
    soll: soll({ schaetzungH: pos.sollH || 0, puffer: p.puffer }),
    ist: ist(d, p.id, pos.nr),
  }));
  // Gebuchte Zeit ohne (oder mit gelöschter) Position
  const bekannt = new Set(p.positionen.map((x) => x.nr));
  const ohne = d.zeiteintraege.filter((z) => z.projektId === p.id && !bekannt.has(z.positionNr)).reduce((a, z) => a + z.stunden, 0);
  if (ohne > 0) zeilen.push({ nr: null, name: p.positionen.length ? 'ohne Position' : 'Projekt gesamt', soll: p.positionen.length ? 0 : soll(p), ist: ohne });

  const skala = Math.max(1, ...zeilen.map((z) => Math.max(z.soll, z.ist))) * 1.15;

  return el('section', { class: 'karte', 'aria-labelledby': 'h-pos' }, [
    el('div', { class: 'knopfreihe grundlinie' }, [
      el('h2', { id: 'h-pos' }, 'Soll-Ist je Position'),
      el('span', { class: 'zeile-text sekundaer' }, 'Balken = Ist, Strich = Soll'),
    ]),
    angebotsStundenZeile(d, p),
    zeilen.length
      ? el('div', { class: 'mit-abstand-mittel' }, zeilen.map((z) => el('div', { class: 'positionszeile' }, [
          el('div', { class: 'positionsname' }, [
            z.nr != null ? el('span', { class: 'fett zahl' }, `Pos. ${z.nr} `) : null,
            el('span', { class: 'sekundaer' }, z.name),
          ]),
          el('div', { class: 'balken', role: 'img', 'aria-label': `Ist ${zahlText(z.ist)} von ${zahlText(z.soll)} Stunden` }, [
            el('div', { class: `balken-ist${z.soll > 0 && z.ist > z.soll + 0.05 ? ' ueber' : ''}`, style: `width:${Math.min(100, (z.ist / skala) * 100).toFixed(1)}%` }),
            z.soll > 0 ? el('div', { class: 'balken-soll', style: `left:${((z.soll / skala) * 100).toFixed(1)}%` }) : null,
          ]),
          el('div', { class: 'positionswert zahl' }, `${zahlText(z.ist)} / ${zahlText(z.soll)} h`),
        ])))
      : el('p', { class: 'zeile-hinweis' }, 'Noch keine Positionen. Du legst sie unter „Projekt bearbeiten“ an.'),
  ]);
}

/** „Angebotsstunden übernehmen“, wenn das Soll einer Position von den geplanten Stunden im Angebot abweicht */
function angebotsStundenZeile(d, p) {
  const abw = angebotsStundenAbweichung(d, p);
  if (!abw.length) return null;
  const a = d.angebote.find((x) => x.id === p.angebotId);
  const text = abw.length === 1
    ? `Pos. ${abw[0].nr}: geschätzt ${zahlText(abw[0].jetzt)} h, im Angebot ${a.nummer} ${zahlText(abw[0].angebot)} h.`
    : `${abw.length} Positionen weichen vom Angebot ${a.nummer} ab.`;
  return el('div', { class: 'knopfreihe mit-abstand-mittel' }, [
    el('span', { class: 'zeile-text sekundaer fuellung' }, text),
    el('button', {
      type: 'button', class: 'pille', 'data-fokus': 'p-angebotsstunden', title: 'Soll je Position = geplante Stunden im Angebot',
      onclick: () => zustand.aendern((x) => { angebotsStundenUebernehmen(x, p.id); }),
    }, 'Angebotsstunden übernehmen'),
  ]);
}

// ---------- Zeit buchen ----------

function zeitBuchen(d, p, s) {
  const heute = zustand.heute();
  const datum = s.datum ?? heute;
  if (p.positionen.length && !p.positionen.some((x) => x.nr === s.pos)) s.pos = p.positionen[0].nr;
  if (!p.positionen.length) s.pos = null;

  const meldung = el('div', { class: 'meldung', role: 'status', 'aria-live': 'polite' });
  if (s.letzteBuchung) {
    const b = s.letzteBuchung; // { ids, stunden, positionNr, fahrt }
    meldung.append(`Gebucht: ${zahlText(b.stunden)} h${b.besprechung ? ' Besprechung' : ''}${b.positionNr ? ` auf Pos. ${b.positionNr}` : ''}${b.fahrt ? ` + ${b.fahrt}` : ''}. `,
      el('button', {
        type: 'button', class: 'textknopf',
        onclick: () => { s.letzteBuchung = null; zustand.aendern((x) => { x.zeiteintraege = x.zeiteintraege.filter((z) => !b.ids.includes(z.id)); }); },
      }, 'Rückgängig'));
  }

  const kmZahl = () => Math.round(Number(String(s.km).replace(',', '.')) || 0);
  // von–bis: Stunden mit der Timer-Rundung (Einstellungen), wie beim Ändern einer Buchung
  const stufe = d.einstellungen.timerRundung ?? STANDARD_RUNDUNG;
  const spanne = () => {
    const a = minutenAus(s.von), b = minutenAus(s.bis);
    return a != null && b != null && b > a ? { minuten: b - a, stunden: runden(b - a, stufe) } : null;
  };
  const buchen = () => {
    const fahrt = { art: s.fahrtArt, stunden: s.fahrtH, km: kmZahl() };
    let stunden = s.stunden, von = null, bis = null;
    if (s.vonBis) {
      const sp = spanne();
      if (!sp) {
        s.letzteBuchung = null;
        meldung.className = 'meldung rot';
        meldung.textContent = 'Trag von und bis ein. Bis muss nach von liegen.';
        return;
      }
      ({ stunden } = sp); von = s.von; bis = s.bis;
    }
    const neu = buchungEintraege({ datum, projektId: p.id, positionNr: s.pos, stunden, von, bis, notiz: s.notiz, art: s.art, fahrt });
    const zusammen = neu.reduce((a, z) => a + z.stunden, 0);
    const schonHeute = d.zeiteintraege.filter((z) => z.datum === datum).reduce((a, z) => a + z.stunden, 0);
    if (schonHeute + zusammen > 24) {
      s.letzteBuchung = null;
      meldung.className = 'meldung rot';
      meldung.textContent = `An diesem Tag sind schon ${zahlText(schonHeute)} h gebucht. Mehr als 24 h geht nicht.`;
      return;
    }
    const f = neu.find((z) => z.fahrt);
    s.letzteBuchung = { ids: neu.map((z) => z.id), stunden, positionNr: s.pos, besprechung: s.art === 'besprechung', fahrt: f ? (f.fahrt === 'km' ? `${f.km} km` : `${zahlText(f.stunden)} h Fahrzeit`) : '' };
    s.notiz = ''; s.km = ''; s.fahrtArt = 'keine'; s.von = ''; s.bis = ''; s.art = 'planung';
    zustand.aendern((x) => { x.zeiteintraege.push(...neu); });
  };

  const dauerText = (min) => `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`;
  const spanneHinweis = el('div', { class: 'zeile-hinweis ohne-abstand zahl' });
  const spanneText = () => {
    const sp = spanne();
    spanneHinweis.textContent = sp
      ? `${dauerText(sp.minuten)} · gebucht ${zahlText(sp.stunden, 2)} h${Math.abs(sp.stunden * 60 - sp.minuten) > 0.5 ? ` (gerundet auf ${stufe} Min.)` : ''}`
      : `Gebucht wird auf ${stufe} Minuten gerundet, wie beim Zeitstopper.`;
  };
  spanneText();
  const zeitFeld = (key, label) => el('label', { class: 'feldgruppe' }, [
    el('span', { class: 'feld-label' }, label),
    el('input', { class: 'feld zahl', type: 'time', value: s[key], 'aria-label': label, 'data-fokus': `buchung-${key}`, oninput: (e) => { s[key] = e.target.value; spanneText(); } }),
  ]);
  const stundenTeil = s.vonBis
    ? el('div', { class: 'stapel' }, [el('div', { class: 'feldpaar' }, [zeitFeld('von', 'von'), zeitFeld('bis', 'bis')]), spanneHinweis])
    : el('div', { role: 'group', 'aria-labelledby': 'l-std' }, [stepper({
        wert: [zahlText(s.stunden), el('span', { class: 'einheit' }, 'h')], breit: true, fokus: 'buchung',
        minus: () => { s.stunden = Math.max(0.5, s.stunden - 0.5); zustand.neuZeichnen(); },
        plus: () => { s.stunden = Math.min(12, s.stunden + 0.5); zustand.neuZeichnen(); },
        minusLabel: 'Eine halbe Stunde weniger', plusLabel: 'Eine halbe Stunde mehr',
      })]);

  // Fahrt: keine · Fahrzeit (Stunden zum Stundensatz) · Kilometer (km × km-Preis)
  const satz = p.abrechnungsart === 'pauschal' ? null : stundensatz(d, p).satz;
  const { preis: preisKm, quelle: kmQuelle } = kmPreisVon(d, p);
  const kmVon = kmQuelle === 'kunde' ? ` (Preis für ${p.kunde.trim()})` : '';
  const kmHinweis = el('div', { class: 'zeile-hinweis ohne-abstand zahl' });
  const kmHinweisText = () => {
    const km = kmZahl();
    kmHinweis.textContent = km > 0 ? `${km} km × ${euro(preisKm)}${kmVon} = ${euro(km * preisKm)} · eigene Zeile auf der Rechnung` : `${euro(preisKm)} je km${kmVon} · eigene Zeile auf der Rechnung`;
  };
  kmHinweisText();
  const kmFeld = el('input', {
    class: 'feld zahl', type: 'text', inputmode: 'numeric', value: s.km, placeholder: '0', 'aria-label': 'Kilometer', 'data-fokus': 'buchung-km',
    oninput: () => { s.km = kmFeld.value; kmHinweisText(); },
  });
  const fahrtTeil = el('div', { class: 'feldgruppe trenner-oben' }, [
    el('span', { id: 'l-fahrt', class: 'feld-label' }, 'Fahrt'),
    el('div', { class: 'wahlreihe', role: 'group', 'aria-labelledby': 'l-fahrt' }, FAHRT_ART.map((a) =>
      wahlPille(a.name, s.fahrtArt === a.id, () => { s.fahrtArt = a.id; zustand.neuZeichnen(); }, { label: `Fahrt: ${a.name}`, fokus: `fahrt-${a.id}` }))),
    s.fahrtArt === 'zeit' ? el('div', { class: 'stapel' }, [
      stepper({
        wert: [zahlText(s.fahrtH), el('span', { class: 'einheit' }, 'h')], breit: true, fokus: 'fahrt-h',
        minus: () => { s.fahrtH = Math.max(0.25, s.fahrtH - 0.25); zustand.neuZeichnen(); },
        plus: () => { s.fahrtH = Math.min(12, s.fahrtH + 0.25); zustand.neuZeichnen(); },
        minusLabel: 'Eine Viertelstunde weniger Fahrzeit', plusLabel: 'Eine Viertelstunde mehr Fahrzeit',
      }),
      el('div', { class: 'zeile-hinweis ohne-abstand zahl' }, satz
        ? `${zahlText(s.fahrtH, 2)} h × ${euro(satz)} = ${euro(s.fahrtH * satz)} · eigene Zeile „Fahrzeit“`
        : p.abrechnungsart === 'pauschal' ? 'Zählt als Arbeitszeit, steckt im Pauschalpreis' : 'Eigene Zeile „Fahrzeit“ · Stundensatz fehlt noch'),
    ]) : null,
    s.fahrtArt === 'km' ? el('div', { class: 'stapel' }, [
      el('div', { class: 'feld-mit-einheit' }, [kmFeld, el('span', { class: 'einheit' }, 'km')]),
      kmHinweis,
    ]) : null,
  ]);

  const tagText = datum === heute ? `heute, ${tagKurz(ausText(datum))}` : tagKurz(ausText(datum));
  const datumFeld = el('input', {
    class: 'feld', type: 'date', value: datum, max: heute, 'aria-label': 'Tag der Buchung', 'data-fokus': 'buchung-datum',
    onchange: () => { s.datum = datumFeld.value || null; zustand.neuZeichnen(); },
  });

  const alle = d.zeiteintraege.filter((z) => z.projektId === p.id)
    .sort((a, b) => b.datum.localeCompare(a.datum) || (b.von ?? '').localeCompare(a.von ?? ''));
  const log = s.alleBuchungen ? alle : alle.slice(0, 4);
  if (s.eintragOffen && !log.some((z) => z.id === s.eintragOffen)) s.eintragOffen = null;

  return el('section', { class: 'kachel', 'aria-labelledby': 'h-zeit' }, [
    el('h2', { id: 'h-zeit', class: 'label' }, 'Von Hand buchen'),
    el('div', { class: 'stapel gross' }, [
      p.positionen.length ? el('div', { class: 'feldgruppe' }, [
        el('span', { id: 'l-pos', class: 'feld-label' }, 'Position'),
        el('div', { class: 'wahlreihe', role: 'group', 'aria-labelledby': 'l-pos' }, p.positionen.map((x) =>
          wahlPille(x.nr, s.pos === x.nr, () => { s.pos = x.nr; zustand.neuZeichnen(); }, { label: `Pos. ${x.nr} ${x.bezeichnung}`, fokus: `pos-${x.nr}`, art: 'zahl' }))),
      ]) : null,
      // Planung oder Besprechung: Besprechungen stehen auf der Rechnung in eigener Zeile
      el('div', { class: 'feldgruppe trenner-oben' }, [
        el('span', { id: 'l-art', class: 'feld-label' }, 'Leistung'),
        el('div', { class: 'wahlreihe', role: 'group', 'aria-labelledby': 'l-art' }, LEISTUNG_ART.map((a) =>
          wahlPille(a.name, s.art === a.id, () => { s.art = a.id; zustand.neuZeichnen(); }, { label: `Leistung: ${a.name}`, fokus: `art-${a.id}` }))),
        s.art === 'besprechung' ? el('div', { class: 'zeile-hinweis ohne-abstand' }, 'Steht auf der Rechnung als eigene Zeile „Besprechung“.') : null,
      ]),
      el('div', { class: 'feldgruppe trenner-oben' }, [
        el('div', { class: 'knopfreihe eng zwischen' }, [
          el('span', { id: 'l-std', class: 'feld-label' }, `Zeit · ${tagText}`),
          el('button', {
            type: 'button', class: 'textknopf', 'aria-expanded': String(s.datumOffen), 'data-fokus': 'buchung-tag',
            onclick: () => { s.datumOffen = !s.datumOffen; zustand.neuZeichnen(); },
          }, s.datumOffen ? 'fertig' : 'anderer Tag'),
        ]),
        s.datumOffen ? datumFeld : null,
        // Stunden oder von–bis (Joachims Wunsch 09.12.2026)
        el('div', { class: 'wahlreihe', role: 'group', 'aria-label': 'Zeit eingeben als' }, [
          wahlPille('Stunden', !s.vonBis, () => { s.vonBis = false; zustand.neuZeichnen(); }, { fokus: 'eingabe-stunden' }),
          wahlPille('von–bis', s.vonBis, () => { s.vonBis = true; zustand.neuZeichnen(); }, { fokus: 'eingabe-vonbis' }),
        ]),
        stundenTeil,
        el('label', { class: 'feldgruppe' }, [
          el('span', { class: 'feld-label' }, 'Notiz'),
          el('input', {
            class: 'feld', type: 'text', value: s.notiz, placeholder: 'Was hast du gemacht? Steht später auf der Rechnung', 'data-fokus': 'buchung-notiz',
            oninput: (e) => { s.notiz = e.target.value; },
          }),
        ]),
      ]),
      fahrtTeil,
      el('button', { type: 'button', class: 'knopf-gross', onclick: buchen, 'data-fokus': 'buchen' }, 'Buchen'),
    ]),
    meldung,
    el('div', { class: 'mit-abstand-mittel' }, log.map((z) => (s.eintragOffen === z.id ? eintragFormular(p, z, s, heute) : el('div', { class: 'buchungszeile' }, [
      // Zeile antippen = bearbeiten (wie die Kacheln in den Einstellungen); abgerechnete bleiben gesperrt
      el('button', {
        type: 'button', class: 'buchung-knopf', disabled: !!(z.rechnungId || z.abgerechnet), 'data-fokus': `eintrag-${z.id}`,
        'aria-label': `Buchung ${tagKurz(ausText(z.datum))} ${zahlText(z.stunden)} h ${z.rechnungId || z.abgerechnet ? 'ist abgerechnet' : 'bearbeiten'}`,
        onclick: () => { s.eintragOffen = z.id; s.eintragFehler = ''; s.eintragWerte = null; zustand.neuZeichnen(); },
      }, [
        el('span', { class: 'spalte-kurz sekundaer zahl' }, tagKurz(ausText(z.datum))),
        el('span', { class: 'fuellung' }, [
          z.fahrt ? fahrtText(z) : leistungArt(z) === 'besprechung' ? `Besprechung${z.positionNr ? ` · Pos. ${z.positionNr}` : ''}` : z.positionNr ? `Pos. ${z.positionNr}` : 'Projekt',
          z.von && z.bis ? el('span', { class: 'sekundaer zahl' }, ` · ${z.von}–${z.bis}`) : null,
          z.notiz && !z.fahrt ? el('span', { class: 'sekundaer' }, ` · ${z.notiz}`) : null,
          z.rechnungId || z.abgerechnet ? el('span', { class: 'sekundaer' }, ' · abgerechnet') : null,
        ]),
        el('span', { class: 'fett-mittel zahl' }, z.fahrt === 'km' ? euro(z.km * preisKm) : `${zahlText(z.stunden)} h`),
      ]),
      el('button', {
        type: 'button', class: 'kreuz', 'aria-label': `Buchung ${tagKurz(ausText(z.datum))} ${zahlText(z.stunden)} h löschen`,
        onclick: () => { if (s.letzteBuchung?.id === z.id) s.letzteBuchung = null; zustand.aendern((x) => { x.zeiteintraege = x.zeiteintraege.filter((y) => y.id !== z.id); }); },
      }, [kreuzIcon()]),
    ])))),
    alle.length > 4 ? el('button', {
      type: 'button', class: 'textknopf mit-abstand', 'aria-expanded': String(s.alleBuchungen), 'data-fokus': 'alle-buchungen',
      onclick: () => { s.alleBuchungen = !s.alleBuchungen; zustand.neuZeichnen(); },
    }, s.alleBuchungen ? 'Nur die letzten 4 zeigen' : `Alle ${alle.length} Buchungen zeigen`) : null,
  ]);
}

// Gebuchten Eintrag ändern: Tag, von–bis, Stunden, Position, Notiz. Ändert man von oder bis, rechnet das Feld
// Stunden mit der Timer-Rundung neu vor; die Stunden lassen sich danach noch anpassen (z. B. Pause abziehen).
function eintragFormular(p, z0, s, heute) {
  // nach einem Fehler bleiben die eingetippten Werte stehen
  const z = s.eintragWerte?.id === z0.id ? { ...z0, ...s.eintragWerte } : z0;
  const datum = el('input', { class: 'feld', type: 'date', value: z.datum, max: heute, 'aria-label': 'Tag', 'data-fokus': 'eb-datum' });
  const kmEintrag = z0.fahrt === 'km'; // Kilometer: das Zahlenfeld nimmt die km, ohne von–bis
  const stundenWert = kmEintrag ? (typeof z.km === 'string' ? z.km : String(z.km ?? '')) : typeof z.stunden === 'string' ? z.stunden : zahlText(z.stunden, 2);
  const stunden = el('input', { class: 'feld zahl', type: 'text', inputmode: 'decimal', value: stundenWert, 'aria-label': kmEintrag ? 'Kilometer' : 'Stunden', 'data-fokus': 'eb-stunden' });
  const vorrechnen = () => {
    const a = minutenAus(von.value), b = minutenAus(bis.value === '23:59' && z0.bis === '24:00' ? '24:00' : bis.value);
    if (a != null && b != null && b > a) stunden.value = zahlText(runden(b - a, zustand.aktuell().einstellungen.timerRundung ?? STANDARD_RUNDUNG), 2);
  };
  const von = el('input', { class: 'feld zahl', type: 'time', value: z.von ?? '', 'aria-label': 'von', 'data-fokus': 'eb-von', oninput: vorrechnen });
  const bis = el('input', { class: 'feld zahl', type: 'time', value: z.bis === '24:00' ? '23:59' : (z.bis ?? ''), 'aria-label': 'bis', 'data-fokus': 'eb-bis', oninput: vorrechnen });
  const pos = p.positionen.length ? el('select', { class: 'feld', 'aria-label': 'Position', 'data-fokus': 'eb-pos' }, [
    el('option', { value: '', selected: !z.positionNr }, 'ohne Position'),
    ...p.positionen.map((x) => el('option', { value: x.nr, selected: x.nr === z.positionNr }, `Pos. ${x.nr} · ${x.bezeichnung}`)),
  ]) : null;
  const notiz = el('input', { class: 'feld', type: 'text', value: z.notiz ?? '', placeholder: 'Notiz (optional)', 'aria-label': 'Notiz', 'data-fokus': 'eb-notiz' });
  const art = z0.fahrt ? null : el('select', { class: 'feld', 'aria-label': 'Leistung', 'data-fokus': 'eb-art' },
    LEISTUNG_ART.map((a) => el('option', { value: a.id, selected: leistungArt(z) === a.id }, a.name)));
  const feld = (label, eingabe) => el('label', { class: 'feldgruppe' }, [el('span', { class: 'feld-label' }, label), eingabe]);
  const zu = () => { s.eintragOffen = null; s.eintragFehler = ''; s.eintragWerte = null; zustand.neuZeichnen(); };
  const speichern = async () => {
    let fehler = null;
    const werte = {
      datum: datum.value, von: von.value, bis: bis.value === '23:59' && z0.bis === '24:00' ? '24:00' : bis.value,
      stunden: Number(stunden.value.replace(',', '.')), positionNr: pos ? pos.value : z.positionNr, notiz: notiz.value,
      ...(art ? { art: art.value } : {}), ...(kmEintrag ? { km: Number(stunden.value.replace(',', '.')) } : {}),
    };
    await zustand.aendern((x) => { fehler = eintragBearbeiten(x, z0.id, werte); });
    if (fehler) { s.eintragFehler = fehler; s.eintragWerte = { id: z0.id, ...werte, stunden: stunden.value, ...(kmEintrag ? { km: stunden.value } : {}) }; zustand.neuZeichnen(); } else zu();
  };
  return el('div', { class: 'kachel klein formular buchung-formular' }, [
    el('div', { class: 'zeile-titel' }, z0.fahrt ? 'Fahrt ändern' : 'Buchung ändern'),
    el('div', { class: 'feldpaar' }, [feld('Tag', datum), feld(kmEintrag ? 'Kilometer' : 'Stunden', stunden)]),
    kmEintrag ? null : el('div', { class: 'feldpaar' }, [feld('von', von), feld('bis', bis)]),
    kmEintrag ? null : el('div', { class: 'zeile-hinweis ohne-abstand' }, 'Von und bis sind freiwillig. Änderst du sie, rechnet die App die Stunden neu vor.'),
    pos || art ? el('div', { class: 'feldpaar' }, [pos ? feld('Position', pos) : null, art ? feld('Leistung', art) : null]) : null,
    z0.fahrt ? null : feld('Notiz', notiz),
    s.eintragFehler ? el('div', { class: 'meldung rot', role: 'alert' }, s.eintragFehler) : null,
    el('div', { class: 'knopfreihe' }, [
      el('button', { type: 'button', class: 'pille haupt', 'data-fokus': 'eb-speichern', onclick: speichern }, 'Speichern'),
      el('button', { type: 'button', class: 'pille leise', 'data-fokus': 'eb-abbrechen', onclick: zu }, 'Abbrechen'),
    ]),
  ]);
}

// ---------- Offen zur Abrechnung (Vorschau für Lexware Office) ----------

function abrechnungKarte(d, p) {
  const zeilen = rechnungsZeilen(d, p.id);
  const u = abrechnungUeberblick(d, p);
  if (!zeilen.length && u.art !== 'pauschal' && !rechnungenVon(d, p.id).length) return null;
  const art = ZUSAMMENFASSEN.find((x) => x.id === (d.einstellungen.abrechnungZusammenfassen ?? STANDARD_ZUSAMMENFASSEN));
  const gezeigt = zeilen.slice(-5).reverse();
  const summeH = zeilen.reduce((a, z) => a + z.stunden, 0);
  const o = offenUebersicht(d, zustand.heute()).find((x) => x.projekt.id === p.id);

  // Kopf wie im Entwurf: Betrag groß, daneben „12 h · netto“
  let kopf, neben, unter = null;
  if (u.art === 'pauschal') {
    kopf = euro(o?.offenBetrag ?? 0);
    neben = u.pauschalpreis ? `von ${euro(u.pauschalpreis)} pauschal · netto` : 'pauschal · Preis fehlt';
    if (!u.pauschalpreis) unter = ['Pauschalpreis noch nicht eingetragen · ', el('a', { href: `#/projekte/${p.id}/bearbeiten` }, 'eintragen')];
  } else if (u.offenBetrag != null) {
    kopf = euro(u.offenBetrag);
    neben = `${zahlText(summeH, 2)} h · netto`;
  } else {
    kopf = `${zahlText(summeH, 2)} h`;
    neben = 'netto';
    unter = ['Kein Stundensatz · ', el('a', { href: `#/projekte/${p.id}/bearbeiten` }, 'eintragen')];
  }

  // Zeilen als Spalten Datum · Pos. · h · € (Projektseite.dc.html)
  const posText = (z) => {
    if (z.fahrt === 'km') return `Fahrtkosten ${zahlText(z.km)} km`;
    if (z.fahrt === 'zeit') return 'Fahrzeit';
    const pos = z.positionen?.length ? `Pos. ${z.positionen.join(', ')}` : '–';
    return z.leistung === 'besprechung' ? `Besprechung · ${pos}` : pos;
  };

  return el('section', { class: 'kachel abrechnung-karte', 'aria-labelledby': 'h-abr-p' }, [
    el('h2', { id: 'h-abr-p', class: 'label' }, 'Offen zur Abrechnung'),
    el('div', { class: 'betrag-zeile' }, [el('span', { class: 'kennzahl zahl' }, kopf), el('span', { class: 'sekundaer zahl klein-text' }, neben)]),
    unter ? el('p', { class: 'zeile-hinweis' }, unter) : null,
    gezeigt.length ? el('div', { class: 'offen-tabelle' }, gezeigt.map((z) => el('div', { class: 'offen-zeile zahl' }, [
      el('span', { class: 'offen-datum sekundaer' }, tagKurz(ausText(z.datum))),
      el('span', { class: 'offen-pos' }, posText(z)),
      el('span', { class: 'offen-h' }, z.fahrt === 'km' ? '' : `${zahlText(z.stunden, 2)} h`),
      el('span', { class: 'offen-betrag' }, z.betrag != null ? euro(z.betrag) : ''),
    ]))) : null,
    zeilen.length ? el('p', { class: 'zeile-hinweis' }, [
      zeilen.length > gezeigt.length ? `… und ${zeilen.length - gezeigt.length} ältere · ` : '',
      `${art.name} zusammengefasst · `, el('a', { href: '#/einstellungen' }, 'ändern'),
    ]) : null,
    // Rechnung erstellen (Projektseite.dc.html)
    el('a', { class: 'pille gross haupt breit mit-abstand', href: `#/projekte/${p.id}/rechnung` }, 'Rechnung erstellen'),
    // Vorabzug: dieselbe Vorschau zum Ausdrucken, legt nichts an
    zeilen.length || u.art === 'pauschal' ? el('a', { class: 'pille gross breit mit-abstand-klein weiss', href: `#/projekte/${p.id}/vorabzug` }, 'Vorabzug ansehen') : null,
    (() => {
      const r = rechnungenVon(d, p.id)[0];
      return el('div', { class: 'zeile-hinweis mittig' }, r ? `Zuletzt abgerechnet: ${tagKurz(ausText(r.erstellt))} · ${euro(r.netto)}` : 'Zuletzt abgerechnet: keine Rechnung');
    })(),
  ]);
}

/**
 * Pauschalprojekte (Karte „Bei Pauschalprojekten“, Projektseite.dc.html): was eine Stunde bisher wert war
 * und ab wie vielen Stunden der Wert unter den Stundensatz des Kunden fällt.
 */
function pauschalKarte(d, p) {
  if (p.abrechnungsart !== 'pauschal' || !(p.pauschalpreis > 0)) return null;
  const u = abrechnungUeberblick(d, p);
  const { satz } = stundensatz(d, p);
  const grenze = satz ? p.pauschalpreis / satz : null;
  const satzText = grenze ? (u.istH > grenze
    ? ` Seit ${zahlText(grenze, 1)} h liegt der Wert unter dem Stundensatz des Kunden.`
    : ` Ab ${zahlText(grenze, 1)} h sinkt der Wert unter den Stundensatz des Kunden.`) : '';
  return el('section', { class: 'karte', 'aria-labelledby': 'h-pauschal' }, [
    el('h2', { id: 'h-pauschal', class: 'label' }, 'Pauschalprojekt'),
    el('div', { class: 'betrag-zeile' }, [
      el('span', { class: 'kennzahl klein zahl' }, u.effektiverSatz ? euro(u.effektiverSatz) : '–'),
      el('span', { class: 'sekundaer klein-text' }, u.effektiverSatz ? 'je Stunde bisher' : 'noch keine Stunden gebucht'),
    ]),
    el('p', { class: 'kartentext ohne-abstand' }, `Pauschal ${euro(p.pauschalpreis)} · bisher ${zahlText(u.istH, 2)} h gebucht.${satzText}`),
  ]);
}

// ---------- Lernwert ----------

/** Empfohlener Puffer aus dem Lernwert: Abweichung in %, auf 0,5 gerundet, 0 bis 20 */
export function empfohlenerPuffer(lw) {
  return Math.max(0, Math.min(20, Math.round(lw.abweichung * 200) / 2));
}

function lernwertKarte(d, p) {
  if (!p.art) return null;
  const lw = lernwerte(d)[p.art];
  const kopf = el('h2', { id: 'h-lern', class: 'label' }, 'Aus abgeschlossenen Projekten');
  if (!lw?.anzeigen) {
    return el('section', { class: 'karte', 'aria-labelledby': 'h-lern' }, [
      kopf,
      el('p', { class: 'kartentext' }, `Für „${p.art}“ gibt es ${lw?.anzahl ?? 0} von ${LERNWERT_AB} abgeschlossenen Projekten. Ab ${LERNWERT_AB} zeigt das Tool hier, wie gut die Schätzungen gepasst haben.`),
    ]);
  }
  const prozent = Math.round(lw.abweichung * 100);
  const empf = empfohlenerPuffer(lw);
  const status = ['abgeschlossen', 'abgesagt'].includes(p.status);
  return el('section', { class: 'karte', 'aria-labelledby': 'h-lern' }, [
    kopf,
    el('div', { class: 'kennzahl zahl mit-abstand-mittel' }, `${prozent > 0 ? '+' : prozent < 0 ? '−' : '±'}${Math.abs(prozent)} %`),
    el('p', { class: 'kartentext dunkel' }, `Bei ${p.art} lag das Ist in ${lw.anzahl} Projekten im Schnitt ${prozent >= 0 ? 'über' : 'unter'} der Schätzung.`),
    status ? null : empf > p.puffer
      ? el('p', { class: 'kartentext' }, `Für diese Projektart ${zahlText(empf)} % Puffer verwenden statt ${zahlText(p.puffer)} %.`)
      : el('p', { class: 'kartentext' }, `Dein Puffer von ${zahlText(p.puffer)} % passt dazu.`),
    !status && empf > p.puffer
      ? el('div', { class: 'knopfreihe' }, [el('button', {
          type: 'button', class: 'pille', 'data-fokus': 'puffer-uebernehmen',
          onclick: () => zustand.aendern((x) => { x.projekte.find((y) => y.id === p.id).puffer = empf; }),
        }, `${zahlText(empf)} % übernehmen`)])
      : null,
  ]);
}
