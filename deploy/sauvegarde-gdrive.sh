#!/bin/sh
# Sauvegarde quotidienne de /data (volume revue-ocpv-data, monté en lecture seule) vers Google Drive avec rclone.
# Variables : RCLONE_CONFIG_GDRIVE_TOKEN (obligatoire), GDRIVE_DOSSIER, CONSERVATION_JOURS, HEURE_UTC (HH:MM).
DEST="${GDRIVE_DOSSIER:-Sauvegardes Revue de presse OCPV}"
JOURS="${CONSERVATION_JOURS:-90}"
HEURE="${HEURE_UTC:-02:15}"
journal() { echo "[sauvegarde] $(date -u '+%Y-%m-%d %H:%M') $*"; }

sauver() {
  F="/tmp/revue-ocpv-$(date -u +%Y-%m-%d-%H%M).tgz"
  if ! tar czf "$F" -C /data .; then journal "ÉCHEC : impossible de lire /data"; return 1; fi
  journal "archive prête : $(basename "$F") ($(du -k "$F" | cut -f1) Ko, $(tar tzf "$F" | grep -vc '/$') fichiers)"
  if [ -z "${RCLONE_CONFIG_GDRIVE_TOKEN:-}" ]; then
    journal "jeton Google Drive absent (RCLONE_CONFIG_GDRIVE_TOKEN) : archive non envoyée"
  elif rclone copy "$F" "gdrive:$DEST" --log-level ERROR; then
    journal "OK : envoyée dans Google Drive › $DEST"
    rclone delete "gdrive:$DEST" --min-age "${JOURS}d" --include "revue-ocpv-*.tgz" --log-level ERROR \
      && journal "archives de plus de $JOURS jours supprimées"
  else
    journal "ÉCHEC de l'envoi vers Google Drive (jeton expiré ou révoqué ?)"
  fi
  rm -f "$F"
}

journal "démarrage : sauvegarde chaque jour à $HEURE UTC (= heure d'Abidjan), conservation $JOURS jours"
sauver
CIBLE=$(( $(echo "$HEURE" | cut -d: -f1 | sed 's/^0//') * 3600 + $(echo "$HEURE" | cut -d: -f2 | sed 's/^0//') * 60 ))
while true; do
  MAINTENANT=$(( $(date -u +%s) % 86400 ))
  ATTENTE=$(( (CIBLE - MAINTENANT + 86400) % 86400 ))
  [ "$ATTENTE" -lt 60 ] && ATTENTE=$(( ATTENTE + 86400 ))
  sleep "$ATTENTE"
  sauver
done
