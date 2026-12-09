// Kalender nach Index B (Kalender.dc.html): Woche als Stundenraster, Monat, Seitenspalte „Termin“ und „Woche gesamt“.
// Im Raster steht, was eine Uhrzeit hat: Termine, Blockzeiten mit von–bis, gebuchte Zeit mit von–bis.
// Geplante Projekte haben keine Uhrzeit (Joachims Wahl 08.12.2026) und stehen im Tageskopf – Woche im Diagramm antippen führt hierher.
// Termin antippen → Stunden ändern, die er zählt, oder einem Projekt zuordnen (zählt dann als Ist).

import { el, stepper, zahlText, kreuzIcon } from '../ui.js';
import * as zustand from '../zustand.js';
import * as kalender from '../kalender.js';
import { neueId } from '../kern/daten.js';
import { plane } from '../kern/planung.js';
import { freiH } from '../kern/kapazitaet.js';
import { meilensteineAlsIcs, meilensteinUid } from '../kern/ics.js';
import { ausText, alsText, plusTage, tagKurz, isoWoche, montag } from '../kern/datum.js';
import { minuten, uhrText, rasterSpanne, spuren } from '../kern/tagesraster.js';

const TAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const KALENDER_FARBE = ['var(--stahl)', 'var(--termin)', 'var(--greige)'];
const AKTIV = ['anfrage', 'angebot', 'auftrag', 'laeuft', 'pausiert'];

let ansicht = 'woche';
let bezug = null;        // ein Tag in der gezeigten Woche / im gezeigten Monat
let ausAdresse = null;   // zuletzt über die Adresse (#/kalender/<Tag>) geöffneter Tag
let offen = null;        // uid des Termins im Editor
let editor = null;       // { uid, zaehltH, projektId }
let meldung = null;

// ---------- Meilensteine als .ics ----------

/** Meilensteine als .ics herunterladen und als „im Kalender“ markieren */
export async function meilensteineExportieren(liste, dateiname = 'kapazitaet-meilensteine.ics') {
  const d = zustand.aktuell();
  const text = meilensteineAlsIcs(liste, d.projekte);
  const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }));
  const a = el('a', { href: url, download: dateiname });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  const ids = new Set(liste.map((m) => m.id));
  await zustand.aendern((x) => x.meilensteine.forEach((m) => { if (ids.has(m.id)) { m.kalenderId = meilensteinUid(m); m.kalenderStand = new Date().toISOString(); } }));
}

/** Offene Meilensteine aktiver Projekte ab heute */
export function offeneMeilensteine(d) {
  const heute = zustand.heute();
  const aktiv = new Set(d.projekte.filter((p) => AKTIV.includes(p.status)).map((p) => p.id));
  return d.meilensteine.filter((m) => !m.erledigt && m.datum >= heute && aktiv.has(m.projektId)).sort((a, b) => a.datum.localeCompare(b.datum));
}

// ---------- Hilfen ----------

const tagVon = (t) => (t.ganztaegig ? t.start.slice(0, 10) : alsText(new Date(t.start)));
const bisTag = (t) => (t.ganztaegig ? alsText(plusTage(ausText(t.ende ?? t.start), -1)) : alsText(new Date(t.ende ?? t.start)));

function zeitText(t) {
  if (t.ganztaegig) {
    const letzter = bisTag(t);
    return letzter === t.start ? 'ganztägig' : `ganztägig bis ${tagKurz(ausText(letzter))}`;
  }
  return `${kalender.uhrzeit(t.start)}–${kalender.uhrzeit(t.ende ?? t.start)}`;
}

/** Stunden, die ein Termin ohne eigene Regel zählt */
function standardH(d, t) {
  if (t.ganztaegig) {
    let n = 0;
    for (let x = ausText(t.start); alsText(x) < (t.ende ?? alsText(plusTage(ausText(t.start), 1))); x = plusTage(x, 1)) n++;
    return n * d.einstellungen.regeltagH;
  }
  return Math.round(((new Date(t.ende ?? t.start) - new Date(t.start)) / 3600000) * 10) / 10;
}

function kalenderRegel(d, name) { return d.einstellungen.kalender.find((k) => k.name === name)?.regel ?? 'alle'; }
function zaehlt(d, t) {
  const r = kalenderRegel(d, t.kalender);
  return r !== 'ignorieren' && !(r === 'ganztaegig' && !t.ganztaegig);
}
function farbe(d, name) {
  const i = d.einstellungen.kalender.findIndex((k) => k.name === name);
  return KALENDER_FARBE[(i < 0 ? 0 : i) % KALENDER_FARBE.length];
}

