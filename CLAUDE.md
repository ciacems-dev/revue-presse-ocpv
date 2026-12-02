# Contexte du projet — Revue de presse OCPV

> Fichier de passation entre sessions Claude Code (y compris depuis un autre compte).
> À lire en premier, à tenir à jour à la fin de chaque étape (section « État »).
> Échanges avec l'utilisateur en **français**.

## Le projet
Outil interne de **revue de presse quotidienne** de l'OCPV (Office d'aide à la Commercialisation
des Produits Vivriers, Côte d'Ivoire) : chaque matin, recherche d'articles de presse sur l'OCPV,
sa tutelle et le secteur vivrier, rédaction de fiches, validation (visa) par le chargé de
communication, puis PDF pour la Direction Générale.

- **Auteur de l'application** : un tiers (l'« auteur »), qui livre des versions en zip
  (`revue-presse-ocpv-X.Y.Z.zip`) et travaille avec sa propre IA. Il ne connaît pas notre
  serveur. **CIACEMS** (nous) héberge et déploie.
- **Production** : https://presseocpv.egrenier.ci (accès privé, page `/connexion`).
- **Dépôt** : `ciacems-dev/revue-presse-ocpv`, branche `main`.

## Technique
- Node.js 20 + Express (`src/server.js`), sans base de données : tout est dans **un fichier JSON**
  `data/revue.json` (écriture atomique, sauvegardes horaires dans `data/backups`, PDF dans `data/pdf`).
