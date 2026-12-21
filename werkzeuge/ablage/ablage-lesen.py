#!/usr/bin/env python3
"""Projekte aus der Ablage für die Kapazitätsplanung lesen.

Liest die Projektordner in <Ablage>/10_Projekte-JJJJ (ab dem Jahr --ab, Standard 2027), auch die
Sammelordner mit eigenem Nummernkreis (z. B. 27-100_Kunde mit 27-101_…), und schreibt ablage.json:

  { "version": 1, "stand": "...", "jahre": [2027],
    "projekte": [{ "nr", "kuerzel", "name", "kunde", "kundenProjektNr", "status", "ordner",
                   "positionen": [{ "nr": "100", "bezeichnung": "Fensterbänke" }] }] }

Angaben aus 00_Projekt/projekt.txt (Steckbrief), sonst aus dem Ordnernamen JJ-NNN_Kunde_Projekt.
Positionen = Ordner NNN_Bezeichnung in 02_Positionen, ohne 000_Allgemein und ohne Vorlagen (beginnen mit _).
Nur lesen: Das Programm ändert nichts in der Ablage. Nur Python 3, keine Zusatzpakete.
Die Datei wird nur neu geschrieben, wenn sich an den Projekten etwas geändert hat.
"""
import argparse
import datetime
import json
import os
import re
import sys
import unicodedata

NR = re.compile(r'^(\d{2})-(\d{3})_(.+)$')
POS = re.compile(r'^(\d{3})_(.+)$')
JAHR = re.compile(r'^10_Projekte-(\d{4})$')


def nfc(s):
    return unicodedata.normalize('NFC', s).strip()


def ordner(pfad):
    try:
        return sorted(n for n in os.listdir(pfad) if not n.startswith('.') and os.path.isdir(os.path.join(pfad, n)))
    except OSError:
        return []


def steckbrief(pfad):
    """Schlüssel: Wert aus 00_Projekt/projekt.txt. Platzhalter aus dem Blanco-Projekt zählen nicht."""
    werte = {}
    try:
        with open(os.path.join(pfad, '00_Projekt', 'projekt.txt'), encoding='utf-8', errors='replace') as f:
            for zeile in f:
                if zeile.startswith('#') or ':' not in zeile:
                    continue
                k, v = zeile.split(':', 1)
                v = nfc(v)
                if v in ('', '–', '-') or v.startswith('(') or 'XXXX' in v or 'JJ-NNN' in v:
                    continue
                werte[nfc(k).lower()] = v
    except OSError:
        pass
    return werte


def kunde_aus(auftraggeber):
    """„Muster GmbH, Stadt – Herr A (HA)“ → „Muster GmbH“"""
    return nfc(re.split(r',|\(| – | - ', auftraggeber, maxsplit=1)[0])


def ist_sammelordner(pfad):
    if os.path.isdir(os.path.join(pfad, '00_Projekt')) or os.path.isdir(os.path.join(pfad, '02_Positionen')):
        return False
    return any(NR.match(nfc(n)) for n in ordner(pfad))


def positionen(pfad):
    liste = []
    for n in ordner(os.path.join(pfad, '02_Positionen')):
        t = POS.match(nfc(n))
        if t and t.group(1) != '000':
            liste.append({'nr': t.group(1), 'bezeichnung': t.group(2).replace('_', ' ')})
    return liste


def projekt(pfad, name, relativ):
    t = NR.match(name)
    nr, rest = f'{t.group(1)}-{t.group(2)}', t.group(3)
    teile = rest.split('_', 1)
    s = steckbrief(pfad)
    status = (s.get('status', 'aktiv').split() or ['aktiv'])[0].lower()
    return {
        'nr': nr,
        'kuerzel': s.get('kuerzel', ''),
        'name': s.get('projektname') or (teile[1].replace('_', ' ') if len(teile) > 1 else teile[0]),
        'kunde': kunde_aus(s['auftraggeber']) if s.get('auftraggeber') else teile[0],
        'kundenProjektNr': s.get('kunden-projektnummer', ''),
        'status': status,
        'ordner': relativ,
        'positionen': positionen(pfad),
    }


def lesen(ablage, ab, auch=()):
    projekte, jahre = [], []
    for j in ordner(ablage):
        tj = JAHR.match(nfc(j))
        if not tj:
            continue
        frueher = int(tj.group(1)) < ab   # ältere Jahre nur mit --auch
        if frueher and not auch:
            continue
        if not frueher:
            jahre.append(int(tj.group(1)))
        jahrpfad = os.path.join(ablage, j)
        for n in ordner(jahrpfad):
            name = nfc(n)
            t = NR.match(name)
            if not t or t.group(3).upper() == 'ALT' or t.group(3).upper().endswith('_ALT'):
                continue
            pfad = os.path.join(jahrpfad, n)
            if ist_sammelordner(pfad):
                for u in ordner(pfad):
                    un = nfc(u)
                    tu = NR.match(un)
                    if tu and (not frueher or f'{tu.group(1)}-{tu.group(2)}' in auch):
                        projekte.append(projekt(os.path.join(pfad, u), un, f'{nfc(j)}/{name}/{un}'))
            elif not frueher or f'{t.group(1)}-{t.group(2)}' in auch:
                projekte.append(projekt(pfad, name, f'{nfc(j)}/{name}'))
    projekte.sort(key=lambda p: p['nr'])
    return jahre, projekte


def main():
    a = argparse.ArgumentParser(description='Projekte aus der Ablage für die Kapazitätsplanung lesen.')
    a.add_argument('--ablage', default='/Volumes/GersterCAD-Projekte')
    a.add_argument('--ab', type=int, default=2027, help='erstes Jahr (Ordner 10_Projekte-JJJJ)')
    a.add_argument('--auch', default='', help='ältere Projekte, die trotzdem dazugehören, z. B. 26-011,26-002')
    a.add_argument('--ausgabe', required=True)
    o = a.parse_args()
    if not os.path.isdir(o.ablage):
        print(f'Die Ablage {o.ablage} ist nicht verbunden.', file=sys.stderr)
        return 2
    jahre, projekte = lesen(o.ablage, o.ab, {x.strip() for x in o.auch.split(',') if x.strip()})
    alt = None
    try:
        with open(o.ausgabe, encoding='utf-8') as f:
            alt = json.load(f)
    except (OSError, ValueError):
        pass
    if alt and alt.get('projekte') == projekte and alt.get('jahre') == jahre:
        print(f'Nichts Neues ({len(projekte)} Projekte).')
        return 0
    daten = {
        'version': 1,
        'stand': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
        'jahre': jahre,
        'projekte': projekte,
    }
    with open(o.ausgabe, 'w', encoding='utf-8') as f:
        json.dump(daten, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print(f'{len(projekte)} Projekte geschrieben.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
