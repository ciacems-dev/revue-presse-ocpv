# Historique des versions — Revue de presse OCPV

Format : `MAJEURE.MINEURE.CORRECTIF`. Une version mineure n'impose aucune migration des données.

## Adaptations CIACEMS (presseocpv.egrenier.ci) — à conserver lors des mises à jour
- `src/connexion.js` (nouveau) : page de connexion `/connexion` avec le logo (`public/logo.jpg`), session par cookie signé (12 h, ou 30 jours avec « Rester connecté »), 8 échecs maximum par IP sur 15 min, bouton « Se déconnecter » ajouté dans la barre par le serveur. Les comptes restent ceux de `AUTH_USERS` ; l'en-tête HTTP Basic reste accepté pour les scripts. Variable facultative `SESSION_SECRET`.
- `src/server.js` : l'authentification HTTP Basic d'origine est remplacée par `installer(app, express)` de `connexion.js` ; l'injection du bouton de déconnexion se fait au moment de servir `index.html` (le fichier lui-même n'est pas modifié).
- Déploiement par Dokploy (dépôt du zip), sans `scripts/update.sh` : son `rsync --delete` supprimerait ces adaptations.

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
