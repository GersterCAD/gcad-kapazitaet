// Projekt anlegen und bearbeiten nach Index B (ProjektForm.dc.html): Abbrechen und Speichern in der Kopfzeile,
// vier Karten (Projekt mit Farbe im Plan, Zeitraum und Aufwand mit Soll-Kachel, Abrechnung mit Satzwahl, Positionen).

import { el, wahlPille, feldGruppe, zahlText, kreuzIcon, plusIcon } from '../ui.js';
import * as zustand from '../zustand.js';
import { STATUS, STATUS_NAME, STATUS_FEST, soll, neueId } from '../kern/daten.js';
import { lernwert } from '../kern/lernwert.js';
import { ABRECHNUNGSART, kundeVon, euro } from '../kern/abrechnung.js';
import { empfohlenerPuffer } from './projekt.js';
import { loeschKnopf } from './einstellungen.js';
import { verkaufteStundenTeile } from '../kern/angebot.js';

const FARBEN = ['#445F6E', '#7C93A0', '#B4C3CC'];
// Wählbar wie im Entwurf: die drei Stahlblau-Töne und Grau
const FARBEN_WAHL = [...FARBEN, '#A1A1A6'];
const PRIO = [[1, 'hoch'], [2, 'normal'], [3, 'niedrig']];

let entwurf = null; // bleibt beim Neuzeichnen erhalten, wird beim Seitenwechsel verworfen

export function formularVergessen() { entwurf = null; }

function neuerEntwurf(d, p) {
  return {
    projektId: p?.id ?? null,
    nr: p?.nr ?? '', name: p?.name ?? '', kunde: p?.kunde ?? '', art: p?.art ?? '',
    status: p?.status ?? 'anfrage', start: p?.start ?? zustand.heute(), deadline: p?.deadline ?? '',
    prioritaet: p?.prioritaet ?? 2, schaetzungH: p?.schaetzungH ?? 0,
    puffer: p?.puffer ?? d.einstellungen.standardPuffer,
    positionen: (p?.positionen ?? []).map((x) => ({ ...x, alt: x.nr, sollH: x.sollH ?? 0 })),
    abrechnungsart: p?.abrechnungsart ?? 'stunden', stundensatz: p?.stundensatz ?? '', pauschalpreis: p?.pauschalpreis ?? '',
    satzEigen: p?.stundensatz > 0, farbe: p?.farbe ?? null,
    fehler: [],
  };
}

export function formularKontext(id) {
  const p = id && zustand.aktuell().projekte.find((x) => x.id === id);
  return p ? ['Projekt bearbeiten', el('span', { class: 'sekundaer' }, ' · nicht gespeichert')] : ['Neues Projekt ', el('span', { class: 'sekundaer' }, '· noch nicht gespeichert')];
}

/** Abbrechen und Speichern in der Kopfzeile (ProjektForm.dc.html) */
export function formularKnoepfe(id) {
  const p = id ? zustand.aktuell().projekte.find((x) => x.id === id) : null;
  return [
    el('a', { class: 'pille hoch', href: p ? `#/projekte/${p.id}` : '#/projekte' }, 'Abbrechen'),
    el('button', { type: 'button', class: 'pille hoch haupt', 'data-fokus': 'pf-speichern', onclick: () => speichern(p) }, p ? 'Speichern' : 'Projekt anlegen'),
  ];
}

