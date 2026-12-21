#!/bin/zsh
# Ablage jeden Werktag um 7:30 und 12:30 automatisch veröffentlichen (Doppelklick, einmalig).
# Zum Ausschalten: Ablage-automatisch-ausschalten.command.
# Beim ersten Lauf fragt macOS evtl., ob das Programm auf Netzlaufwerke zugreifen darf – mit „Erlauben“ bestätigen.

HIER="${0:A:h}"
NAME="de.gerster-cad.ablage"
PLIST="$HOME/Library/LaunchAgents/$NAME.plist"
mkdir -p "$HOME/Library/LaunchAgents" "$HOME/Library/Logs"
zeit() { echo "    <dict><key>Weekday</key><integer>$1</integer><key>Hour</key><integer>$2</integer><key>Minute</key><integer>30</integer></dict>"; }
{
  echo '<?xml version="1.0" encoding="UTF-8"?>'
  echo '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">'
  echo '<plist version="1.0"><dict>'
  echo "  <key>Label</key><string>$NAME</string>"
  echo "  <key>ProgramArguments</key><array><string>/bin/zsh</string><string>$HIER/Ablage-Veroeffentlichen.command</string></array>"
  echo "  <key>EnvironmentVariables</key><dict><key>ABLAGE_LEISE</key><string>1</string></dict>"
  echo "  <key>StandardOutPath</key><string>$HOME/Library/Logs/gcad-ablage.log</string>"
  echo "  <key>StandardErrorPath</key><string>$HOME/Library/Logs/gcad-ablage.log</string>"
  echo '  <key>StartCalendarInterval</key><array>'
  for t in 1 2 3 4 5; do zeit $t 7; zeit $t 12; done
  echo '  </array>'
  echo '</dict></plist>'
} > "$PLIST"
launchctl bootout "gui/$(id -u)/$NAME" 2>/dev/null
launchctl bootstrap "gui/$(id -u)" "$PLIST" && echo "Eingeschaltet: Mo–Fr um 7:30 und 12:30." || echo "Einschalten hat nicht geklappt."
echo; read -k1 "?Taste drücken zum Schließen …"
