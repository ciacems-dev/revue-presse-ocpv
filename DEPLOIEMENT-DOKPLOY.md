# Déploiement sur le VPS (Dokploy)

| Élément | Valeur |
|---|---|
| Adresse | https://presseocpv.egrenier.ci (HTTPS Let's Encrypt, accès par identifiant) |
| Serveur | VPS `46.202.170.218`, panneau https://panel.mds-dsi.org |
| Projet Dokploy | **Revue de presse OCPV** → application **revue-ocpv** (`applicationId` `E50iybDALsIa6PXCiYFxU`) |
| Source | **Drop** : dépôt du zip de l'application (construit avec le `Dockerfile`) |
| Données | volume Docker `revue-ocpv-data` monté sur `/app/data` (éditions, sauvegardes, PDF) — conservé à chaque mise à jour |
| Configuration | onglet **Environment** de l'application (équivalent du `.env`) |

## Connexion
Page de connexion : https://presseocpv.egrenier.ci/connexion (version 1.2.1, `src/connexion.js`).
Les comptes sont ceux de `AUTH_USERS`. **Attention** : une future version fournie par l'équipe OCPV
(zip) écrasera `src/server.js`, `src/connexion.js` et `public/index.html` ; demander que ces
adaptations 1.2.1 soient reprises dans leur version de référence, ou les réappliquer.

## Réglages à faire dans Dokploy (onglet Environment)
- `ANTHROPIC_API_KEY` : clé de l'API Claude de l'OCPV (console.anthropic.com), avec recherche web autorisée et limite de dépense.
- `AUTH_USERS` : comptes `identifiant:motdepasse:Nom affiché` séparés par `;` (deux comptes créés avec des mots de passe aléatoires : `conseiller`, `jphoro`).
- `SMTP_*` : facultatif, pour l'envoi des PDF par e-mail.
Après modification : bouton **Deploy** (ou **Reload**).

## Mettre à jour l'application (nouveau zip fourni)
1. Dokploy → Revue de presse OCPV → revue-ocpv → onglet **General**, source **Drop**.
2. Déposer le nouveau zip (contenu à la racine : `Dockerfile`, `src/`, `public/`…), puis **Deploy**.
Les données (`/app/data`) et l'Environment ne sont pas touchés.

Ce dépôt sert d'archive des versions déployées.
