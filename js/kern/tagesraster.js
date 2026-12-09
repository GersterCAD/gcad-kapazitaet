// Stundenraster der Kalender-Woche (Index B, Kalender.dc.html): was eine Uhrzeit hat, steht im Raster.
// Ohne Oberfläche: liefert nur Minuten, Spanne und Spuren. Geplante Projekte haben keine Uhrzeit und stehen nicht hier.

/** "HH:MM" → Minuten seit Mitternacht ("24:00" = 1440), sonst null */
export function minuten(text) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(text ?? '').trim());
  if (!m) return null;
  const v = Number(m[1]) * 60 + Number(m[2]);
  return v >= 0 && v <= 1440 && Number(m[2]) < 60 ? v : null;
}

/** Minuten → "HH:MM" */
export function uhrText(min) {
  const h = Math.floor(min / 60), m = Math.round(min - h * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Stundenspanne der Woche: mindestens 07–18 Uhr wie im Entwurf, weiter, wenn ein Eintrag früher beginnt oder später endet.
 * eintraege: [{ von, bis }] in Minuten. Ergebnis in ganzen Stunden { ab, bis } (bis exklusiv, z. B. 7 und 19 = Zeilen 07 … 18).
 */
export function rasterSpanne(eintraege, { ab = 7, bis = 19 } = {}) {
  let a = ab * 60, b = bis * 60;
  for (const e of eintraege) {
    if (e.bis <= e.von) continue;
    a = Math.min(a, e.von);
    b = Math.max(b, e.bis);
  }
  return { ab: Math.floor(a / 60), bis: Math.min(24, Math.ceil(b / 60)) };
}

/**
 * Überschneidende Einträge eines Tages nebeneinander: jeder bekommt { spur, spuren }.
 * Einträge, die sich überschneiden (auch über Dritte), bilden eine Gruppe; innerhalb der Gruppe die erste freie Spur.
 * Gibt eine neue, nach Beginn sortierte Liste zurück.
 */
export function spuren(eintraege) {
  const liste = eintraege
    .filter((e) => e.bis > e.von)
    .map((e) => ({ ...e }))
    .sort((x, y) => x.von - y.von || y.bis - x.bis);
  let gruppe = [], ende = -1, enden = [];
  const abschliessen = () => { for (const e of gruppe) e.spuren = enden.length; gruppe = []; enden = []; };
  for (const e of liste) {
    if (e.von >= ende) { abschliessen(); ende = -1; }
    let s = enden.findIndex((x) => x <= e.von);
    if (s < 0) { s = enden.length; enden.push(e.bis); } else enden[s] = e.bis;
    e.spur = s;
    gruppe.push(e);
    ende = Math.max(ende, e.bis);
  }
  abschliessen();
  return liste;
}
