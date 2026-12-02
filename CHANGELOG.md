# Historique des versions — Revue de presse OCPV

Format : `MAJEURE.MINEURE.CORRECTIF`. Une version mineure n'impose aucune migration des données.

## Déploiement presseocpv.egrenier.ci (CIACEMS)
- Déployé par Dokploy (dépôt du zip) ; fichiers propres au serveur, à conserver : `DEPLOIEMENT-DOKPLOY.md`, `deploy/sauvegarde-gdrive.*` (sauvegarde quotidienne vers Google Drive).

## 1.2.3 — 02/12/2026
- Intégration des adaptations du développeur OCPV : page de connexion dédiée et sessions par cookie (`src/connexion.js`), « Rester connecté 30 jours », limite de 8 tentatives par 15 minutes, bouton « Se déconnecter », HTTP Basic conservé pour les scripts.
- Correctif : le bouton « Se déconnecter » est inséré avant le dernier `</body>` (l'insertion avant le premier cassait le code de l'interface 1.2.1).
- Interface : plus de balise fermante écrite en clair dans le code ; `check.js` refuse désormais ce cas.
- `update.sh` : ne supprime plus les fichiers ajoutés sur le serveur.
- `.env.example` : variable `SESSION_SECRET`.

## 1.2.2 — 02/12/2026
- Outil Claude : bouton « Exporter pour le serveur » (fichier des éditions à importer).
- `scripts/import-artifact.js` : option `--remplacer` pour la bascule (l'édition exportée remplace celle du serveur, statut et visa compris).

## 1.2.1 — 02/12/2026
- Logo de l'OCPV en tête de la page de garde et de chaque section (fichier `public/logo.jpg`, servi à côté d'index.html).
- Enregistrement depuis l'outil : le fichier publié ne contient plus que les éléments de l'outil (suppression de l'habillage technique ajouté en double par la plateforme Claude).
- PDF serveur : page temporaire générée dans `public/` pour que le logo soit inclus.

## 1.2.0 — 01/12/2026
- Circuit de validation : Brouillon → Validée (visa du chargé de communication) → Transmise à la DG.
- Mention « PROJET – non validé » sur l'outil et le PDF tant que l'édition n'est pas validée ; visa et date de validation sur la page de garde.
- Toute modification d'une édition validée annule la validation ; bouton « Rouvrir ».
- Historique par édition (`journal`) : validation, réouverture, transmission.
- Serveur : comptes multiples (`AUTH_USERS`), `/api/me`, `/api/send/:date` (envoi à la DG réservé aux éditions validées), e-mail du matin adressé au valideur (`MAIL_VALIDATION_TO`) et non plus à la DG.
- La recherche automatique ne modifie jamais une édition validée ou transmise.
- Nouveau champ `meta.validateur` (visa proposé par défaut).

## 1.1.0 — 30/11/2026
- Première version déployable sur serveur (Node.js 20, Docker).
- Interface unique compatible artefact Claude et serveur (balise `revue-api`).
- Recherche quotidienne automatique par Claude (outil web_search), planifiée lundi–samedi 6 h 43.
- Ajout manuel d'articles par le Conseiller (rédaction assistée ou saisie libre) ; fiches protégées (`origine: "manuel"`).
- Actualisation de « L'essentiel » et des recommandations par Claude.
- PDF généré par Chromium côté serveur, archivé dans `data/pdf/`, envoi facultatif par e-mail.
- Enregistrement avec contrôle de version (ETag / 409), sauvegardes automatiques.

## 1.0.0 — 30/11/2026
- Artefact Claude initial : édition du 30/11/2026 issue du panorama « Veilleur des médias ».
