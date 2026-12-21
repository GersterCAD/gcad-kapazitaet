#!/bin/zsh
# Projekte aus der Ablage für die Kapazitätsplanung veröffentlichen (Doppelklick).
#
# Liest die Projektordner ab 2027 in /Volumes/GersterCAD-Projekte (nur lesen) und legt ablage.json
# ins private Daten-Repo. Die App schlägt neue Projekte dann unter Projekte → „Neu aus der Ablage“ vor.
#
# WARUM HIER: Die GitHub-Zugangsdaten liegen im Schlüsselbund dieses Macs.
# EISERNE REGELN: Vorher wird immer geholt (pull). Geschoben wird NUR ablage.json. Nie mit Gewalt (kein Force).

HIER="${0:A:h}"
ABLAGE="/Volumes/GersterCAD-Projekte"
REPO="$HOME/gcad-daten/gcad-kapazitaet-daten"
# Ältere Projekte, die trotzdem mitlaufen sollen (Komma dazwischen)
AUCH="26-011,26-012,26-013,26-014"
ENDE() { [[ -t 0 && -z "$ABLAGE_LEISE" ]] && { echo; read -k1 "?Taste drücken zum Schließen …"; }; exit $1; }

echo "Projekte aus der Ablage veröffentlichen"
echo
[[ -d "$ABLAGE" ]] || { echo "Die Ablage ist nicht verbunden ($ABLAGE). Bitte im Finder verbinden und noch mal starten."; ENDE 1; }
cd "$REPO" 2>/dev/null || { echo "Das Daten-Repo fehlt: $REPO"; ENDE 1; }

git pull --rebase --autostash --quiet || { echo "Holen von GitHub hat nicht geklappt. Nichts geändert."; ENDE 1; }
/usr/bin/python3 -I "$HIER/ablage-lesen.py" --ablage "$ABLAGE" --auch "$AUCH" --ausgabe "$REPO/ablage.json" || { echo "Lesen der Ablage hat nicht geklappt."; ENDE 1; }

if git diff --quiet -- ablage.json && git ls-files --error-unmatch ablage.json >/dev/null 2>&1; then
  echo "Auf GitHub ist schon alles aktuell."
  ENDE 0
fi
git add ablage.json
git commit --quiet -m "Ablage abgeglichen" -- ablage.json || { echo "Speichern hat nicht geklappt."; ENDE 1; }
git push --quiet || { echo "Hochladen hat nicht geklappt. Beim nächsten Start wird es noch mal versucht."; ENDE 1; }
echo "Fertig. Die App zeigt neue Projekte unter Projekte → „Neu aus der Ablage“."
ENDE 0
