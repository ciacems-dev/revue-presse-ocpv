#!/usr/bin/env bash
# Mise à jour de l'application à partir d'un nouveau paquet (zip) ou d'un nouveau index.html.
# Usage :
#   ./scripts/update.sh revue-presse-ocpv-1.2.0.zip   -> mise à jour complète (serveur + interface)
#   ./scripts/update.sh index.html                     -> mise à jour de l'interface seule
# Les données (dossier data/) et la configuration (.env) ne sont JAMAIS modifiées.
set -euo pipefail
cd "$(dirname "$0")/.."
SRC="${1:?Indiquer le fichier .zip ou index.html à installer}"
STAMP=$(date +%Y%m%d-%H%M%S)
check() {  # contrôle avec Node local, ou dans un conteneur Node si Node n'est pas installé
  if command -v node >/dev/null; then node scripts/check.js "$1"
  else docker run --rm -v "$PWD":/w -v "$(cd "$(dirname "$1")" && pwd)":/src -w /w node:20-slim node scripts/check.js "/src/$(basename "$1")"; fi
}

echo "1/4 Sauvegarde des données et de la version actuelle…"
mkdir -p ../revue-backups
tar czf "../revue-backups/avant-maj-$STAMP.tgz" --exclude=node_modules --exclude='data/pdf' .

echo "2/4 Installation des nouveaux fichiers…"
case "$SRC" in
  *.zip)
    TMP=$(mktemp -d); unzip -q "$SRC" -d "$TMP"
    NEW=$(find "$TMP" -maxdepth 2 -name package.json -printf '%h\n' | head -1)
    # sans --delete : un fichier ajouté sur le serveur n'est jamais supprimé par une mise à jour
    rsync -a --exclude data --exclude .env --exclude node_modules "$NEW"/ ./
    rm -rf "$TMP" ;;
  *.html)
    check "$SRC"
    cp "$SRC" public/index.html ;;
  *) echo "Fichier non reconnu : $SRC"; exit 1 ;;
esac

echo "3/4 Contrôle…"
check public/index.html

echo "4/4 Redémarrage…"
if command -v docker >/dev/null && [ -f docker-compose.yml ] && docker compose ps -q revue-ocpv >/dev/null 2>&1; then
  docker compose up -d --build
else
  npm ci --omit=dev && sudo systemctl restart revue-ocpv
fi
echo "Mise à jour terminée : version $(cat VERSION). Retour arrière possible avec ../revue-backups/avant-maj-$STAMP.tgz"
