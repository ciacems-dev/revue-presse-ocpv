#!/usr/bin/env bash
# Sauvegarde quotidienne des données (à placer dans la crontab du serveur, ex. 30 23 * * *).
set -euo pipefail
cd "$(dirname "$0")/.."
DEST="${1:-../revue-backups}"; mkdir -p "$DEST"
tar czf "$DEST/data-$(date +%Y%m%d).tgz" data
find "$DEST" -name 'data-*.tgz' -mtime +90 -delete
echo "Sauvegarde : $DEST/data-$(date +%Y%m%d).tgz"