export function projektformular(id = null) {
  const d = zustand.aktuell();
  const p = id ? d.projekte.find((x) => x.id === id) : null;
  if (id && !p) return el('div', { class: 'seite' }, [el('h1', {}, 'Projekt nicht gefunden'), el('a', { href: '#/projekte' }, 'Zur Projektliste')]);
  if (!entwurf || entwurf.projektId !== (p?.id ?? null)) entwurf = neuerEntwurf(d, p);
  const f = entwurf;
  const neu = () => zustand.neuZeichnen();

  const text = (feld, attrs = {}) => {
    const i = el('input', { class: 'feld', type: 'text', value: f[feld], oninput: () => { f[feld] = i.value; }, ...attrs });
    return i;
  };
  const datum = (feld) => {
    const i = el('input', { class: 'feld', type: 'date', value: f[feld], oninput: () => { f[feld] = i.value; } });
    return i;
  };

  const arten = [...new Set(d.projekte.map((x) => x.art).filter(Boolean))].sort();
  const artListe = el('datalist', { id: 'arten' }, arten.map((a) => el('option', { value: a })));

  // ----- Karte Projekt
  const karteProjekt = el('section', { class: 'karte', 'aria-labelledby': 'h-pf' }, [
    el('h2', { id: 'h-pf' }, 'Projekt'),
    el('div', { class: 'stapel gross' }, [
      feldGruppe('Name', text('name', { placeholder: 'z. B. Projekt Frankfurt', 'data-fokus': 'pf-name' })),
      el('div', { class: 'feldpaar' }, [
        feldGruppe('Nummer', text('nr', { placeholder: 'z. B. 26-048' })),
        feldGruppe('Projektart', text('art', { list: 'arten', placeholder: 'z. B. Werkplanung' }), 'Fürs Lernen aus abgeschlossenen Projekten'),
      ]),
      feldGruppe('Kunde', text('kunde')),
      artListe,
      el('div', { class: 'feldgruppe' }, [
        el('span', { class: 'feld-label', id: 'l-status' }, 'Status'),
        el('div', { class: 'wahlreihe', role: 'group', 'aria-labelledby': 'l-status' }, STATUS.map((st) =>
          wahlPille(STATUS_NAME[st], f.status === st, () => { f.status = st; neu(); }, { fokus: `pf-status-${st}` }))),
        el('div', { class: 'zeile-hinweis' }, STATUS_FEST.includes(f.status)
          ? 'Zählt zur Auslastung und wird eingeplant.'
          : ['anfrage', 'angebot'].includes(f.status) ? 'Zählt noch nicht zur Auslastung.' : 'Wird nicht eingeplant.'),
      ]),
      el('div', { class: 'feldgruppe' }, [
        el('span', { class: 'feld-label', id: 'l-farbe' }, 'Farbe im Plan'),
        el('div', { class: 'farbwahl', role: 'radiogroup', 'aria-labelledby': 'l-farbe' }, FARBEN_WAHL.map((fb, i) => el('button', {
          type: 'button', role: 'radio', class: 'farbpunkt', style: `background:${fb}`, 'aria-checked': String((f.farbe ?? '').toUpperCase() === fb),
          'aria-label': ['Stahlblau', 'Stahlblau hell', 'Stahlblau sehr hell', 'Grau'][i], 'data-fokus': `pf-farbe-${i}`,
          onclick: () => { f.farbe = fb; neu(); },
        }))),
        f.farbe ? null : el('div', { class: 'zeile-hinweis' }, 'Ohne Wahl vergibt die App die nächste freie Farbe.'),
      ]),
    ]),
  ]);

  // ----- Karte Zeitraum und Aufwand
  const summePos = f.positionen.reduce((a, x) => a + (Number(x.sollH) || 0), 0);
  const mitPositionen = f.positionen.length > 0;
  const sollWert = el('span', { class: 'soll-wert zahl' });
  const zeigeSoll = () => {
    const s = mitPositionen ? f.positionen.reduce((a, x) => a + (Number(x.sollH) || 0), 0) : Number(f.schaetzungH) || 0;
    sollWert.textContent = `${zahlText(soll({ schaetzungH: s, puffer: f.puffer }))} h`;
  };
  const schaetzung = el('input', {
    id: 'pf-schaetzung', class: 'feld zahl rechts', type: 'number', min: '0', step: '0.5', inputmode: 'decimal',
    value: mitPositionen ? String(summePos) : String(f.schaetzungH), disabled: mitPositionen,
    title: mitPositionen ? 'Summe der Positionen' : null,
    oninput: () => { f.schaetzungH = schaetzung.value; zeigeSoll(); zeigeSumme(); },
  });
  const pufferWert = el('div', { class: 'stepper-wert zahl' }, `${zahlText(f.puffer)} %`);
  const regler = el('input', {
    id: 'pf-puffer', type: 'range', min: '0', max: '20', step: '0.5', value: String(f.puffer), class: 'regler',
    oninput: () => { f.puffer = Number(regler.value); pufferWert.textContent = `${zahlText(f.puffer)} %`; zeigeSoll(); },
  });
  zeigeSoll();

  const lw = f.art ? lernwert(d, f.art.trim()) : null;
  const empf = lw ? empfohlenerPuffer(lw) : null;

  const karteAufwand = el('section', { class: 'karte', 'aria-labelledby': 'h-pa' }, [
    el('h2', { id: 'h-pa' }, 'Zeitraum und Aufwand'),
    el('div', { class: 'stapel gross' }, [
      el('div', { class: 'feldreihe-drei' }, [
        feldGruppe('Frühester Start', datum('start')),
        feldGruppe('Deadline', datum('deadline')),
        el('div', { class: 'feldgruppe' }, [
          el('span', { class: 'feld-label', id: 'l-prio' }, 'Priorität'),
          el('div', { class: 'umschalter hoch voll', role: 'group', 'aria-labelledby': 'l-prio' }, PRIO.map(([k, n]) =>
            el('button', { type: 'button', 'aria-pressed': String(f.prioritaet === k), 'data-fokus': `pf-prio-${k}`, title: 'Zählt bei gleicher Deadline', onclick: () => { f.prioritaet = k; neu(); } }, n))),
        ]),
      ]),
      el('div', { class: 'feldreihe-schaetzung' }, [
        el('div', { class: 'feldgruppe' }, [el('label', { class: 'feld-label', for: 'pf-schaetzung' }, 'Schätzung'), schaetzung]),
        el('div', { class: 'feldgruppe' }, [
          el('label', { class: 'feld-label', for: 'pf-puffer' }, 'Puffer · 0 bis 20 %'),
          el('div', { class: 'reglerzeile' }, [regler, pufferWert]),
        ]),
      ]),
      mitPositionen ? el('div', { class: 'zeile-hinweis ohne-abstand' }, 'Schätzung = Summe der Positionen') : null,
      el('div', { class: 'soll-kachel' }, [el('span', { class: 'fuellung sekundaer' }, 'Soll = Schätzung + Puffer'), sollWert]),
      lw ? el('div', { class: 'zeile-hinweis ohne-abstand' }, [
        `Lernwert ${f.art}: ${lw.abweichung >= 0 ? '+' : '−'}${Math.abs(Math.round(lw.abweichung * 100))} % aus ${lw.anzahl} Projekten. `,
        empf > f.puffer
          ? el('button', { type: 'button', class: 'textknopf', onclick: () => { f.puffer = empf; neu(); } }, `${zahlText(empf)} % übernehmen`)
          : 'Dein Puffer passt dazu.',
      ]) : null,
    ]),
  ]);

  // ----- Karte Positionen
  const neuePosition = () => {
    const nrs = f.positionen.map((x) => Number(x.nr)).filter(Number.isFinite);
    // Die erste Position übernimmt die bisherige Schätzung, damit nichts verloren geht
    const sollH = f.positionen.length ? 0 : Number(f.schaetzungH) || 0;
    f.positionen.push({ nr: String((nrs.length ? Math.max(...nrs) : 0) + 1), bezeichnung: '', sollH, alt: null });
    neu();
  };
  // Summe der Positionen; bei Projekten aus einem Angebot der Vergleich mit den verkauften Stunden
  // (ProjektForm.dc.html zeigt „x h über Soll“ – hier gegen das Angebot, weil das Soll nach der Regel aus Schritt 4
  // immer der Summe folgt; Nachträge zählen zu den verkauften Stunden. Entscheidung vom 21.11.2026)
  const summeZeile = el('div', { class: 'knopfreihe eng', role: 'status' });
  const herkunftZeile = el('p', { class: 'zeile-hinweis zahl' });
  const zeigeSumme = () => {
    const sum = f.positionen.reduce((a, y) => a + (Number(y.sollH) || 0), 0);
    const t = p ? verkaufteStundenTeile(d, p, f.positionen) : null;
    const ueber = t == null ? 0 : Math.round((sum - t.summe) * 10) / 10;
    summeZeile.replaceChildren(
      el('span', { class: 'zeile-text zahl' }, `Summe ${zahlText(sum)} h`),
      ueber > 0 ? el('span', { class: 'chip gelb' }, `${zahlText(ueber)} h über Angebot`) : '',
    );
    herkunftZeile.hidden = !t;
    if (t) {
      const teile = [`Angebot ${zahlText(t.angebot)}`];
      if (t.nachtrag) teile.push(`Nachträge ${zahlText(t.nachtrag)}`);
      if (t.regie) teile.push(`Regie ${zahlText(t.regie)}`);
      herkunftZeile.textContent = `verkauft ${zahlText(t.summe)} h = ${teile.join(' + ')}`;
    }
  };
  zeigeSumme();
  const kartePositionen = el('section', { class: 'karte', 'aria-labelledby': 'h-pp' }, [
    el('div', { class: 'kartenkopf' }, [
      el('h2', { id: 'h-pp', class: 'fuellung' }, 'Positionen'),
      f.positionen.length ? summeZeile : null,
    ]),
    f.positionen.length
      ? el('div', { class: 'mit-abstand' }, [
          el('div', { class: 'positionsform kopfzeile', 'aria-hidden': 'true' }, [
            el('span', { class: 'feld-label' }, 'Nr.'), el('span', { class: 'feld-label' }, 'Bezeichnung'), el('span', { class: 'feld-label' }, 'Soll h'), el('span', { class: 'feld-label' }, 'Art'), el('span'),
          ]),
          ...f.positionen.map((x, i) => {
            const nr = el('input', { class: 'feld zahl', type: 'text', value: x.nr, 'aria-label': `Nummer Position ${i + 1}`, oninput: () => { x.nr = nr.value.trim(); } });
            const bez = el('input', { class: 'feld', type: 'text', value: x.bezeichnung, 'aria-label': `Bezeichnung Position ${i + 1}`, placeholder: 'z. B. Verkleidung IT', oninput: () => { x.bezeichnung = bez.value; } });
            const h = el('input', {
              class: 'feld zahl', type: 'number', min: '0', step: '0.5', inputmode: 'decimal', value: String(x.sollH), 'aria-label': `Soll-Stunden Position ${i + 1}`,
              oninput: () => {
                x.sollH = h.value;
                const sum = f.positionen.reduce((a, y) => a + (Number(y.sollH) || 0), 0);
                schaetzung.value = String(sum); zeigeSoll(); zeigeSumme();
              },
            });
            // Art für die Nachkalkulation: Auftrag, Nachtrag (vergütet oder nicht), Regie, abgelehnt
            const artWert = x.status === 'abgelehnt' ? 'abgelehnt' : x.typ === 'nachtrag' ? (x.status === 'unverguetet' ? 'nachtrag-frei' : 'nachtrag') : x.typ === 'regie' ? 'regie' : 'auftrag';
            const art = el('select', {
              class: 'feld', 'aria-label': `Art Position ${i + 1}`,
              onchange: () => {
                const [typ, status] = { auftrag: ['auftrag', 'verguetet'], nachtrag: ['nachtrag', 'verguetet'], 'nachtrag-frei': ['nachtrag', 'unverguetet'], regie: ['regie', 'verguetet'], abgelehnt: [x.typ ?? 'auftrag', 'abgelehnt'] }[art.value];
                x.typ = typ; x.status = status;
              },
            }, [['auftrag', 'Auftrag'], ['nachtrag', 'Nachtrag'], ['nachtrag-frei', 'Nachtrag · nicht vergütet'], ['regie', 'Regie'], ['abgelehnt', 'abgelehnt']].map(([v, t]) => {
              const o = el('option', { value: v }, t); if (v === artWert) o.selected = true; return o;
            }));
            return el('div', { class: 'positionsform' }, [nr, bez, h, art, el('button', {
              type: 'button', class: 'kreuz', 'aria-label': `Position ${x.nr || i + 1} entfernen`,
              onclick: () => { f.positionen.splice(i, 1); neu(); },
            }, [kreuzIcon()])]);
          }),
          herkunftZeile,
        ])
      : el('p', { class: 'zeile-hinweis' }, 'Optional. Mit Positionen siehst du Soll-Ist je Position und buchst Zeit darauf.'),
    el('button', { type: 'button', class: 'pille gross gestrichelt mit-abstand', 'data-fokus': 'pf-pos-neu', onclick: neuePosition }, 'Position hinzufügen'),
  ]);

  // ----- Fehler und Knöpfe
  const fehler = f.fehler.length
    ? el('div', { class: 'kachel klein', role: 'alert' }, [
        el('div', { class: 'knopfreihe' }, [el('span', { class: 'chip rot' }, 'Fehlt noch'), el('span', { class: 'zeile-titel' }, 'Bitte prüfen')]),
        el('ul', { class: 'fehlerliste' }, f.fehler.map((x) => el('li', {}, x))),
      ])
    : null;

  // Abbrechen und Speichern stehen in der Kopfzeile (formularKnoepfe), unten nur noch Löschen
  const knoepfe = p ? el('div', { class: 'knopfreihe' }, [el('div', { class: 'fuellung' }), loeschKnopf('Projekt löschen', () => loeschen(p))]) : null;

  return el('div', { class: 'seite' }, [
    el('div', {}, [
      el('a', { class: 'zurueck-link klein-text', href: p ? `#/projekte/${p.id}` : '#/projekte' }, p ? '‹ Projekt' : '‹ Projekte'),
      el('h1', { class: 'mit-abstand-klein' }, p ? p.name : 'Neues Projekt'),
    ]),
    fehler,
    el('div', { class: 'raster-zwei' }, [karteProjekt, karteAufwand, abrechnungKarte(d, f), kartePositionen]),
    knoepfe,
  ]);
}

