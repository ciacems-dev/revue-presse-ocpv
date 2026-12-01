# Historique des versions — Revue de presse OCPV

Format : `MAJEURE.MINEURE.CORRECTIF`. Une version mineure n'impose aucune migration des données.

## 1.2.1 — 01/12/2026 (adaptation CIACEMS pour presseocpv.egrenier.ci)
- Page de connexion dédiée (`/connexion`) aux couleurs de la revue, avec le logo OCPV, à la place de la fenêtre d'authentification du navigateur. Session par cookie signé (12 h, ou 30 jours avec « Rester connecté »), limite de 8 échecs par adresse IP sur 15 minutes, bouton « Se déconnecter » dans la barre d'outils. Les comptes restent ceux de `AUTH_USERS` ; l'en-tête HTTP Basic reste accepté pour les scripts.
- Logo OCPV dans l'en-tête de chaque page de la revue (écran et PDF), intégré à `index.html`.
- Nouveau fichier `src/connexion.js` ; `src/server.js` l'utilise. Variable facultative `SESSION_SECRET`.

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
