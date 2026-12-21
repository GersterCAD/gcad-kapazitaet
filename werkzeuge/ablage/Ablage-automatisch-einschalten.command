#!/bin/zsh
# Ablage jeden Werktag um 7:30 und 12:30 automatisch veröffentlichen (Doppelklick, einmalig).
# Zum Ausschalten: Ablage-automatisch-ausschalten.command. Protokoll: ~/Library/Logs/gcad-ablage.log
# Beim ersten Lauf fragt macOS evtl., ob das Programm auf Netzlaufwerke zugreifen darf – mit „Erlauben“ bestätigen.

HIER="${0:A:h}"
NAME="de.gerster-cad.ablage"
# Kopie auf den Mac, damit es auch läuft, wenn das NAS beim Start noch nicht da ist
ZIEL="$HOME/Library/Application Support/gcad-ablage"
mkdir -p "$ZIEL"
cp "$HIER/ablage-lesen.py" "$HIER/Ablage-Veroeffentlichen.command" "$ZIEL/" || { echo "Kopieren hat nicht geklappt."; read -k1 "?Taste drücken …"; exit 1; }
chmod +x "$ZIEL/Ablage-Veroeffentlichen.command"
PLIST="$HOME/Library/LaunchAgents/$NAME.plist"
mkdir -p "$HOME/Library/LaunchAgents" "$HOME/Library/Logs"
zeit() { echo "    <dict><key>Weekday</key><integer>$1</integer><key>Hour</key><integer>$2</integer><key>Minute</key><integer>30</integer></dict>"; }
{
  echo '<?xml version="1.0" encoding="UTF-8"?>'
  echo '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">'
  echo '<plist version="1.0"><dict>'
  echo "  <key>Label</key><string>$NAME</string>"
  echo "  <key>ProgramArguments</key><array><string>/bin/zsh</string><string>$ZIEL/Ablage-Veroeffentlichen.command</string></array>"
  echo "  <key>EnvironmentVariables</key><dict><key>ABLAGE_LEISE</key><string>1</string></dict>"
  echo "  <key>StandardOutPath</key><string>$HOME/Library/Logs/gcad-ablage.log</string>"
  echo "  <key>StandardErrorPath</key><string>$HOME/Library/Logs/gcad-ablage.log</string>"
  echo '  <key>StartCalendarInterval</key><array>'
  for t in 1 2 3 4 5; do zeit $t 7; zeit $t 12; done
  echo '  </array>'
  echo '</dict></plist>'
} > "$PLIST"
launchctl bootout "gui/$(id -u)/$NAME" 2>/dev/null
launchctl bootstrap "gui/$(id -u)" "$PLIST" && echo "Eingeschaltet: Mo–Fr um 7:30 und 12:30. Ist der Mac zu der Zeit aus, läuft es beim nächsten Aufwachen." || echo "Einschalten hat nicht geklappt."
echo "Nach einer Änderung am Programm diese Datei einfach noch mal starten."
echo; read -k1 "?Taste drücken zum Schließen …"