// ----- Karte Abrechnung (ProjektForm.dc.html): nach Stunden mit Satzwahl als zwei Kacheln, oder Pauschalpreis
function abrechnungKarte(d, f) {
  const kunde = kundeVon(d, { kunde: f.kunde });
  const zahlFeld = (feld, attrs) => {
    const i = el('input', { class: 'feld zahl rechts', type: 'number', min: '0', step: '0.01', inputmode: 'decimal', value: String(f[feld] ?? ''), oninput: () => { f[feld] = i.value; attrs.nachher?.(); }, ...attrs, nachher: null });
    return i;
  };
  const satzKachel = (eigen, inhalt, wert) => el('div', {
    role: 'radio', tabindex: '0', class: 'satzkachel', 'aria-checked': String(f.satzEigen === eigen), 'data-fokus': `pf-satz-${eigen ? 'eigen' : 'kunde'}`,
    onclick: (e) => { if (e.target.tagName === 'INPUT' || f.satzEigen === eigen) return; f.satzEigen = eigen; zustand.neuZeichnen(); },
    onkeydown: (e) => { if ((e.key === ' ' || e.key === 'Enter') && e.target.tagName !== 'INPUT') { e.preventDefault(); f.satzEigen = eigen; zustand.neuZeichnen(); } },
  }, [el('span', { class: 'satzpunkt', 'aria-hidden': 'true' }), el('span', { class: 'fuellung' }, inhalt), wert]);

  let inhalt;
  if (f.abrechnungsart === 'pauschal') {
    const proStunde = el('div', { class: 'zeile-hinweis ohne-abstand zahl' });
    const zeige = () => {
      const sollH = soll({ schaetzungH: f.positionen.length ? f.positionen.reduce((a, x) => a + (Number(x.sollH) || 0), 0) : Number(f.schaetzungH) || 0, puffer: f.puffer });
      const preis = Number(f.pauschalpreis);
      proStunde.textContent = preis > 0 && sollH > 0 ? `Entspricht ${euro(preis / sollH)} je geplanter Stunde.` : 'Die Stunden zählen weiter für die Planung. Die App zeigt dir, was eine Stunde dabei wert war.';
    };
    zeige();
    inhalt = [
      feldGruppe('Pauschalpreis netto', zahlFeld('pauschalpreis', { placeholder: 'z. B. 4800', step: '1', nachher: zeige })),
      proStunde,
    ];
  } else {
    const eigenFeld = zahlFeld('stundensatz', { placeholder: '…', 'aria-label': 'Eigener Stundensatz in €', class: 'feld zahl rechts satzfeld', disabled: !f.satzEigen, 'data-fokus': 'pf-satz-feld' });
    inhalt = [el('div', { class: 'stapel', role: 'radiogroup', 'aria-label': 'Stundensatz' }, [
      satzKachel(false, kunde?.stundensatz ? `Satz des Kunden · ${kunde.name}` : 'Satz des Kunden · noch keiner eingetragen',
        el('span', { class: 'fett zahl' }, kunde?.stundensatz ? `${euro(kunde.stundensatz)}/h` : '–')),
      satzKachel(true, 'Eigener Satz für dieses Projekt', el('span', { class: 'satzeingabe fett zahl' }, [eigenFeld, ' €/h'])),
    ]),
    kunde?.stundensatz ? null : el('div', { class: 'zeile-hinweis ohne-abstand' }, 'Den Satz je Kunde trägst du in den Einstellungen unter Abrechnung ein.')];
  }
  return el('section', { class: 'karte', 'aria-labelledby': 'h-pabr' }, [
    el('h2', { id: 'h-pabr' }, 'Abrechnung'),
    el('div', { class: 'stapel gross' }, [
      el('div', { class: 'umschalter hoch', role: 'group', 'aria-label': 'Abrechnungsart' }, ABRECHNUNGSART.map((a) =>
        el('button', { type: 'button', 'aria-pressed': String(f.abrechnungsart === a.id), 'data-fokus': `pf-abr-${a.id}`, onclick: () => { f.abrechnungsart = a.id; zustand.neuZeichnen(); } }, a.name))),
      ...inhalt,
    ]),
  ]);
}

