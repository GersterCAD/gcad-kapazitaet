// Spätester Startzeitpunkt (Leitstand t125). Ohne Oberfläche, ohne DOM.
//
// Frage: Bis wann muss ich spätestens (wieder) anfangen, damit die Deadline noch hält?
// Gerechnet wird rückwärts von der Deadline durch die freien Stunden, bis das Restsoll (Soll − Ist) gedeckt ist.
// Frei = was nach der Planung der festen Projekte (plane(), unverändert) an einem Tag noch frei ist,
// plus die Stunden, die das Projekt selbst an diesem Tag belegt (die blockieren es ja nicht).
// Samstage und lange Tage zählen nur, wenn sie als Vorschlag übernommen wurden – nie automatisch.
// Gilt auch für pausierte Projekte: Sie verbrauchen in plane() keine Kapazität, ihre Deadline wird hier trotzdem geprüft.

import { alsText, ausText, plusTage } from './datum.js';
import { rest } from './daten.js';
import { plane } from './planung.js';
import { freiH, EPS } from './kapazitaet.js';

/** Status, für die ein spätester Start Sinn ergibt */
export const STATUS_SPAETEST = ['auftrag', 'laeuft', 'pausiert'];

const runde = (h) => Math.round(h * 10) / 10;
const zahl = (h) => String(runde(h)).replace('.', ',');
const datumText = (s) => { const [j, m, t] = s.split('-'); return `${t}.${m}.${j}`; };

/**
 * Spätester Starttag eines Projekts.
 * opts: { heute: 'YYYY-MM-DD', termine?: [...], plan?: Ergebnis von plane() (wird sonst berechnet) }
 * Ergebnis: { projektId, deadline, restH, art, spaetestens, freiBisDeadlineH, fehlenH, satz }
 *   art: 'keineDeadline' | 'fertig' | 'vorbei' | 'reicht' | 'reichtNicht'
 *   spaetestens: letzter Tag, an dem ein Start noch reicht (nur bei 'reicht')
 *   fehlenH: was auch bei Start heute bis zur Deadline fehlt (nur bei 'reichtNicht')
 */
export function spaetesterStart(daten, projektId, { heute, termine = [], plan } = {}) {
  heute ??= alsText(new Date());
  const p = daten.projekte.find((x) => x.id === projektId);
  if (!p) throw new Error(`Projekt ${projektId} gibt es nicht.`);
  const pausiert = p.status === 'pausiert';
  const restH = runde(rest(daten, p));
  const basis = { projektId, deadline: p.deadline || null, restH, spaetestens: null, freiBisDeadlineH: null, fehlenH: null };

  if (!p.deadline) return { ...basis, art: 'keineDeadline', satz: 'Ohne Deadline gibt es keinen spätesten Start.' };
  if (restH <= EPS) return { ...basis, art: 'fertig', satz: 'Das Soll ist schon gebucht.' };
  if (p.deadline < heute) return { ...basis, art: 'vorbei', satz: `Die Deadline am ${datumText(p.deadline)} ist vorbei.` };

  plan ??= plane(daten, { heute, termine });
  let summeH = 0;
  for (let d = ausText(p.deadline); alsText(d) >= heute; d = plusTage(d, -1)) {
    const t = plan.tag(alsText(d));
    summeH += freiH(t) + (t.projekte[p.id] || 0);
    if (summeH + EPS >= restH) {
      const spaetestens = alsText(d);
      const anfangen = pausiert ? 'wieder anfangen' : 'anfangen';
      return {
        ...basis, art: 'reicht', spaetestens, freiBisDeadlineH: null,
        satz: `Wenn du nicht bis zum ${datumText(spaetestens)} ${anfangen} kannst, reicht es nicht mehr.`,
      };
    }
  }
  const fehlenH = runde(restH - summeH);
  return {
    ...basis, art: 'reichtNicht', freiBisDeadlineH: runde(summeH), fehlenH,
    satz: `Auch wenn du heute anfängst, fehlen bis zur Deadline ${zahl(fehlenH)} h.`,
  };
}

/** Spätester Start für alle Projekte mit Deadline in Auftrag, läuft oder pausiert. Plant nur einmal. */
export function spaetesteStarts(daten, { heute, termine = [] } = {}) {
  heute ??= alsText(new Date());
  const plan = plane(daten, { heute, termine });
  return daten.projekte
    .filter((p) => STATUS_SPAETEST.includes(p.status) && p.deadline)
    .map((p) => spaetesterStart(daten, p.id, { heute, termine, plan }));
}