- PDF par Puppeteer + Chromium (`src/pdf.js`) ; interface monopage `public/index.html` ; logo `public/logo.jpg`.
- Recherche quotidienne par l'**API Anthropic** (outil `web_search`), cron `ROUTINE_CRON`
  (`43 6 * * 1-6`, heure d'Abidjan) ; bouton « Lancer la recherche du jour » (`/api/run`).
- Connexion (`src/connexion.js`, écrit par nous puis repris par l'auteur dans sa 1.2.3) :
  comptes `AUTH_USERS` (`identifiant:motdepasse:Nom;…`), cookie HMAC signé (`SESSION_SECRET`),
  12 h ou 30 jours, 8 échecs/IP/15 min ; HTTP Basic accepté pour les scripts ; `/api/*` → 401 JSON.
  Le bouton « Se déconnecter » est injecté par le serveur avant le **dernier** `</body>` d'`index.html`.
- API : `/api/data` (GET, PUT avec `If-Match` ETag), `/api/pdf/:date`, `/api/run`, `/api/me`, `/healthz` (version).
- Import des exports de l'auteur : `node scripts/import-artifact.js fichier.html [--remplacer]`
  (ou PUT `/api/data` en conservant l'ETag).

## Infrastructure
| Élément | Valeur |
|---|---|
| VPS | `46.202.170.218` (le même que le site DSITD mds-dsi.org) |
| Panneau Dokploy | https://panel.mds-dsi.org (Dokploy v0.31.6) |
| Projet Dokploy | « Revue de presse OCPV » (`projectId` `FDRB0FENgvO3scC5Y3PE9`) |
| Application | `revue-ocpv` (`applicationId` `E50iybDALsIa6PXCiYFxU`), source **Drop** (zip), build Dockerfile, volume `revue-ocpv-data` → `/app/data` |
| Sauvegarde | service Compose `sauvegarde-gdrive` (`composeId` `EI6-ratQRxoPy_KsUgAF0`) : rclone, archive quotidienne de `revue-ocpv-data` vers Google Drive (`deploy/sauvegarde-gdrive.*`) |

- **API Dokploy** : `curl -H "x-api-key: <clé>" https://panel.mds-dsi.org/api/<route>`.
  Dans l'environnement cloud d'origine, la clé était un *network secret* injecté par le proxy
  (`x-api-key: proxy-injected`). **Sur un autre compte, ce secret n'existe pas** : demander à
  l'utilisateur de créer une clé dans Dokploy (Settings → Profile → API) et de l'enregistrer
  comme network secret de son environnement (en-tête `x-api-key`, hôte `panel.mds-dsi.org`).
  Ne jamais la demander dans le chat.
- Déployer : `git archive --format=zip -o revue.zip HEAD` puis
  `POST /api/application.dropDeployment` (multipart `applicationId`, `zip=@revue.zip`) ;
  vérifier `/healthz`. Pousser sur GitHub ne déploie **rien** (source Drop).
- Lire un fichier du conteneur : `docker.getContainersByAppNameMatch` puis `docker.readContainerFile`
  (contenu en base64).
- Ne pas toucher aux autres projets Dokploy du VPS (DSITD, `ECAB_MDS_DSITD`, routeurs `cpvoman.net`).

## Règles impératives
1. **Secrets** : ne jamais demander, afficher ni committer un mot de passe, une clé ou un jeton.
   L'utilisateur les colle lui-même dans Dokploy (onglet Environment) ; mots de passe des comptes
   visibles uniquement dans `AUTH_USERS` sur Dokploy.
2. **Versions de l'auteur** : ne **jamais** lancer `scripts/update.sh` ni déposer son zip tel quel.
   Comparer (`diff -rq`), lire chaque différence, reprendre ses fichiers en conservant les nôtres
   (`CLAUDE.md`, `DEPLOIEMENT-DOKPLOY.md`, `deploy/sauvegarde-gdrive.*`), vérifier `installer(app, express)`
   et l'insertion avant le dernier `</body>`, puis tester. Procédure détaillée : `DEPLOIEMENT-DOKPLOY.md`.
3. **Tester l'affichage réel**, pas seulement la présence d'un élément : en local, connexion,
   rendu de la revue **sans erreur JavaScript** (Playwright, `pageerror`), déconnexion, PDF.
   (Leçon : une injection avant le premier `</body>` a déjà cassé toute l'interface.)
4. Ne pas écraser les données de production : un import `--remplacer` seulement avec l'accord de l'utilisateur.
5. Messages de commit en français.

### Tester en local
```bash
npm ci
PORT=8099 DATA_DIR=/tmp/rpdata ROUTINE_ENABLED=false AUTH_USERS="test:Essai-2026:Testeur" \
  CHROME_PATH=/chemin/vers/chrome node src/server.js
node scripts/check.js
```

## État (02/12/2026)
- [x] Déploiement Dokploy, domaine HTTPS, page de connexion, logos.
- [x] **Version 1.2.3** de l'auteur installée et vérifiée (connexion intégrée, correctif `</body>`,
      import `--remplacer`, outil « Exporter pour le serveur »).
- [x] Export de l'auteur importé : 30/11 brouillon (10 articles), 01/12 validée (2), 02/12 validée (1, visa J.-P. HORO).
- [x] Service de sauvegarde Google Drive déployé (journaux : « jeton Google Drive absent » tant que le jeton manque).
- [ ] **`ANTHROPIC_API_KEY`** vide : l'utilisateur doit créer une clé (console.anthropic.com, facturation
      à l'usage séparée de l'abonnement claude.ai, estimation 13–26 $/mois, prévoir une limite de dépense)
      et la coller dans Dokploy → `revue-ocpv` → Environment, puis Deploy.
- [ ] Ensuite : essai « Lancer la recherche du jour » sur le serveur, rapporter le résultat à l'auteur
      pour qu'il **désactive sa tâche du matin côté Claude** (sinon double recherche).
- [ ] **Jeton Google Drive** : `rclone authorize "drive" "eyJzY29wZSI6ImRyaXZlLmZpbGUifQ=="` sur un poste
      de l'utilisateur, coller le jeton dans `sauvegarde-gdrive` → Environment → `RCLONE_CONFIG_GDRIVE_TOKEN`,
      Deploy, puis vérifier « OK : envoyée dans Google Drive » dans les journaux.
- [ ] Facultatif : SMTP (envoi des PDF par e-mail) ; `WEB_SEARCH_TOOL` pourrait passer à
      `web_search_20260209` (variante récente) — à proposer à l'auteur plutôt qu'à modifier ici.