function pruefen(f) {
  const fehler = [];
  if (!f.name.trim()) fehler.push('Name fehlt.');
  if (f.start && f.deadline && f.deadline < f.start) fehler.push('Die Deadline liegt vor dem Start.');
  const s = Number(f.schaetzungH);
  if (!f.positionen.length && (!Number.isFinite(s) || s < 0)) fehler.push('Die Schätzung ist keine gültige Stundenzahl.');
  const nrs = f.positionen.map((x) => x.nr);
  if (nrs.some((x) => !x)) fehler.push('Jede Position braucht eine Nummer.');
  if (new Set(nrs).size !== nrs.length) fehler.push('Positionsnummern doppelt.');
  if (f.positionen.some((x) => !(Number(x.sollH) >= 0))) fehler.push('Soll-Stunden einer Position sind ungültig.');
  if (f.abrechnungsart === 'stunden' && f.satzEigen && f.stundensatz !== '' && !(Number(f.stundensatz) >= 0)) fehler.push('Der Stundensatz ist keine gültige Zahl.');
  if (f.pauschalpreis !== '' && !(Number(f.pauschalpreis) >= 0)) fehler.push('Der Pauschalpreis ist keine gültige Zahl.');
  return fehler;
}

async function speichern(p) {
  const f = entwurf;
  f.fehler = pruefen(f);
  if (f.fehler.length) { zustand.neuZeichnen(); return; }

  // Weitere Felder (Preis aus dem Angebot, Typ, Status) bleiben erhalten
  const positionen = f.positionen.map(({ alt, ...x }) => ({ ...x, nr: x.nr, bezeichnung: x.bezeichnung.trim(), sollH: Math.round(Number(x.sollH) * 10) / 10 }));
  const schaetzungH = positionen.length ? Math.round(positionen.reduce((a, x) => a + x.sollH, 0) * 10) / 10 : Math.round(Number(f.schaetzungH) * 10) / 10;
  const werte = {
    nr: f.nr.trim(), name: f.name.trim(), kunde: f.kunde.trim(), art: f.art.trim(), status: f.status,
    start: f.start || '', deadline: f.deadline || '', prioritaet: f.prioritaet, schaetzungH, puffer: f.puffer, positionen,
    abrechnungsart: f.abrechnungsart,
    stundensatz: f.abrechnungsart === 'stunden' && f.satzEigen && f.stundensatz !== '' && Number(f.stundensatz) > 0 ? Math.round(Number(f.stundensatz) * 100) / 100 : null,
    pauschalpreis: f.abrechnungsart === 'pauschal' && f.pauschalpreis !== '' ? Math.round(Number(f.pauschalpreis) * 100) / 100 : null,
  };
  const id = p?.id ?? neueId();

  await zustand.aendern((d) => {
    if (p) {
      const alt = d.projekte.find((x) => x.id === p.id);
      // Deadline-Meilenstein mitziehen, wenn er auf der alten Deadline lag
      if (alt.deadline && werte.deadline && alt.deadline !== werte.deadline) {
        d.meilensteine.forEach((m) => { if (m.projektId === p.id && m.typ === 'deadline' && m.datum === alt.deadline) m.datum = werte.deadline; });
      }
      // Umbenannte Positionsnummern in den Zeiteinträgen nachführen
      for (const x of f.positionen) {
        if (x.alt && x.alt !== x.nr) d.zeiteintraege.forEach((z) => { if (z.projektId === p.id && z.positionNr === x.alt) z.positionNr = x.nr; });
      }
      Object.assign(alt, werte, f.farbe ? { farbe: f.farbe } : {});
    } else {
      const fest = d.projekte.filter((x) => STATUS_FEST.includes(x.status)).length;
      d.projekte.push({ id, farbe: f.farbe ?? FARBEN[fest % FARBEN.length], ...werte });
      if (werte.deadline) {
        d.meilensteine.push({ id: neueId(), projektId: id, datum: werte.deadline, titel: 'Abgabe', typ: 'deadline', notiz: '', erledigt: false, erinnerungTage: [7, 2] });
      }
    }
  });
  entwurf = null;
  location.hash = `#/projekte/${id}`;
}

async function loeschen(p) {
  await zustand.sichern('loeschen');
  await zustand.aendern((d) => {
    d.projekte = d.projekte.filter((x) => x.id !== p.id);
    for (const k of ['meilensteine', 'zeiteintraege', 'einplanungen']) d[k] = d[k].filter((x) => x.projektId !== p.id);
    d.vorschlaegeUebernommen = d.vorschlaegeUebernommen.filter((x) => x.projektId !== p.id);
  });
  entwurf = null;
  location.hash = '#/projekte';
}