/** Farben der festen Projekte wie im Diagramm „Stunden je Woche“ (eigene Farbe, sonst Stahlblau-Reihe nach Planfolge) */
const PROJEKT_FARBEN = ['#445F6E', '#7C93A0', '#B4C3CC'];
export function projektFarben(d, plan) {
  const farben = new Map();
  plan.reihenfolge.forEach((id, i) => {
    const p = d.projekte.find((x) => x.id === id);
    farben.set(id, p?.farbe || PROJEKT_FARBEN[i % PROJEKT_FARBEN.length]);
  });
  return farben;
}

// ---------- Seite ----------

/** tag: aus der Adresse #/kalender/<YYYY-MM-DD> (Woche im Diagramm angetippt) – zeigt die Woche dieses Tages */
export function kalenderSeite(tag = null) {
  const d = zustand.aktuell();
  const opts = zustand.planOptionen();
  const heute = opts.heute;
  if (tag && tag !== ausAdresse) { ansicht = 'woche'; bezug = tag; }
  else if (!tag && ausAdresse) bezug = heute;   // vom Diagramm zurück in den Kalender: wieder ab heute
  ausAdresse = tag;
  bezug ??= heute;
  const plan = plane(d, opts);
  const termine = opts.termine;
  const offene = offeneMeilensteine(d);

  const schritt = (n) => {
    const b = ausText(bezug);
    bezug = ansicht === 'woche' ? alsText(plusTage(b, 7 * n)) : alsText(new Date(b.getFullYear(), b.getMonth() + n, 1));
    zustand.neuZeichnen();
  };
  const b = ausText(bezug);
  const w = ansicht === 'woche' ? woche(d, plan, termine, heute) : null;
  const titel = w ? wochenTitel(montag(b), w.tage) : `${MONATE[b.getMonth()]} ${b.getFullYear()}`;

  return el('div', { class: 'seite' }, [
    el('div', { class: 'seitenkopf' }, [
      el('div', {}, [el('div', { class: 'label' }, 'Kalender'), el('h1', { class: 'zahl', 'aria-live': 'polite' }, titel)]),
      el('div', { class: 'umschalter', role: 'group', 'aria-label': 'Ansicht' }, [['woche', 'Woche'], ['monat', 'Monat']].map(([k, n]) =>
        el('button', { type: 'button', 'aria-pressed': String(ansicht === k), 'data-fokus': `ansicht-${k}`, onclick: () => { ansicht = k; zustand.neuZeichnen(); } }, n))),
      el('button', {
        type: 'button', class: 'pille', disabled: !offene.length, 'data-fokus': 'export-alle',
        onclick: async () => { await meilensteineExportieren(offene); meldung = `${offene.length} Meilensteine exportiert. Öffne die Datei und wähle den Kalender „Kapazität · Gerster CAD“.`; zustand.neuZeichnen(); },
      }, `Meilensteine als .ics (${offene.length})`),
    ]),
    quelleHinweis(termine),
    el('div', { class: 'kartenkopf kalender-leiste' }, [
      el('div', { class: 'knopfreihe eng' }, [
        el('button', { type: 'button', class: 'rund', 'aria-label': ansicht === 'woche' ? 'Woche zurück' : 'Monat zurück', 'data-fokus': 'zurueck', onclick: () => schritt(-1) }, el('span', { class: 'icon', 'aria-hidden': 'true', html: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>' })),
        el('button', { type: 'button', class: 'pille', 'data-fokus': 'heute', onclick: () => { bezug = heute; zustand.neuZeichnen(); } }, 'Heute'),
        el('button', { type: 'button', class: 'rund', 'aria-label': ansicht === 'woche' ? 'Woche vor' : 'Monat vor', 'data-fokus': 'vor', onclick: () => schritt(1) }, el('span', { class: 'icon', 'aria-hidden': 'true', html: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>' })),
      ]),
      legende(),
    ]),
    meldung ? el('div', { class: 'meldung gruen', role: 'status' }, meldung) : null,
    (() => {
      return el('div', { class: 'kalender-flaeche' }, [
        w ? w.raster : monat(d, plan, termine, heute),
        el('aside', { class: 'kalender-spalte', 'aria-label': 'Termin und Woche' }, [
          offen ? terminEditor(d, termine.find((t) => t.uid === offen)) : terminLeer(),
          w ? wocheGesamt(w) : null,
        ]),
      ]);
    })(),
  ]);
}

/** „KW 50 · 07.–11. Dezember“ wie im Entwurf, über die gezeigten Tage */
function wochenTitel(mo, tage) {
  const a = ausText(tage[0]?.tag ?? alsText(mo));
  const e = ausText(tage.at(-1)?.tag ?? alsText(plusTage(mo, 4)));
  const z = (x) => String(x.getDate()).padStart(2, '0');
  const spanne = a.getMonth() === e.getMonth()
    ? `${z(a)}.–${z(e)}. ${MONATE[e.getMonth()]}`
    : `${z(a)}. ${MONATE[a.getMonth()]} – ${z(e)}. ${MONATE[e.getMonth()]}`;
  return `KW ${isoWoche(mo).woche} · ${spanne}${e.getFullYear() !== ausText(heuteText()).getFullYear() ? ` ${e.getFullYear()}` : ''}`;
}
const heuteText = () => zustand.heute();

function legende() {
  const e = (cls, n) => el('span', { class: 'legende-eintrag' }, [el('span', { class: `legende-farbe ${cls}`, 'aria-hidden': 'true' }), n]);
  return el('div', { class: 'legende kalender-legende' }, [
    e('seg-termin-k', 'Termin aus Kalender'), e('seg-buero', 'Büro'), e('seg-entwicklung', 'Entwicklung'), e('seg-ist', 'gebuchte Zeit'), e('seg-frei', 'frei je Tag'),
  ]);
}

function terminLeer() {
  return el('section', { class: 'kachel', 'aria-labelledby': 'h-termin' }, [
    el('h2', { id: 'h-termin', class: 'label' }, 'Termin'),
    el('p', { class: 'kartentext' }, 'Tippe einen Termin an. Dann stellst du ein, wie viele Stunden er zählt, und ordnest ihn einem Projekt zu.'),
  ]);
}

function wocheGesamt(w) {
  return el('section', { class: 'karte', 'aria-labelledby': 'h-woche-gesamt' }, [
    el('h2', { id: 'h-woche-gesamt', class: 'label' }, 'Woche gesamt'),
    el('div', { class: 'woche-gesamt zahl' }, [
      w.vorbei ? null : el('div', {}, [el('div', { class: 'woche-gesamt-wert' }, `${zahlText(w.freiH)} h`), el('div', { class: 'zeile-hinweis' }, 'frei für Projekte')]),
      w.vorbei ? null : el('div', {}, [el('div', { class: 'woche-gesamt-wert' }, `${zahlText(w.geplantH)} h`), el('div', { class: 'zeile-hinweis' }, 'eingeplant')]),
      w.gebuchtH >= 0.05 ? el('div', {}, [el('div', { class: 'woche-gesamt-wert' }, `${zahlText(w.gebuchtH)} h`), el('div', { class: 'zeile-hinweis' }, 'gebucht')]) : null,
    ]),
    w.engpassH >= 0.05 ? el('div', { class: 'knopfreihe eng' }, [el('span', { class: 'chip gelb zahl' }, `+${zahlText(w.engpassH)} h Engpass`)]) : null,
  ]);
}

function quelleHinweis(termine) {
  if (zustand.istBeispiel()) return el('p', { class: 'kartentext' }, 'Beispieltermine zum Ausprobieren. Deine echten Termine kommen aus dem Kalender, sobald er verbunden ist.');
  const i = kalender.info();
  if (i.fehler) return el('div', { class: 'hinweisband', role: 'status' }, [el('span', { class: 'chip gelb' }, 'Achtung'), el('div', { class: 'hinweisband-text' }, [`Abgleich fehlgeschlagen: ${i.fehler} `, el('a', { href: '#/einstellungen' }, 'Einstellungen')])]);
  if (!termine.length && !i.abgeglichen) return el('p', { class: 'kartentext' }, ['Noch keine Termine. Verbinde den Kalender in den ', el('a', { href: '#/einstellungen' }, 'Einstellungen'), '.']);
  return null;
}

// ---------- Woche ----------

function tagesEintraege(d, termine, tag) {
  const wt = ausText(tag).getDay();
  const liste = [];
  for (const t of termine) {
    if (tagVon(t) > tag || bisTag(t) < tag) continue;
    liste.push({ art: 'termin', t, sort: t.ganztaegig ? '00:00' : kalender.uhrzeit(t.start) });
  }
  if (wt >= 1 && wt <= 5) {
    for (const b of d.blockzeiten) {
      if (![].concat(b.wochentag).includes(wt)) continue;
      liste.push({ art: 'block', b, sort: b.von ?? '99:99' });
    }
  }
  for (const m of d.meilensteine) if (m.datum === tag) liste.push({ art: 'meilenstein', m, sort: '00:01' });
  return liste.sort((a, b) => a.sort.localeCompare(b.sort));
}

/** Projekte eines Tages aus dem Plan: vergangene Tage = gebuchte Zeit, ab heute = geplant, dazu Überlast (Engpass) */
function tagesProjekte(d, t, tag, heute, farben) {
  const ids = new Set([...Object.keys(t.projekte), ...Object.keys(t.ueberlast)]);
  const liste = [];
  for (const id of ids) {
    const p = d.projekte.find((x) => x.id === id);
    const h = t.projekte[id] || 0;
    const ueber = t.ueberlast[id] || 0;
    if (!p || h + ueber < 0.05) continue;
    liste.push({ p, h, ueber, farbe: farben.get(id) || 'var(--stahl)', gebucht: tag < heute });
  }
  return liste.sort((a, b) => b.h + b.ueber - (a.h + a.ueber));
}

function projektEintrag(x) {
  return el('a', { class: 'k-eintrag projekt kompakt', href: `#/projekte/${x.p.id}` }, [
    el('span', { class: 'legende-farbe', style: `background:${x.farbe}`, 'aria-hidden': 'true' }),
    el('div', {}, [
      el('div', { class: 'zeile-text' }, x.p.name),
      el('div', { class: 'termin-meta zahl' }, `${x.gebucht ? 'gebucht' : 'geplant'} ${zahlText(x.h)} h${x.gebucht ? ' ohne Uhrzeit' : ''}`),
      x.ueber >= 0.05 ? el('span', { class: 'chip gelb klein zahl' }, `+${zahlText(x.ueber)} h Engpass`) : null,
    ]),
  ]);
}

/** Gebuchte Zeit ohne Uhrzeit (von Hand, ohne von–bis) je Projekt – für vergangene Tage im Tageskopf */
function gebuchtOhneZeit(d, tag, farben) {
  const je = new Map();
  for (const z of d.zeiteintraege) {
    if (z.datum !== tag || z.terminUid || (minuten(z.von) != null && minuten(z.bis) != null)) continue;
    je.set(z.projektId, (je.get(z.projektId) || 0) + (z.stunden || 0));
  }
  const liste = [];
  for (const [id, h] of je) {
    const p = d.projekte.find((x) => x.id === id);
    if (p && h >= 0.05) liste.push({ p, h, ueber: 0, farbe: farben.get(id) || 'var(--stahl)', gebucht: true });
  }
  return liste;
}

/** Was an einem Tag eine Uhrzeit hat: Termine, Blockzeiten mit von–bis, gebuchte Zeit mit von–bis. Minuten ab Mitternacht. */
function rasterEintraege(d, termine, tag) {
  const wt = ausText(tag).getDay();
  const liste = [];
  const tagBeginn = ausText(tag).getTime();
  for (const t of termine) {
    if (t.ganztaegig || tagVon(t) > tag || bisTag(t) < tag) continue;
    const a = Math.max(0, (new Date(t.start).getTime() - tagBeginn) / 60000);
    const e = Math.min(1440, (new Date(t.ende ?? t.start).getTime() - tagBeginn) / 60000);
    if (e > a) liste.push({ art: 'termin', t, von: a, bis: e });
  }
  if (wt >= 1 && wt <= 6) {
    for (const b of d.blockzeiten) {
      if (![].concat(b.wochentag).includes(wt)) continue;
      const a = minuten(b.von), e = minuten(b.bis);
      if (a != null && e != null && e > a) liste.push({ art: 'block', b, von: a, bis: e });
    }
  }
  for (const z of d.zeiteintraege) {
    if (z.datum !== tag || z.terminUid) continue;
    const a = minuten(z.von), e = minuten(z.bis);
    if (a != null && e != null && e > a) liste.push({ art: 'ist', z, von: a, bis: e });
  }
  return liste;
}

/** Was in den Tageskopf gehört: Meilensteine, ganztägige Termine, Blockzeiten ohne Uhrzeit */
function kopfEintraege(d, termine, tag) {
  const wt = ausText(tag).getDay();
  const liste = [];
  for (const m of d.meilensteine) if (m.datum === tag) liste.push({ art: 'meilenstein', m });
  for (const t of termine) if (t.ganztaegig && tagVon(t) <= tag && bisTag(t) >= tag) liste.push({ art: 'termin', t });
  if (wt >= 1 && wt <= 6) {
    for (const b of d.blockzeiten) {
      if (![].concat(b.wochentag).includes(wt)) continue;
      if (minuten(b.von) == null || minuten(b.bis) == null) liste.push({ art: 'block', b });
    }
  }
  return liste;
}

const STUNDE_PX = 48;

/** Am iPhone steht die Seitenspalte unter dem Raster: nach dem Antippen dorthin scrollen */
function zumEditor() {
  requestAnimationFrame(() => {
    const x = document.querySelector('.kalender-spalte .formular');
    if (x && x.getBoundingClientRect().top > window.innerHeight - 120) x.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

function rasterBlock(d, x, ab) {
  const stil = `top:${(x.von - ab * 60) / 60 * STUNDE_PX + 1}px;height:${Math.max(18, (x.bis - x.von) / 60 * STUNDE_PX - 2)}px;`
    + `left:calc(${(x.spur / x.spuren) * 100}% + 4px);width:calc(${100 / x.spuren}% - 8px)`;
  const zeit = `${uhrText(x.von)}–${uhrText(x.bis)}`;
  const kurz = x.bis - x.von < 45;
  if (x.art === 'termin') {
    const t = x.t;
    const regel = d.terminRegeln.find((r) => r.uid === t.uid);
    const zaehltH = zaehlt(d, t) ? (regel?.zaehltH ?? standardH(d, t)) : 0;
    const projekt = regel?.projektId && d.projekte.find((p) => p.id === regel.projektId);
    const meta = [zeit, zaehlt(d, t) ? `zählt ${zahlText(zaehltH)} h` : 'zählt nicht', projekt ? projekt.name : null].filter(Boolean).join(' · ');
    return el('button', {
      type: 'button', class: `r-block termin${zaehlt(d, t) ? '' : ' leise'}${offen === t.uid ? ' gewaehlt' : ''}${kurz ? ' kurz' : ''}`, style: stil,
      'data-fokus': `termin-${t.uid}`, 'aria-label': `${t.titel}, ${meta}. Bearbeiten`, title: `${t.titel} · ${meta}`,
      onclick: () => { offen = t.uid; editor = null; meldung = null; zustand.neuZeichnen(); zumEditor(); },
    }, [el('div', { class: 'r-titel' }, t.titel), el('div', { class: 'r-zeit zahl' }, zeit)]);
  }
  if (x.art === 'block') {
    return el('div', { class: `r-block ${x.b.art === 'buero' ? 'buero' : 'entwicklung'}${kurz ? ' kurz' : ''}`, style: stil, title: `${x.b.titel} · ${zeit}` },
      [el('div', { class: 'r-titel' }, x.b.titel), el('div', { class: 'r-zeit zahl' }, zeit)]);
  }
  const p = d.projekte.find((y) => y.id === x.z.projektId);
  const titel = [p?.name ?? 'Projekt', x.z.positionNr ? `Pos. ${x.z.positionNr}` : null].filter(Boolean).join(' · ');
  return el('a', { class: `r-block ist${kurz ? ' kurz' : ''}`, style: stil, href: p ? `#/projekte/${p.id}` : '#/kalender', title: `${titel} · ${zeit} · ${zahlText(x.z.stunden)} h gebucht` },
    [el('div', { class: 'r-titel' }, titel), el('div', { class: 'r-zeit zahl' }, zeit)]);
}

function woche(d, plan, termine, heute) {
  const mo = montag(ausText(bezug));
  const farben = projektFarben(d, plan);
  const tage = [];
  for (let i = 0; i < 7; i++) {
    const tag = alsText(plusTage(mo, i));
    const t = plan.tag(tag);
    const raster = spuren(rasterEintraege(d, termine, tag));
    const kopf = kopfEintraege(d, termine, tag);
    const projekte = tag >= heute ? tagesProjekte(d, t, tag, heute, farben) : gebuchtOhneZeit(d, tag, farben);
    // Mo–Fr wie im Entwurf; Samstag und Sonntag nur, wenn dort etwas steht oder gearbeitet wird
    if (i >= 5 && !raster.length && !kopf.length && !projekte.length && !(t.regelH > 0)) continue;
    tage.push({ i, tag, t, raster, kopf, projekte });
  }
  const { ab, bis } = rasterSpanne(tage.flatMap((x) => x.raster));
  const stunden = [];
  for (let h = ab; h < bis; h++) stunden.push(h);
  const hoehe = (bis - ab) * STUNDE_PX;

  let freiSumme = 0, geplantSumme = 0, engpassSumme = 0, gebuchtSumme = 0;
  for (const x of tage) {
    if (x.tag >= heute) {
      freiSumme += freiH(x.t);
      for (const v of Object.values(x.t.projekte)) geplantSumme += v;
      for (const v of Object.values(x.t.ueberlast)) engpassSumme += v;
    }
  }
  const tagSet = new Set(tage.map((x) => x.tag));
  for (const z of d.zeiteintraege) if (tagSet.has(z.datum) && z.datum <= heute) gebuchtSumme += z.stunden || 0;

  const jetzt = new Date();
  const jetztMin = jetzt.getHours() * 60 + jetzt.getMinutes();

  const kopfZellen = tage.map((x) => {
    const frei = freiH(x.t);
    const info = x.t.feiertag ? x.t.feiertag : x.t.abwesend ? (x.t.abwesend === 'krank' ? 'krank' : 'Urlaub') : null;
    return el('div', { class: `rasterkopf${x.tag === heute ? ' heute' : ''}${x.t.regelH > 0 ? '' : ' frei'}` }, [
      el('div', { class: 'kalendertag-kopf' }, [
        el('span', { class: 'fett zahl' }, `${TAGE[x.i]} ${x.tag.slice(8, 10)}.${x.tag.slice(5, 7)}.`),
        x.tag === heute ? el('span', { class: 'chip stahl klein' }, 'heute') : null,
      ]),
      info ? el('div', { class: 'termin-meta' }, info)
        : x.t.regelH > 0 && x.tag >= heute ? el('span', { class: `chip klein zahl ${frei < 3 ? 'gelb' : 'gruen'}`, title: `frei ${zahlText(frei)} von ${zahlText(x.t.regelH)} h` }, `frei ${zahlText(frei)} h`) : null,
      ...x.kopf.map((e) => eintrag(d, e)),
      ...x.projekte.map(projektEintrag),
    ]);
  });
  const spalten = tage.map((x) => el('div', { class: `rastertag${x.tag === heute ? ' heute' : ''}${x.t.regelH > 0 ? '' : ' frei'}`, style: `height:${hoehe}px`, 'aria-label': tagKurz(ausText(x.tag)) }, [
    ...x.raster.map((e) => rasterBlock(d, e, ab)),
    x.tag === heute && jetztMin >= ab * 60 && jetztMin <= bis * 60
      ? el('div', { class: 'jetzt-linie', style: `top:${(jetztMin - ab * 60) / 60 * STUNDE_PX}px`, 'aria-hidden': 'true' }) : null,
  ]));

  const raster = el('section', { class: 'karte ohne-innenabstand kalender-woche', 'aria-label': 'Woche' }, [
    el('div', { class: 'scrollkasten' }, [
      el('div', { class: 'stundenraster', style: `grid-template-columns:56px repeat(${tage.length}, minmax(120px, 1fr))` }, [
        el('div', { class: 'rasterkopf ecke' }),
        ...kopfZellen,
        el('div', { class: 'stundenleiste', style: `height:${hoehe}px` }, stunden.map((h) => el('div', { class: 'stunde zahl' }, String(h).padStart(2, '0')))),
        ...spalten,
      ]),
    ]),
  ]);
  const vorbei = alsText(plusTage(mo, 6)) < heute;
  // Am iPhone scrollt das Raster waagerecht: heute zeigen
  if (tage.some((x) => x.tag === heute)) requestAnimationFrame(() => {
    const k = document.querySelector('.kalender-woche .scrollkasten');
    const h = k?.querySelector('.rastertag.heute');
    if (k && h && k.scrollWidth > k.clientWidth && k.scrollLeft === 0) k.scrollLeft = Math.max(0, h.getBoundingClientRect().left - k.getBoundingClientRect().left - 56);
  });
  return { raster, tage, freiH: freiSumme, geplantH: geplantSumme, engpassH: engpassSumme, gebuchtH: gebuchtSumme, vorbei };
}

function eintrag(d, x) {
  if (x.art === 'block') {
    const h = x.b.stundenProWoche / [].concat(x.b.wochentag).length;
    return el('div', { class: 'k-eintrag blockzeit' }, [
      el('span', { class: `legende-farbe seg-${x.b.art === 'buero' ? 'buero' : 'entwicklung'}`, 'aria-hidden': 'true' }),
      el('div', {}, [el('div', { class: 'zeile-text' }, x.b.titel), el('div', { class: 'termin-meta zahl' }, `${x.b.von && x.b.bis ? `${x.b.von}–${x.b.bis} · ` : ''}Blockzeit ${zahlText(h)} h`)]),
    ]);
  }
  if (x.art === 'meilenstein') {
    const p = d.projekte.find((y) => y.id === x.m.projektId);
    return el('a', { class: 'k-eintrag meilenstein', href: `#/projekte/${x.m.projektId}` }, [
      el('span', { class: 'icon', 'aria-hidden': 'true', html: x.m.typ === 'deadline'
        ? '<svg width="12" height="14" viewBox="0 0 16 20"><path d="M2 1v18" stroke="#1D1D1F" stroke-width="1.5"/><path d="M2 2h11l-3 4 3 4H2z" fill="#1D1D1F"/></svg>'
        : '<svg width="12" height="12" viewBox="0 0 14 14"><rect x="3" y="3" width="8" height="8" transform="rotate(45 7 7)" fill="#FFFFFF" stroke="#1D1D1F" stroke-width="1.5"/></svg>' }),
      el('div', {}, [
        el('div', { class: `zeile-text${x.m.erledigt ? ' sekundaer' : ''}` }, x.m.titel),
        el('div', { class: 'termin-meta' }, `${x.m.typ === 'deadline' ? 'Deadline' : 'Meilenstein'}${p ? ` · ${p.name}` : ''}`),
      ]),
    ]);
  }
  const t = x.t;
  const regel = d.terminRegeln.find((r) => r.uid === t.uid);
  const zaehltH = zaehlt(d, t) ? (regel?.zaehltH ?? standardH(d, t)) : 0;
  const projekt = regel?.projektId && d.projekte.find((p) => p.id === regel.projektId);
  const meta = [zeitText(t), zaehlt(d, t) ? `zählt ${zahlText(zaehltH)} h` : 'zählt nicht', projekt ? projekt.name : null].filter(Boolean).join(' · ');
  return el('button', {
    type: 'button', class: `k-eintrag termin${zaehlt(d, t) ? '' : ' leise'}${offen === t.uid ? ' gewaehlt' : ''}`, 'data-fokus': `termin-${t.uid}`,
    'aria-label': `${t.titel}, ${meta}. Bearbeiten`,
    onclick: () => { offen = t.uid; editor = null; meldung = null; zustand.neuZeichnen(); zumEditor(); },
  }, [
    el('span', { class: 'kalenderpunkt', style: `background:${farbe(d, t.kalender)}`, 'aria-hidden': 'true' }),
    el('div', {}, [el('div', { class: 'zeile-text' }, t.titel), el('div', { class: 'termin-meta zahl' }, meta)]),
  ]);
}

// ---------- Termin bearbeiten ----------

function terminEditor(d, t) {
  if (!t) { offen = null; return null; }
  const regel = d.terminRegeln.find((r) => r.uid === t.uid);
  const std = standardH(d, t);
  editor ??= { uid: t.uid, zaehltH: regel?.zaehltH ?? std, projektId: regel?.projektId ?? '' };
  const e = editor;
  const kannZaehlen = zaehlt(d, t);
  const schliessen = () => { offen = null; editor = null; zustand.neuZeichnen(); };

  const projekte = d.projekte.filter((p) => AKTIV.includes(p.status) || p.id === e.projektId).sort((a, b) => a.name.localeCompare(b.name));
  const auswahl = el('select', {
    class: 'feld', id: 'termin-projekt', 'data-fokus': 'termin-projekt',
    onchange: () => { e.projektId = auswahl.value; },
  }, [el('option', { value: '' }, 'kein Projekt'), ...projekte.map((p) => el('option', { value: p.id, selected: p.id === e.projektId }, p.name))]);

  const speichern = () => {
    const uid = t.uid;
    zustand.aendern((x) => {
      x.terminRegeln = x.terminRegeln.filter((r) => r.uid !== uid);
      x.zeiteintraege = x.zeiteintraege.filter((z) => z.terminUid !== uid);
      const eigeneH = kannZaehlen && Math.abs(e.zaehltH - std) > 0.01 ? e.zaehltH : null;
      if (eigeneH != null || e.projektId) x.terminRegeln.push({ uid, zaehltH: eigeneH, projektId: e.projektId || null });
      if (e.projektId) {
        // Zugeordnet: die Zeit zählt als Ist für das Projekt
        x.zeiteintraege.push({ id: neueId(), datum: tagVon(t), projektId: e.projektId, positionNr: null, stunden: Math.min(24, kannZaehlen ? e.zaehltH : std), notiz: `Termin: ${t.titel}`, terminUid: uid });
      }
    });
    meldung = e.projektId ? 'Gespeichert. Die Zeit zählt jetzt als Ist für das Projekt.' : 'Gespeichert.';
    offen = null; editor = null;
  };

  return el('section', { class: 'kachel formular', 'aria-labelledby': 'h-termin' }, [
    el('div', { class: 'kartenkopf termin-kopf' }, [
      el('div', { class: 'label fuellung' }, 'Termin'),
      el('button', { type: 'button', class: 'kreuz', 'aria-label': 'Schließen', onclick: schliessen }, kreuzIcon()),
    ]),
    el('h2', { id: 'h-termin', class: 'titel-klein termin-titel' }, t.titel),
    el('div', { class: 'zeile-hinweis zahl' }, `${tagKurz(ausText(tagVon(t)))} ${zeitText(t)} · Kalender „${t.kalender}“`),
    kannZaehlen
      ? el('div', { class: 'feldgruppe' }, [
          el('span', { class: 'feld-label', id: 'l-zaehlt' }, 'Zählt zur Kapazität'),
          el('div', { role: 'group', 'aria-labelledby': 'l-zaehlt', class: 'stepper-schmal' }, [stepper({
            wert: [zahlText(e.zaehltH), el('span', { class: 'einheit' }, 'h')], breit: true, fokus: 'termin-h',
            minus: () => { e.zaehltH = Math.max(0, e.zaehltH - 0.5); zustand.neuZeichnen(); },
            plus: () => { e.zaehltH = Math.min(24, e.zaehltH + 0.5); zustand.neuZeichnen(); },
            minusLabel: 'Eine halbe Stunde weniger', plusLabel: 'Eine halbe Stunde mehr',
          })]),
          el('div', { class: 'zeile-hinweis' }, `Laut Kalender ${zahlText(std)} h. Mehr eintragen, wenn Fahrzeit dazukommt.`),
        ])
      : el('p', { class: 'kartentext' }, ['Dieser Kalender zählt nicht zur Kapazität. Das stellst du in den ', el('a', { href: '#/einstellungen' }, 'Einstellungen'), ' ein.']),
    el('div', { class: 'feldgruppe' }, [
      el('label', { class: 'feld-label', for: 'termin-projekt' }, 'Projekt'),
      auswahl,
      el('div', { class: 'zeile-hinweis' }, 'Mit Projekt zählt die Zeit als Ist für dieses Projekt.'),
    ]),
    el('div', { class: 'knopfreihe' }, [
      el('button', { type: 'button', class: 'pille haupt', 'data-fokus': 'termin-speichern', onclick: speichern }, 'Speichern'),
      el('button', { type: 'button', class: 'pille', onclick: schliessen }, 'Abbrechen'),
      regel ? el('button', {
        type: 'button', class: 'pille leise',
        onclick: () => { e.zaehltH = std; e.projektId = ''; speichern(); },
      }, 'Zurücksetzen') : null,
    ]),
  ]);
}

// ---------- Monat ----------

function monat(d, plan, termine, heute) {
  const b = ausText(bezug);
  const erster = new Date(b.getFullYear(), b.getMonth(), 1);
  const start = montag(erster);
  const zellen = [];
  for (let i = 0; i < 42; i++) {
    const x = plusTage(start, i);
    if (i >= 35 && x.getMonth() !== b.getMonth()) break;
    const tag = alsText(x);
    const eintraege = tagesEintraege(d, termine, tag).filter((e) => e.art !== 'block');
    const gezeigt = eintraege.slice(0, 3);
    zellen.push(el('button', {
      type: 'button', class: `monatstag${x.getMonth() === b.getMonth() ? '' : ' anderer'}${tag === heute ? ' heute' : ''}`,
      'aria-label': `${tagKurz(x)}: ${eintraege.length ? `${eintraege.length} Einträge` : 'keine Einträge'}. Woche zeigen`,
      'data-fokus': `monat-${tag}`,
      onclick: () => { bezug = tag; ansicht = 'woche'; zustand.neuZeichnen(); },
    }, [
      el('span', { class: 'monatstag-zahl zahl' }, String(x.getDate())),
      (() => {
        // „frei x h“ wie im Entwurf, nur für Arbeitstage ab heute
        const t = plan.tag(tag);
        if (tag < heute || !(t.regelH > 0)) return null;
        const f = freiH(t);
        return el('span', { class: `chip klein zahl ${f < 1 ? 'gelb' : 'gruen'}` }, `frei ${zahlText(f)} h`);
      })(),
      ...gezeigt.map((e) => el('span', { class: 'monatstag-eintrag' }, [
        e.art === 'termin'
          ? el('span', { class: 'kalenderpunkt klein', style: `background:${farbe(d, e.t.kalender)}`, 'aria-hidden': 'true' })
          : el('span', { class: 'raute-klein', 'aria-hidden': 'true' }),
        el('span', { class: 'monatstag-text' }, e.art === 'termin' ? e.t.titel : e.m.titel),
      ])),
      eintraege.length > gezeigt.length ? el('span', { class: 'termin-meta' }, `+${eintraege.length - gezeigt.length} weitere`) : null,
    ]));
  }
  return el('div', { class: 'karte' }, [
    el('div', { class: 'scrollkasten' }, [
      el('div', { class: 'monatsraster' }, [
        ...TAGE.map((t) => el('div', { class: 'monatskopf label' }, t)),
        ...zellen,
      ]),
    ]),
  ]);
}

export function kalenderVergessen() { offen = null; editor = null; meldung = null; }
