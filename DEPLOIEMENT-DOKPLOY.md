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
Page de connexion : https://presseocpv.egrenier.ci/connexion (`src/connexion.js`). Comptes : `AUTH_USERS`.

## Intégrer une nouvelle version livrée par l'auteur (zip)
Depuis la 1.2.3, la page de connexion (`src/connexion.js`) fait partie de la version de référence de l'auteur.
`scripts/update.sh` ne sert pas ici (pas de serveur avec dépôt local : Dokploy reconstruit l'image depuis un zip).
1. Comparer leur zip avec ce dépôt (`diff -rq`) et lire chaque différence.
2. Reprendre leurs fichiers en **conservant** ceux propres au serveur, absents de leur zip :
   `DEPLOIEMENT-DOKPLOY.md`, `deploy/sauvegarde-gdrive.*`.
3. Vérifier que `src/server.js` appelle toujours `installer(app, express)` et insère le bouton avant le **dernier** `</body>`.
4. `node scripts/check.js`, test local (connexion, affichage de la revue sans erreur JS, PDF), commit,
   `git archive --format=zip -o revue.zip HEAD`, puis dépôt dans Dokploy (application `revue-ocpv` → Deploy → Drop).
   Les données (volume `revue-ocpv-data`) ne sont pas touchées.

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

## Sauvegarde quotidienne vers Google Drive
- Service Dokploy **sauvegarde-gdrive** (projet « Revue de presse OCPV », `composeId` `EI6-ratQRxoPy_KsUgAF0`),
  compose brut : `deploy/sauvegarde-gdrive.compose.yml` (script lisible : `deploy/sauvegarde-gdrive.sh`).
- Image `rclone/rclone:1.68.2` ; volume `revue-ocpv-data` monté **en lecture seule** sur `/data`.
- Chaque jour à 02:15 UTC (= heure d'Abidjan) et à chaque démarrage : archive `revue-ocpv-AAAA-MM-JJ-HHMM.tgz`
  envoyée dans Google Drive › « Sauvegardes Revue de presse OCPV » ; archives de plus de 90 jours supprimées.
- Accès Google limité à `drive.file` : rclone ne voit que les fichiers qu'il a lui-même créés.
- Environment : `RCLONE_CONFIG_GDRIVE_TOKEN` (jeton obtenu avec
  `rclone authorize "drive" "eyJzY29wZSI6ImRyaXZlLmZpbGUifQ=="` sur un poste avec navigateur),
  `GDRIVE_DOSSIER`, `CONSERVATION_JOURS`, `HEURE_UTC`.
- Contrôle : Dokploy › sauvegarde-gdrive › Logs (ligne « OK : envoyée dans Google Drive »).
- Restauration : télécharger l'archive, la décompresser, puis remettre `revue.json` dans le volume
  (Dokploy › Docker › Volumes › revue-ocpv-data, ou conteneur de l'application) et redémarrer l'application.
