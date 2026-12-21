#!/bin/zsh
# Automatisches Veröffentlichen der Ablage ausschalten (Doppelklick).
NAME="de.gerster-cad.ablage"
launchctl bootout "gui/$(id -u)/$NAME" 2>/dev/null
rm -f "$HOME/Library/LaunchAgents/$NAME.plist"
echo "Ausgeschaltet."
echo; read -k1 "?Taste drücken zum Schließen …"
