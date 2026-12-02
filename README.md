# Revue de presse OCPV — guide de déploiement et de mise à jour

**Version 1.2.3 – 2 décembre 2026**
À l'attention du développeur chargé de l'installation sur le serveur de l'OCPV.

---

## 1. Ce que contient ce paquet

L'application est l'outil « Revue de presse OCPV » utilisé par le Conseiller Technique de la Directrice Générale. Elle fait quatre choses.

1. **Interface web** (`public/index.html`) : consulter les éditions, ajouter ou corriger des fiches, télécharger le PDF.
2. **Recherche automatique** chaque matin (lundi à samedi, 6 h 43, heure d'Abidjan). Claude, via l'API Anthropic, cherche lui-même sur la presse ivoirienne en ligne les articles sur l'OCPV, sa tutelle et le vivrier. Il rédige les fiches et les ajoute à l'édition du jour.
3. **PDF** de chaque édition, archivé sur le serveur. Il peut aussi être envoyé par e-mail.
4. **Aide à la rédaction** : quand le Conseiller colle le texte d'un article qu'il a trouvé, Claude rédige la fiche.

**Circuit de validation.** Chaque édition suit trois étapes :
1. **Brouillon** : elle est créée par la recherche du matin et complétée par le Conseiller. Le PDF porte la mention « PROJET – non validé ».
2. **Validée** : le chargé de communication, M. Jean-Pierre HORO, relit l'édition et clique sur « Valider pour la DG ». Son visa apparaît sur la page de garde.
3. **Transmise** : l'édition est envoyée par e-mail à la DG depuis l'outil, ou marquée comme transmise.

Toute modification d'une édition validée la repasse en brouillon : elle doit alors être revalidée. La recherche automatique ne touche jamais une édition validée ou transmise, et rien n'est envoyé à la DG sans validation.

Règle de fonctionnement : **les fiches ajoutées par le Conseiller ne sont jamais modifiées ni supprimées par la recherche automatique**. Elles portent `origine: "manuel"` dans les données.

```
revue-presse-ocpv/
├── public/index.html          interface (le même fichier fonctionne sur Claude et sur le serveur)
├── public/logo.jpg            logo de l'OCPV (affiché sur la revue et dans le PDF)
├── src/
│   ├── server.js              serveur web + API + planification
│   ├── routine.js             recherche quotidienne et fusion des fiches
│   ├── claude.js              appels à l'API Claude (rédaction, recherche web)
│   ├── store.js               stockage data/revue.json (écriture atomique, sauvegardes)
│   ├── pdf.js                 génération PDF avec Chromium
│   ├── mail.js                envoi du PDF par e-mail (facultatif)
│   ├── connexion.js           page de connexion, sessions par cookie, déconnexion
│   ├── config.js              lecture de la configuration (.env)
│   └── routine-cli.js         lancement manuel de la recherche
├── scripts/
│   ├── update.sh              mise à jour (zip complet ou index.html seul)
│   ├── backup.sh              sauvegarde des données
│   ├── check.js               contrôle d'un index.html avant installation
│   └── import-artifact.js     import des éditions depuis l'artefact Claude
├── deploy/
│   ├── nginx-revue-ocpv.conf  reverse-proxy HTTPS
│   └── revue-ocpv.service     service systemd (option sans Docker)
├── Dockerfile, docker-compose.yml, .env.example
├── data/                      créé au 1er démarrage : revue.json, backups/, pdf/
├── CHANGELOG.md, VERSION
```

---

## 2. Prérequis

| Élément | Détail |
|---|---|
| Serveur | Linux (Ubuntu 22.04/24.04 ou Debian 12 conseillés), 1 vCPU, 2 Go de RAM, 5 Go de disque |
| Logiciels | **Docker + Docker Compose** (méthode A, recommandée) **ou** Node.js 20 + Chromium (méthode B) |
| Réseau sortant | HTTPS vers `api.anthropic.com` (obligatoire). Les postes des utilisateurs doivent aussi pouvoir joindre `cdnjs.cloudflare.com` et `fonts.googleapis.com` (bibliothèques et polices de l'interface). |
| Nom de domaine | ex. `revue.ocpv.ci`, pointé vers le serveur (enregistrement DNS A) |
| Clé API Claude | Créée sur **console.anthropic.com** › *API Keys*, avec un moyen de paiement. La recherche web doit être autorisée dans les paramètres de l'organisation. |

---

## 3. Installation pas à pas — méthode A (Docker, recommandée)

### Étape 1 — Copier le paquet sur le serveur
```bash
scp revue-presse-ocpv-1.2.3.zip admin@serveur:/opt/
ssh admin@serveur
sudo apt install -y unzip rsync      # utilisés aussi par le script de mise à jour
cd /opt && sudo unzip revue-presse-ocpv-1.2.3.zip && cd revue-presse-ocpv
```

### Étape 2 — Configurer
```bash
cp .env.example .env
nano .env
```
Renseigner au minimum :
- `AUTH_USERS` : un compte par personne, au format `identifiant:motdepasse:Nom affiché`, séparés par `;`. Au minimum le Conseiller et le chargé de communication, par exemple :
  `conseiller:MotDePasseLong1:Le Conseiller Technique;jphoro:MotDePasseLong2:Jean-Pierre HORO, Chargé de communication`.
  Le nom affiché est proposé comme visa lors de la validation, et l'identifiant est tracé dans l'historique de l'édition.
- `SESSION_SECRET` : une chaîne aléatoire longue (par exemple `openssl rand -hex 32`) qui signe les sessions de la page de connexion.
- `ANTHROPIC_API_KEY` : la clé API Claude.
- `PUBLIC_URL` : l'adresse finale, par exemple `https://revue.ocpv.ci`.
- *Facultatif (recommandé) :* `SMTP_*` pour les e-mails :
  - `MAIL_VALIDATION_TO` (chargé de communication) reçoit chaque matin le **projet** à valider ;
  - `MAIL_TO` (DG) ne reçoit la revue **qu'après validation**, quand on clique sur « Envoyer à la DG par e-mail ».

Protéger le fichier : `chmod 600 .env`.

### Étape 3 — Construire et démarrer
```bash
docker compose up -d --build
docker compose logs -f        # attendre « Revue de presse OCPV sur le port 8080 », puis Ctrl+C
curl http://127.0.0.1:8080/healthz    # doit répondre {"ok":true,...}
```
Au premier démarrage, `data/revue.json` est créé avec l'édition du 30/11/2026 contenue dans `index.html`.

### Étape 4 — Publier en HTTPS avec Nginx
```bash
sudo apt install -y nginx certbot python3-certbot-nginx
sudo cp deploy/nginx-revue-ocpv.conf /etc/nginx/sites-available/revue-ocpv
sudo sed -i 's/revue.ocpv.ci/VOTRE-DOMAINE/g' /etc/nginx/sites-available/revue-ocpv
sudo ln -s /etc/nginx/sites-available/revue-ocpv /etc/nginx/sites-enabled/
sudo certbot --nginx -d VOTRE-DOMAINE      # obtient le certificat
sudo nginx -t && sudo systemctl reload nginx
```
Le conteneur n'écoute que sur `127.0.0.1:8080` : seul Nginx est exposé sur Internet.

### Étape 5 — Récupérer les éditions déjà faites sur Claude (bascule)
1. Dans l'outil sur Claude, cliquer sur **« Exporter pour le serveur »**. Un fichier `revue-ocpv-export-AAAA-MM-JJ.html` est téléchargé.
2. Copier ce fichier dans `data/` sur le serveur, puis l'importer en mode remplacement : les éditions du serveur aux mêmes dates sont remplacées par celles de Claude, statut et visa de validation compris.
```bash
docker compose exec revue-ocpv node scripts/import-artifact.js /app/data/revue-ocpv-export-AAAA-MM-JJ.html --remplacer
```
Sans `--remplacer`, l'import se contente d'ajouter ce qui manque, sans rien écraser.

### Étape 6 — Tester la recherche automatique une première fois
- **Dans l'interface :** bouton **« Lancer la recherche du jour »**. Compter 2 à 6 minutes ; la page se recharge à la fin.
- **Ou en ligne de commande :** `docker compose exec revue-ocpv npm run routine`
- **Contrôler ensuite :** `docker compose logs --tail 50`, puis vérifier que `data/pdf/Revue_presse_OCPV_<date>.pdf` existe.

### Étape 7 — Programmer les sauvegardes
```bash
sudo crontab -e
# ajouter :
30 23 * * * /opt/revue-presse-ocpv/scripts/backup.sh /var/backups/revue-ocpv
```
L'application garde en plus, dans `data/backups/`, une copie horaire de la version précédente à chaque enregistrement.

### Étape 8 — Désactiver la tâche programmée sur Claude
La recherche est désormais faite par le serveur. Demander à Claude de **désactiver la tâche programmée « Revue de presse OCPV quotidienne »**, pour éviter deux recherches chaque matin.

---

## 4. Installation — méthode B (sans Docker)

```bash
sudo apt install -y chromium fonts-dejavu fonts-liberation fonts-noto-core unzip rsync
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - && sudo apt install -y nodejs
sudo useradd -r -m -d /opt/revue-presse-ocpv revue
sudo unzip revue-presse-ocpv-1.2.3.zip -d /opt && sudo chown -R revue: /opt/revue-presse-ocpv
cd /opt/revue-presse-ocpv && sudo -u revue npm ci --omit=dev
sudo -u revue cp .env.example .env && sudo -u revue nano .env     # cf. étape 2
sudo cp deploy/revue-ocpv.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now revue-ocpv
```
Sous Ubuntu, si `chromium` est installé en snap, indiquer son chemin dans `.env` : `CHROME_PATH=/snap/bin/chromium`. Poursuivre ensuite à l'étape 4 (Nginx).

---

## 5. Utilisation au quotidien (à transmettre au Conseiller)

| Moment | Action |
|---|---|
| 6 h 43 | Recherche automatique ; PDF archivé et, si configuré, envoyé par e-mail |
| Dès 7 h | Ouvrir l'outil, relire l'édition du jour |
| Article manquant | **Modifier** › *Ajouter un article que vous avez trouvé* : coller le texte, puis **Rédiger la fiche avec Claude** (ou **Saisir la fiche moi-même**) |
| Après ajouts | **Actualiser l'essentiel et les recommandations avec Claude**, puis **Enregistrer** |
| Relecture (chargé de communication) | Corriger si besoin, puis **Valider pour la DG** (visa et observation facultative) |
| Remise à la DG | **Envoyer à la DG par e-mail** (si SMTP configuré) ou **Télécharger le PDF**, puis **Marquer comme transmise** |
| Correction après validation | **Rouvrir** (ou toute modification) : l'édition repasse en brouillon et doit être revalidée |

Si l'enregistrement est refusé parce que la revue a été modifiée entre-temps : recharger la page, puis cliquer sur **« Les reprendre »** dans le bandeau. Les ajouts sont conservés dans le navigateur.

---

## 6. Mises à jour de l'application

### Principe
- **Un seul fichier d'interface pour les deux environnements.** Le même `index.html` fonctionne dans l'artefact Claude et sur le serveur. Il détecte le serveur grâce à la balise `<meta name="revue-api">`, que le serveur remplit automatiquement.
- **Comment une évolution arrive.** Quand l'outil évolue dans Claude (nouvelle rubrique, nouvelle mise en page…), Claude fournit, au choix :
  - un **nouvel `index.html`**, si seule l'interface change ;
  - un **nouveau zip** `revue-presse-ocpv-X.Y.Z.zip`, si le serveur change aussi.
- **Où regarder ce qui change.** La version figure dans `VERSION`, dans la balise `<meta name="revue-version">` et dans `CHANGELOG.md`.
- **Ce qui n'est jamais touché par une mise à jour :** le dossier `data/` (éditions, sauvegardes, PDF) et le fichier `.env`.

### Procédure
```bash
cd /opt/revue-presse-ocpv
./scripts/update.sh /chemin/revue-presse-ocpv-1.2.3.zip    # mise à jour complète
# ou
./scripts/update.sh /chemin/index.html                      # interface seule
```
Le script enchaîne quatre opérations :
1. Il sauvegarde l'installation actuelle dans `../revue-backups/avant-maj-<date>.tgz`.
2. Il contrôle le nouveau fichier avec `scripts/check.js` (HTML valide, compatible serveur, JavaScript sans erreur).
3. Il installe les nouveaux fichiers sans toucher à `data/` ni à `.env`.
4. Il reconstruit et redémarre le service.

**Retour arrière :**
```bash
cd /opt && tar xzf revue-backups/avant-maj-<date>.tgz -C revue-presse-ocpv && cd revue-presse-ocpv && docker compose up -d --build
```

### Règles pour toute modification faite par l'équipe
- **Adaptations faites sur le serveur :** les transmettre à Claude (fichiers modifiés ou ajoutés), qui les intègre dans la version de référence. C'est ainsi que la page de connexion du développeur a été reprise en 1.2.3. Une mise à jour ne supprime jamais un fichier ajouté sur le serveur, mais elle remplace les fichiers modifiés qui font partie du paquet.
- **Ne pas modifier `public/index.html` à la main.** Demander l'évolution à Claude, qui garde la version de référence. Sinon, la prochaine mise à jour écrasera vos changements.
- **Format des données :** les ajouts de champs sont libres et rétrocompatibles. Ne jamais renommer ni supprimer les champs existants : `date`, `articles[].origine`, `titre`, `lien`, etc.
- **Réglages courants :** l'heure de la recherche, les modèles et le nombre de recherches se changent dans `.env` (`ROUTINE_CRON`, `CLAUDE_MODEL*`, `WEB_SEARCH_MAX_USES`), puis `docker compose up -d`.

---

## 7. Référence technique

### API interne (toutes protégées par l'authentification, sauf `/healthz`)
| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/data` | Toutes les éditions (en-tête `ETag`) |
| PUT | `/api/data` | Enregistrement ; en-tête `If-Match` obligatoire côté interface. Renvoie `409` si les données ont changé entre-temps |
| POST | `/api/ai` | `{prompt, tier}` → `{text, value}` (rédaction par Claude) ; limité à 10 appels par minute |
| GET | `/api/me` | Utilisateur connecté (visa proposé) et disponibilité de l'e-mail |
| POST | `/api/send/AAAA-MM-JJ` | Envoi du PDF à la DG (`MAIL_TO`) ; refusé (`409`) si l'édition n'est pas validée ; passe l'édition en « transmise » |
| POST / GET | `/api/run` | Lance la recherche du jour / état de la dernière exécution |
| GET | `/api/pdf/AAAA-MM-JJ` | PDF de l'édition |
| GET | `/healthz` | Supervision |

### Recherche web
Elle utilise l'outil serveur `web_search` de l'API Claude (version réglable par `WEB_SEARCH_TOOL`), avec une localisation Côte d'Ivoire / Abidjan. Les reprises `pause_turn` des recherches longues sont gérées automatiquement.

**Coût :** 10 $ US pour 1 000 recherches, plus les tokens consommés. Avec `WEB_SEARCH_MAX_USES=20`, on compte au plus 20 recherches par jour, soit environ 0,20 $ de recherche par jour, plus les tokens. Suivre la consommation dans la console Anthropic et y fixer une **limite de dépense mensuelle**.

### Sécurité
- La clé API reste sur le serveur (fichier `.env`) ; elle n'est jamais envoyée au navigateur.
- L'accès se fait par une page de connexion (session par cookie sécurisé, 12 h ou 30 jours avec « Rester connecté », 8 tentatives au plus par 15 minutes), toujours derrière HTTPS (Nginx). L'authentification HTTP Basic reste acceptée pour les scripts. Chaque personne a son propre compte (`AUTH_USERS`). Chaque édition garde un historique (`journal`) des validations, réouvertures et transmissions, avec l'identifiant de l'auteur.
- Le contenu des fiches est inséré dans la page de manière échappée ; les liens sont limités au protocole `https://`.

### Dépannage
| Symptôme | Cause probable / solution |
|---|---|
| « ANTHROPIC_API_KEY manquante » | Renseigner la clé dans `.env`, puis `docker compose up -d` |
| Erreur 400 sur la recherche | Recherche web désactivée dans la console Anthropic (paramètres de l'organisation) |
| PDF en erreur | Vérifier `CHROME_PATH` et `shm_size` ; consulter `docker compose logs` |
| Aucune fiche ajoutée | Rien de pertinent publié en ligne ce jour-là ; le Conseiller complète à la main |
| Polices différentes dans le PDF | Le serveur n'a pas accès à `fonts.googleapis.com` ; le rendu reste lisible avec les polices de secours |

---

## 8. Limites connues

- La recherche couvre la **presse en ligne** : sites des journaux, agences, portails. Les articles parus **seulement en version papier** ne sont pas détectés ; le Conseiller les ajoute à la main.
- Les résumés sont rédigés par Claude : une **relecture** humaine reste nécessaire avant la remise à la DG.
- L'image Docker n'a pas pu être construite dans l'environnement de préparation. Le code (API, interface, PDF, fusion des fiches) a été testé avec Node 20 et Chromium. Faire l'étape 3 en surveillant les journaux.
