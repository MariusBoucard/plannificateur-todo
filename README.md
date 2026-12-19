# Plannificateur

Dashboard personnel mono-utilisateur présenté comme un **tableau de liège** : on y épingle des post-its et des listes incrémentales (disciplines, progressions, tâches longues). Le tout est servi comme un site web, avec toutes les données persistées dans un unique fichier JSON sur le serveur.

---

## ⚠️ Projet vibecodé

Ce projet est **vibecodé** : il a été conçu et développé par une IA (assistant de code), à partir d'une spécification écrite (`doc/specification-projet.md`), par itérations successives guidées en langage naturel — le fameux *vibe coding*.

Concrètement :

- le code n'a pas été écrit ligne par ligne par un développeur humain ;
- il a été **relu, corrigé et vérifié** au fil de l'eau (build, tests manuels dans un navigateur réel, tests de l'API, passe de sécurité), mais il ne doit pas être considéré comme audité professionnellement ;
- il est fourni **sans garantie** : pas de support, pas d'engagement de maintenance, pas de licence explicite ;
- si tu comptes l'héberger ailleurs qu'en local ou y stocker des données importantes, **relis le code** et fais tes propres sauvegardes.

C'est un projet personnel fonctionnel, pas un produit.

---

## Fonctionnalités

- **Tableau infini (3000 × 2000 px)** avec déplacement, redimensionnement, mise au premier plan, pan et zoom (Ctrl + molette ou pincement tactile, 25 %–200 %), bouton « Ajuster », position de vue mémorisée dans le navigateur.
- **Post-its** : titre, description, échéance, image, couleur/rotation réaliste, punaise.
- **Listes incrémentales** : éléments cochables, ajout rapide, description et échéance optionnelles par élément, réordonnancement par poignée, champs d'éléments affichables/masquables sans perte de données.
- **Catalogue** : création par glisser-déposer sur le tableau ou par simple clic (au toucher : un appui sur une tuile crée le widget au centre de la vue).
- **Panneau des widgets masqués** : restaurer un widget à sa position d'origine ou le supprimer définitivement.
- **Menus contextuels**, modales d'édition, confirmations avant suppression (clic droit sur desktop, appui long sur tactile).
- **Mobile** : en-tête compact en icônes, catalogue et panneau des masqués en tiroirs, modales en feuille basse, cibles tactiles agrandies ; appui long sur un widget pour l'armer au déplacement (relâcher sans bouger ouvre le menu), appui long sur un élément de liste pour son menu, pincement à deux doigts pour zoomer, glisser le fond pour le déplacer, barre de zoom − / % / +.
- **Authentification** mono-compte : à la première visite, si aucun fichier de données n'existe, l'application propose la création du compte ; ensuite, connexion uniquement.
- **Images** : upload (JPEG, PNG, WebP, GIF, 5 Mo max), remplacement, suppression automatique des fichiers devenus inutiles.
- **UI réaliste** : liège, papier, punaises, police manuscrite Caveat + Inter, animations discrètes.

---

## Stack

| Couche | Technologie |
|---|---|
| Front | Vue 3 (`<script setup lang="ts">`), TypeScript, Vite |
| État / routage | Pinia, Vue Router |
| Style | Tailwind CSS v4 (CSS-first `@theme`) + CSS custom |
| Back | Express 4 + TypeScript (tsx en dev, tsc en prod) |
| Validation | Zod |
| Auth | bcryptjs (coût 12) + JWT HS256 en cookie httpOnly |
| Upload | multer (stockage disque) |
| Persistance | un fichier JSON écrit de façon atomique |

Node.js **≥ 20** requis. Le projet est développé et testé sous Windows, mais reste portable.

---

## Arborescence

```
plannificateur/
├─ client/                  # application Vue (racine Vite)
│  ├─ src/
│  │  ├─ api/               # client fetch + endpoints typés
│  │  ├─ components/        # widgets, canvas, modales, panneaux…
│  │  ├─ lib/               # dates, viewport, drag/resize, helpers UI
│  │  ├─ router/
│  │  ├─ stores/            # auth, board (optimiste + rollback), toasts
│  │  ├─ styles/main.css
│  │  └─ views/             # LoginView, DashboardView
│  └─ vite.config.ts        # proxy /api et /uploads → 127.0.0.1:3000
├─ server/
│  └─ src/
│     ├─ auth/              # JWT, cookie, middleware
│     ├─ routes/            # auth, widgets, uploads
│     ├─ config.ts          # PORT, HOST, DATA_DIR, TRUST_PROXY
│     ├─ db.ts              # chargement, écritures atomiques sérialisées
│     ├─ schemas.ts         # schémas Zod + clamp du layout
│     └─ index.ts           # bootstrap Express + en-têtes de sécurité
├─ shared/types.ts          # types partagés client/serveur
├─ .env.example             # modèle de configuration (copier en .env, non versionné)
├─ Dockerfile               # image backend (serveur + front compilés + deps de prod)
├─ .dockerignore
├─ docker-compose.yml       # backend en conteneur, variables depuis .env (PORT/HOST_PORT/HOST)
├─ data/                    # créé au premier lancement (ignoré par git)
│  ├─ dashboard.json
│  └─ uploads/
├─ doc/specification-projet.md
└─ package.json             # workspaces npm
```

---

## Démarrage

```bash
npm install
```

### Développement

```bash
npm run dev
```

- Front Vite : http://localhost:5173 (proxy vers l'API)
- API Express : http://127.0.0.1:3000

### Production

```bash
npm run build
npm start
```

- Application complète (front compilé + API) : **http://localhost:3000**
- Le serveur n'écoute par défaut que sur la boucle locale (`127.0.0.1`).

**Premier lancement** : aucune donnée n'existe → l'écran d'inscription s'affiche. Crée ton compte (identifiant 3–40 caractères `[A-Za-z0-9._-]`, mot de passe ≥ 8 caractères). Il n'y a **pas de récupération de mot de passe** : en cas d'oubli, il faut supprimer `data/` (après sauvegarde) et recréer un compte.

---

## Configuration

La configuration se fait dans un fichier **`.env` à la racine du projet** (non versionné, ignoré par Git). Copier le modèle fourni :

```bash
cp .env.example .env
```

Toutes les variables sont optionnelles :

| Variable | Défaut | Rôle |
|---|---|---|
| `PORT` | `3000` | Port d'écoute du serveur (et port interne du conteneur Docker) |
| `HOST_PORT` | = `PORT` | Port publié sur l'hôte par `docker-compose.yml` (permet d'exposer un autre port, ex. `8081`) |
| `HOST` | `127.0.0.1` | Interface d'écoute. `0.0.0.0` pour exposer sur le réseau (avec Docker : adresse de publication sur l'hôte) |
| `DATA_DIR` | `<racine>/data` | Dossier des données (JSON + uploads). Relatif à la racine ou absolu |
| `NODE_ENV` | — | `production` active les en-têtes CSP de l'API/`uploads` et sert `client/dist` si présent (inutile pour le front si nginx le sert directement) |
| `TRUST_PROXY` | désactivé | `1` uniquement derrière un reverse proxy maîtrisé (HTTPS) |

Le fichier `.env` est lu au démarrage du serveur par `server/src/config.ts`. Les variables déjà présentes dans l'environnement du processus (pm2, systemd, ligne de commande) restent prioritaires et ne sont pas écrasées. En développement, le proxy Vite lit également `PORT` depuis ce même fichier.

Exemple de `.env` pour la production derrière nginx (voir `.env.example`) :

```dotenv
NODE_ENV=production
PORT=3000
HOST=127.0.0.1
DATA_DIR=/var/lib/plannificateur
TRUST_PROXY=1
```

Pour un démarrage ponctuel, les variables peuvent aussi être passées directement en ligne de commande :

```bash
PORT=8080 DATA_DIR=/var/lib/plannificateur npm start
```

---

## Déploiement en production (nginx + backend)

Architecture cible :

```
Navigateur
   ├─ /            → nginx (hôte) → /var/www/html/plannificateur (front Vite compilé)
   ├─ /assets/*    → nginx (hôte) → fichiers statiques
   ├─ /api/*       → nginx → 127.0.0.1:3000 (backend)
   └─ /uploads/*   → nginx → 127.0.0.1:3000 (backend)
```

Le front est construit **en local** (`npm run build`), puis copié dans `/var/www/html/plannification` (ou `/var/www/html/plannificateur` selon `root` dans nginx) si nginx hôte sert les fichiers statiques. Avec NPM, le front compilé est déjà dans l'image du backend et NPM proxifie tout vers Express. Le backend écoute uniquement sur l'adresse/port configurés, jamais exposé directement au public :

- **Option A (recommandée)** : dans un conteneur Docker via `docker-compose.yml`, déployé par `scp` ;
- **Option B** : directement sur l'hôte avec pm2, sans Docker.

Pour un **nginx hôte** (Option A avec front statique ou Option B), la configuration nginx est la même. Avec **Nginx Proxy Manager**, c'est différent : voir A.6 (NPM proxifie tout vers le backend qui sert lui-même le front et l'API).

`.env` de production attendu à la racine du projet (`/opt/plannificateur/.env`) :

```dotenv
NODE_ENV=production
PORT=3000
# HOST_PORT=8081   # optionnel : autre port exposé sur l'hôte
HOST=127.0.0.1
DATA_DIR=/var/lib/plannificateur
TRUST_PROXY=1
```

> En **Option A**, `.env` est lu deux fois par Docker Compose : pour l'interpolation du `docker-compose.yml` (`HOST`, `HOST_PORT`, `PORT`, `DATA_DIR`) et comme `env_file` pour injecter les variables dans le conteneur. Le conteneur écoute en interne sur `0.0.0.0:${PORT}` (`HOST` y est forcé à `0.0.0.0`), et le port `PORT`/`HOST_PORT` n'est publié que sur `${HOST}` côté hôte. `NODE_ENV` et `TRUST_PROXY` restent lus depuis `.env`.

### Canevas nginx (commun aux deux options)

Fichier `/etc/nginx/snippets/plannificateur-security-headers.conf` :

```nginx
add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'" always;
add_header X-Content-Type-Options nosniff always;
add_header X-Frame-Options DENY always;
add_header Referrer-Policy no-referrer always;
# À décommenter seulement après avoir vérifié que le HTTPS fonctionne :
# add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
```

Fichier `/etc/nginx/sites-available/plannificateur` :

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name plannificateur.example.com;

    # Une fois le HTTPS en place, rediriger tout le HTTP :
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    listen [::]:443 ssl;
    # Sur nginx >= 1.25.1, ajouter : http2 on;
    server_name plannificateur.example.com;

    ssl_certificate     /etc/letsencrypt/live/plannificateur.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/plannificateur.example.com/privkey.pem;

    # Les uploads sont limités à 5 Mo côté application : garder une marge.
    client_max_body_size 6m;

    # Front Vite compilé (copié dans /var/www/html/plannificateur)
    root  /var/www/html/plannificateur;
    index index.html;

    # Fichiers hashés de Vite : cache long.
    location /assets/ {
        try_files $uri =404;
        expires 1y;
        include snippets/plannificateur-security-headers.conf;
    }

    # SPA Vue Router (createWebHistory) : fallback vers index.html.
    location / {
        try_files $uri $uri/ /index.html;
        expires -1;
        include snippets/plannificateur-security-headers.conf;
    }

    # API Express. Attention : pas de slash final après :3000,
    # sinon nginx retire le préfixe /api/ avant de transmettre.
    location /api/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host              $host;
        proxy_set_header X-Real-IP         $remote_addr;
        proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host  $host;
        proxy_read_timeout 60s;
    }

    # Images servies par Express (avec sa CSP sandbox dédiée).
    location /uploads/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host              $host;
        proxy_set_header X-Real-IP         $remote_addr;
        proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host  $host;
        proxy_read_timeout 60s;
    }
}
```

Activation :

```bash
sudo ln -sf /etc/nginx/sites-available/plannificateur /etc/nginx/sites-enabled/plannificateur
sudo nginx -t
sudo systemctl reload nginx
```

Si le certificat n'existe pas encore : fais d'abord pointer le DNS du domaine vers le serveur, commence par un bloc HTTP simple (sans `return 301`, sans les lignes `ssl_*`), puis `sudo certbot --nginx -d plannificateur.example.com` — certbot ajoute le TLS et la redirection. Vérifie ensuite que la config correspond au canevas ci-dessus.

Pare-feu : n'ouvrir que le web, **pas** le port 3000.

```bash
sudo ufw allow 'Nginx Full'
```

L'application doit être servie **à la racine du domaine** (`https://plannificateur.example.com/`), car le build Vite utilise `base: '/'` et les appels sont des chemins absolus `/api/...` et `/uploads/...`. Un déploiement dans un sous-chemin `/plannificateur/` nécessiterait d'adapter `base` dans Vite et la configuration nginx.

Points d'attention nginx :

- **`proxy_pass http://127.0.0.1:3000;` sans slash final** : avec un slash, nginx retirerait le préfixe `/api/` et les routes Express casseraient.
- **Fallback SPA** : `try_files $uri $uri/ /index.html;` est nécessaire pour que `/login` ou un rafraîchissement de page ne renvoie pas une 404.
- **En-têtes de sécurité** : le snippet s'applique au front statique ; Express émet déjà les siens (CSP, `nosniff`, etc.) pour `/api/` et `/uploads/` — ne pas les dupliquer dans les blocs `proxy_pass` pour éviter deux en-têtes CSP sur la même réponse.
- **Uploads** : une erreur `413` signifie que `client_max_body_size` est trop bas.
- **502 Bad Gateway** : backend arrêté ou mauvais port (`docker compose logs` en Option A, `pm2 logs` en Option B).

---

## Option A — Backend Docker + déploiement par scp (recommandé)

Le dépôt contient déjà `Dockerfile`, `.dockerignore` et `docker-compose.yml`. L'image contient le serveur compilé (`server/dist`), ses dépendances de production (`dotenv`, Express, etc.) et le front compilé (`client/dist`) — pas Vite ni TypeScript. Deux façons de l'exposer :

- **nginx hôte** : nginx sert le front statique depuis `/var/www/html/plannificateur` et proxifie `/api/` + `/uploads/` vers le conteneur (méthode décrite en A.1 à A.5) ;
- **Nginx Proxy Manager (NPM)** : NPM proxifie tout le domaine vers le conteneur Express, qui sert alors lui-même le front + l'API + `/uploads/` (voir A.6).

### A.1 Préparation du serveur (une seule fois)

```bash
# Nginx (et rsync si utile pour d'autres copains), Docker + plugin compose déjà installés
sudo apt update
sudo apt install -y nginx rsync

sudo mkdir -p /opt/plannificateur /var/lib/plannificateur /var/www/html/plannificateur

# Le conteneur tourne avec l'utilisateur node (uid/gid 1000) : DATA_DIR doit lui appartenir
sudo chown -R 1000:1000 /var/lib/plannificateur
```

Créer une seule fois `/opt/plannificateur/.env` sur le serveur (jamais envoyé par scp, conservé à chaque déploiement) :

```bash
cd /opt/plannificateur
sudo tee .env >/dev/null <<'EOF'
NODE_ENV=production
PORT=3000
# HOST_PORT=8081
HOST=127.0.0.1
DATA_DIR=/var/lib/plannificateur
TRUST_PROXY=1
EOF
sudo chmod 600 .env
```

Variables configurables dans `.env` pour Docker Compose :

| Variable | Défaut compose | Effet |
|---|---|---|
| `NODE_ENV` | passe par `env_file` | Mettre `production` |
| `TRUST_PROXY` | passe par `env_file` | Mettre `1` derrière nginx |
| `HOST` | `127.0.0.1` | Adresse d'écoute **sur l'hôte** (le conteneur écoute toujours `0.0.0.0` en interne) |
| `PORT` | `3000` | Port d'écoute **dans le conteneur** |
| `HOST_PORT` | identique à `PORT` | Port publié **sur l'hôte** |
| `DATA_DIR` | `/var/lib/plannificateur` | Chemin absolu, monté au même chemin hôte/conteneur |

Configurer ensuite nginx avec le canevas commun ci-dessus.

**Exposer le backend sur un autre port** (par exemple `8081` au lieu de `3000` sur l'hôte) :

```bash
cd /opt/plannificateur
sudo sed -i 's/^# HOST_PORT=.*/HOST_PORT=8081/' .env
sudo docker compose up -d --force-recreate backend
# Adapter les deux proxy_pass nginx vers http://127.0.0.1:8081 puis :
sudo nginx -t && sudo systemctl reload nginx
curl -s http://127.0.0.1:8081/api/auth/status
```

### A.2 Build local et préparation de l'archive

Sur la machine de développement (Node ≥ 20) :

```bash
# À la racine du projet
npm ci
npm run build

# Vérifier que les deux builds existent
ls client/dist/index.html server/dist/server/src/index.js
```

Créer une archive minimale à envoyer (ni `node_modules`, ni `.git`, ni `.env`, ni source inutile) :

```bash
tar -czf /tmp/plannificateur-deploy.tar.gz \
  Dockerfile .dockerignore docker-compose.yml \
  package.json package-lock.json .env.example \
  server/package.json server/dist \
  client/dist
```

> Les commandes `tar` et `scp` fonctionnent aussi sous Windows 10+ (PowerShell avec `tar.exe`, ou Git Bash/WSL).

Envoyer l'archive sur le serveur :

```bash
scp /tmp/plannificateur-deploy.tar.gz <user>@<host>:/tmp/
```

### A.3 Déploiement sur le serveur

```bash
ssh <user>@<host>

# Dossier applicatif (conserve .env et les fichiers non présents dans l'archive)
sudo mkdir -p /opt/plannificateur /var/www/html/plannificateur /var/lib/plannificateur

# Remplacer uniquement les builds (évite les anciens fichiers résiduels)
sudo rm -rf /opt/plannificateur/server/dist /opt/plannificateur/client/dist
sudo tar -xzf /tmp/plannificateur-deploy.tar.gz -C /opt/plannificateur --no-same-owner

# Front statique pour nginx
sudo find /var/www/html/plannificateur -mindepth 1 -delete
sudo cp -a /opt/plannificateur/client/dist/. /var/www/html/plannificateur/
sudo chown -R root:www-data /var/www/html/plannificateur
sudo find /var/www/html/plannificateur -type d -exec chmod 755 {} \;
sudo find /var/www/html/plannificateur -type f -exec chmod 644 {} \;

# Construire l'image et démarrer / mettre à jour le conteneur
cd /opt/plannificateur
sudo docker compose up -d --build
```

> Si `.env` a été créé après un premier démarrage ou modifié ensuite : `sudo docker compose up -d --force-recreate backend` pour que le conteneur relise l'environnement.

Vérifications :

```bash
sudo docker compose ps
sudo docker compose logs --tail=100 backend

# Backend local (doit répondre {"registered":false} ou {"registered":true})
curl -s http://127.0.0.1:3000/api/auth/status

# Front et SPA via nginx
curl -I https://plannificateur.example.com/
curl -I https://plannificateur.example.com/login
```

Nettoyer l'archive temporaire :

```bash
rm -f /tmp/plannificateur-deploy.tar.gz
```

### A.4 Mise à jour

Sur la machine de développement : refaire A.2 (`npm ci`, `npm run build`, archive, `scp`).
Puis sur le serveur : sauvegarder les données et rejouer A.3 :

```bash
sudo tar czf /var/backups/plannificateur-$(date +%F).tar.gz -C /var/lib plannificateur

sudo rm -rf /opt/plannificateur/server/dist /opt/plannificateur/client/dist
sudo tar -xzf /tmp/plannificateur-deploy.tar.gz -C /opt/plannificateur --no-same-owner
sudo find /var/www/html/plannificateur -mindepth 1 -delete
sudo cp -a /opt/plannificateur/client/dist/. /var/www/html/plannificateur/
sudo chown -R root:www-data /var/www/html/plannificateur
sudo find /var/www/html/plannificateur -type d -exec chmod 755 {} \;
sudo find /var/www/html/plannificateur -type f -exec chmod 644 {} \;
cd /opt/plannificateur
sudo docker compose up -d --build
```

Le `.env` et `/var/lib/plannificateur` ne sont pas touchés. Recharger nginx uniquement si sa configuration ou le snippet a changé : `sudo nginx -t && sudo systemctl reload nginx`.

### A.5 Points d'attention Docker

- **Une seule instance** : ne pas passer à `replicas > 1` ni lancer deux conteneurs sur le même `DATA_DIR`. L'état est tenu en mémoire et écrit dans un seul fichier JSON.
- **Volume de données** : le dossier `${DATA_DIR}` (par défaut `/var/lib/plannificateur`) est bind-monté sur l'hôte au même chemin. Le fichier JSON est donc bien écrit directement sur le filesystem de l'hôte dans `${DATA_DIR}/dashboard.json`, avec les images dans `${DATA_DIR}/uploads/`. Le dossier doit être accessible en écriture par l'uid/gid `1000` (`node` dans `node:22-alpine`).
- **Ne pas binder `dashboard.json` seul** : le serveur écrit le JSON de façon atomique via un fichier temporaire puis `rename()` (voir `server/src/db.ts`). Si `dashboard.json` est lui-même un bind mount de fichier, le `rename` sur cette cible échoue (`EBUSY`) et les écritures cassent ; de plus `uploads/` ne persisterait pas. C'est le **dossier** `${DATA_DIR}` qu'il faut binder, comme dans `docker-compose.yml`. Pour changer d'emplacement, mettre un chemin absolu différent dans `DATA_DIR` (ex. `/srv/plannificateur-data`), créer ce dossier sur l'hôte et lui donner les droits `1000:1000`.
- **Port** : le conteneur écoute sur `0.0.0.0:${PORT}` en interne, et Docker publie `${HOST}:${HOST_PORT}:${PORT}` sur l'hôte. Par défaut : `127.0.0.1:3000:3000`, donc nginx garde `proxy_pass http://127.0.0.1:3000`. Pour un autre port hôte, définir `HOST_PORT=8081` dans `.env` et mettre à jour les deux `proxy_pass` nginx vers `http://127.0.0.1:8081`. Pour changer aussi le port interne, modifier `PORT` (et `HOST_PORT` en conséquence).
- **Conflit de port** : si un ancien processus pm2 écoute déjà sur `3000`, l'arrêter avant `docker compose up`.
- **`TRUST_PROXY=1`** reste obligatoire dans `.env` derrière nginx (cookie `Secure` et vraie IP cliente pour le rate-limit).
- **Migration depuis pm2** : arrêter et supprimer l'ancien process (`pm2 delete plannificateur && pm2 save`), copier éventuellement les données de `/opt/plannificateur/data` vers `/var/lib/plannificateur`, puis `sudo chown -R 1000:1000 /var/lib/plannificateur` avant de démarrer le conteneur.
- **Serveur sans accès internet / autre architecture** : alternative possible en construisant l'image en local (`docker build --platform linux/amd64 -t plannificateur-backend:latest .`), puis `docker save plannificateur-backend:latest | gzip > plannificateur-backend.tar.gz`, `scp`, et sur le serveur `gunzip -c plannificateur-backend.tar.gz | sudo docker load`.

### A.6 Variante Nginx Proxy Manager (NPM)

Si NPM tourne déjà en conteneur et occupe les ports 80/443, c'est **lui** qui reçoit le trafic web : le nginx hôte et `/etc/nginx/sites-available/plannificateur` ne sont pas utilisés. Il faut alors créer un **Proxy Host** dans l'interface NPM pour le domaine de Plannificateur, et laisser Express servir le front (déjà inclus dans l'image via `client/dist`).

1. Dans `/opt/plannificateur/.env`, publier le backend sur une adresse joignable par le conteneur NPM :

```dotenv
NODE_ENV=production
TRUST_PROXY=1
PORT=3000
HOST=192.168.1.39      # IP LAN du Raspberry Pi (ou 0.0.0.0)
HOST_PORT=3037         # port hôte utilisé par NPM ; adapter si besoin
DATA_DIR=/var/lib/plannificateur
```

> Si NPM est configuré en `network_mode: host`, `HOST=127.0.0.1` suffit. Sinon, NPM (réseau bridge) doit joindre l'hôte par son IP LAN. Pour éviter d'exposer le port sur le LAN, l'alternative est d'attacher le service `backend` au réseau Docker de NPM et de pointer NPM vers `plannificateur-backend:3000`.

2. Redéployer / redémarrer :

```bash
cd /opt/plannificateur
sudo docker compose up -d --build --force-recreate backend
curl -s http://192.168.1.39:3037/api/auth/status
```

3. Dans NPM → **Hosts → Proxy Hosts → Add Proxy Host** :

- **Domain Names** : `plannificafion.duckdns.org`
- **Scheme** : `http`
- **Forward Hostname / IP** : `192.168.1.39`
- **Forward Port** : `3037` (ou `3000` si réseau Docker partagé avec le conteneur `plannificateur-backend`)
- **Block Common Exploits** : activé
- **Websockets Support** : inutile
- Onglet **SSL** : *Request a new SSL Certificate*, activer **Force SSL** (et éventuellement HSTS). Le challenge Let's Encrypt est géré par NPM : ne pas lancer `certbot --standalone` sur l'hôte, qui échouerait car NPM occupe déjà le port 80.

NPM transmet `X-Forwarded-Proto` / `X-Forwarded-For` ; `TRUST_PROXY=1` dans `.env` est donc indispensable pour le cookie `Secure` et le rate-limit par IP réelle. Dans ce mode, ne pas garder/activer le bloc nginx hôte Plannificateur sur les mêmes ports 80/443, et la copie vers `/var/www/html/plannificateur` n'est pas nécessaire.

---

## Option B — Sans Docker : nginx + pm2 (Linux)

Méthode équivalente sans conteneur : nginx sert le front statique depuis `/var/www/html/plannificateur` (canevas commun ci-dessus) et proxifie `/api/` + `/uploads/` vers Express sur `127.0.0.1:3000`, lancé par pm2.

### B.1 Préparation

```bash
# Node.js >= 20, nginx, rsync et pm2
sudo apt update
sudo apt install -y nginx rsync
sudo npm install -g pm2

# Utilisateur système dédié + dossiers persistants + racine web statique
sudo adduser --system --group --home /opt/plannificateur plannificateur
sudo mkdir -p /opt/plannificateur /var/lib/plannificateur /var/www/html/plannificateur
sudo chown -R plannificateur:plannificateur /opt/plannificateur /var/lib/plannificateur

# Récupération du code (en tant que plannificateur)
sudo -u plannificateur git clone <url-du-depot> /opt/plannificateur
cd /opt/plannificateur
sudo -u plannificateur cp .env.example .env
# Éditer /opt/plannificateur/.env (au minimum DATA_DIR, HOST, TRUST_PROXY, NODE_ENV)
sudo chown plannificateur:plannificateur .env
sudo chmod 600 .env
sudo -u plannificateur npm ci
sudo -u plannificateur npm run build

# Déploiement du front compilé vers /var/www/html/plannificateur
sudo rsync -a --delete /opt/plannificateur/client/dist/ /var/www/html/plannificateur/
sudo chown -R root:www-data /var/www/html/plannificateur
sudo find /var/www/html/plannificateur -type d -exec chmod 755 {} \;
sudo find /var/www/html/plannificateur -type f -exec chmod 644 {} \;

# Optionnel : ne garder que les dépendances d'exécution
# (pm2 lance node directement, cross-env n'est donc pas nécessaire)
sudo -u plannificateur npm prune --omit=dev
```

> `npm prune --omit=dev` supprime Vite, TypeScript, etc. Avant chaque future mise à jour, relance `npm ci` puis `npm run build`.

### B.2 `ecosystem.config.cjs`

À placer à la racine du projet (`/opt/plannificateur/ecosystem.config.cjs`) :

```js
// ecosystem.config.cjs
// Les variables (NODE_ENV, HOST, PORT, TRUST_PROXY, DATA_DIR) sont lues
// dans le fichier .env à la racine du projet par le serveur au démarrage.
module.exports = {
  apps: [
    {
      name: 'plannificateur',
      script: 'server/dist/server/src/index.js',
      cwd: __dirname,
      instances: 1,          // IMPÉRATIF : jamais en mode cluster
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '300M',
    },
  ],
}
```

Pourquoi `instances: 1` : l'état du tableau est tenu en mémoire et écrit dans un seul fichier JSON. Plusieurs processus écriraient chacun leur version et corrompraient les données. pm2 ne doit **jamais** être passé en `cluster`.

Pourquoi pas de bloc `env` ici : toute la configuration est centralisée dans `.env`. Si besoin, un bloc `env` ou des variables d'environnement système restent prioritaires sur `.env`.

### B.3 Commandes pm2

> Lance pm2 avec **le même utilisateur que celui qui possède le code** (ici `plannificateur`) : `sudo -iu plannificateur`. Sinon le démon pm2 et les journaux appartiendront à root, et les droits sur `DATA_DIR` ne correspondront plus.

```bash
cd /opt/plannificateur

pm2 start ecosystem.config.cjs      # démarrage
pm2 status                          # état
pm2 logs plannificateur --lines 100 # journaux
pm2 reload plannificateur           # après un nouveau build (sans coupure)
pm2 restart plannificateur          # redémarrage simple (relit aussi .env)
pm2 stop plannificateur
pm2 delete plannificateur
pm2 monit                           # monitoring temps réel

pm2 save                            # mémorise la liste des process
pm2 startup                         # génère le service systemd…
# …puis exécuter la commande sudo affichée par pm2
```

Vérifier que le serveur a bien démarré :

```bash
curl -s http://127.0.0.1:3000/api/auth/status
# {"registered":false} (ou true si un compte existe)
```

### B.4 Points d'attention pm2

- **`TRUST_PROXY=1` est indispensable** dans `.env` derrière nginx : sans lui, Express ne voit pas `X-Forwarded-Proto` (le cookie de session ne serait pas marqué `Secure`) et toutes les requêtes semblent venir de `127.0.0.1` (le throttle de connexion devient global au lieu d'être par IP).
- **`NODE_ENV=production`** doit être défini dans `.env` lorsque tu lances avec pm2 (pm2 appelle `node` directement, sans le script `npm start` qui force `NODE_ENV=production`), sinon l'API et `/uploads` n'émettent pas leurs en-têtes de sécurité/CSP.
- **`.env`** doit rester lisible uniquement par l'utilisateur pm2 (`chmod 600`, propriétaire `plannificateur`). Il est ignoré par Git et conservé lors des `git pull`.
- **`DATA_DIR`** (idéalement un chemin absolu, ex. `/var/lib/plannificateur`) doit être accessible en écriture par l'utilisateur pm2. C'est le seul dossier à sauvegarder. Un chemin relatif est résolu par rapport à la racine du projet.
- **`npm prune --omit=dev`** conserve `dotenv` (dépendance de production du serveur), indispensable pour lire `.env` au démarrage.
- **Front statique** : nginx lit `/var/www/html/plannificateur` en tant que `www-data`. Après chaque build, recopie `client/dist/` et vérifie les droits de lecture ; ne donne pas l'écriture à `www-data`.

### B.5 Mise à jour (pm2)

```bash
cd /opt/plannificateur
sudo tar czf /var/backups/plannificateur-$(date +%F).tar.gz -C /var/lib plannificateur
sudo -u plannificateur git pull
sudo -u plannificateur npm ci
sudo -u plannificateur npm run build

# Mettre à jour le front statique servi par nginx
sudo rsync -a --delete /opt/plannificateur/client/dist/ /var/www/html/plannificateur/
sudo chown -R root:www-data /var/www/html/plannificateur
sudo find /var/www/html/plannificateur -type d -exec chmod 755 {} \;
sudo find /var/www/html/plannificateur -type f -exec chmod 644 {} \;

# Optionnel : ne garder que les dépendances d'exécution
# sudo -u plannificateur npm prune --omit=dev

pm2 restart plannificateur
```

> Le fichier `.env` n'étant pas versionné, `git pull` ne le modifie pas. Pense à comparer avec `.env.example` si de nouvelles variables sont ajoutées. Recharger nginx uniquement si sa configuration ou le snippet a changé : `sudo nginx -t && sudo systemctl reload nginx`.

---

## Données et sauvegarde

- Tout est stocké dans `data/dashboard.json` (lisible et éditable à la main) et `data/uploads/`. En déploiement Docker, le dossier `DATA_DIR` (par défaut `/var/lib/plannificateur`) est bind-monté depuis l'hôte : le JSON est donc physiquement sur le filesystem de l'hôte dans `${DATA_DIR}/dashboard.json`, avec `${DATA_DIR}/uploads/`. Le dossier entier doit être bind-monté (pas le fichier `dashboard.json` seul, à cause du `rename` atomique et des uploads).
- Le fichier contient `schemaVersion`, le compte (`username`, hash bcrypt, secret JWT, date de création) et les widgets.
- Les écritures sont **sérialisées** et **atomiques** (fichier temporaire unique → `fsync` → `rename`) : le JSON n'est jamais partiellement écrit.
- Fichier présent mais invalide, ou `schemaVersion` inconnue → le serveur **refuse de démarrer** avec un message explicite ; il ne réinitialise jamais les données silencieusement.
- **Sauvegarde** : copie simplement le dossier `data/` (serveur arrêté de préférence). C'est aussi ce qu'il faut restaurer en cas de problème.
- Les images ne sont référencées dans le JSON que par leur nom de fichier. Un nettoyage horaire supprime les fichiers non référencés depuis plus d'une heure (et au démarrage).

---

## Sécurité

- **Auth obligatoire** : toutes les routes `/api` (hors `status`, `register`, `login`) exigent un JWT valide. Aucune donnée n'est accessible sans session.
- **Cookie** `token` : httpOnly, `SameSite=Lax`, `Secure` lorsque la requête arrive réellement en HTTPS, expiration 30 min avec renouvellement glissant (tant qu'il y a de l'activité).
- **Anti-bruteforce** : 10 échecs de connexion par IP sur 15 minutes → `429`.
- **Validation stricte** des entrées côté serveur (Zod) : titres, dates, noms d'image, layout clampé aux bornes du tableau.
- **Uploads** : type MIME autorisé + vérification de la **signature binaire** du fichier, taille limitée à 5 Mo, noms générés en UUID ; fichiers invalides supprimés immédiatement.
- **En-têtes HTTP en production** : CSP restrictive (`script-src 'self'`, etc.), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, pas de `X-Powered-By`. Express les émet pour `/api/` et `/uploads/` (avec CSP `sandbox` pour les uploads) ; nginx applique les mêmes en-têtes au front statique servi depuis `/var/www/html/plannificateur`.
- **Hébergement distant** : place l'application derrière un reverse proxy HTTPS (nginx sert le front statique et proxifie `/api/` + `/uploads/`) et configure `.env` avec `NODE_ENV=production`, `TRUST_PROXY=1`, `HOST=127.0.0.1` et `DATA_DIR` vers un dossier persistant. En local, la configuration par défaut suffit.
- Les dépendances sont vérifiées avec `npm audit` (0 vulnérabilité connue au moment de la rédaction).

---

## API (résumé)

Base : `/api`. Erreurs uniformes : `{ "error": { "code": "...", "message": "..." } }`.

| Méthode | Route | Description |
|---|---|---|
| GET | `/auth/status` | Compte existant ou non (public) |
| POST | `/auth/register` | Création du compte unique (409 si déjà créé) |
| POST | `/auth/login` | Connexion (cookie) |
| POST | `/auth/logout` | Déconnexion |
| GET | `/auth/me` | Utilisateur courant |
| GET | `/board` | Tous les widgets (visibles et masqués), triés par `z` |
| POST | `/widgets` | Créer un widget |
| GET / PATCH / DELETE | `/widgets/:id` | Lire / modifier / supprimer |
| POST | `/widgets/:id/items` | Ajouter un élément à une liste |
| PATCH / DELETE | `/widgets/:id/items/:itemId` | Modifier / supprimer un élément |
| PUT | `/widgets/:id/items/order` | Réordonner les éléments |
| POST | `/uploads` | Envoyer une image |

La spécification détaillée (modèle de données, règles d'interaction, codes d'erreur) se trouve dans [`doc/specification-projet.md`](doc/specification-projet.md).

---

## Scripts

| Commande | Effet |
|---|---|
| `npm run dev` | Serveur API + Vite en watch |
| `npm run dev:server` | API seule (`tsx watch`) |
| `npm run dev:client` | Vite seul |
| `npm run build` | Vérification TypeScript + build client et serveur |
| `npm start` | Serveur de production (API, et front compilé si présent) |

---

## Vérifications effectuées

Le projet a été validé manuellement : build TypeScript, démarrage en production, parcours complet dans un navigateur réel (inscription, connexion, CRUD, drag & drop, zoom, pan, uploads, panneau des masqués, expiration de session), parcours mobile tactile simulé (390 × 844 : tiroirs, feuilles basses, appuis longs, glisser tactile, pincement, barre de zoom) et tests de l'API (validation, erreurs, concurrence, nettoyage des images). **Il n'y a pas de suite de tests automatisée versionnée** : ces vérifications ont été faites à la main et ne sont pas rejouables par une simple commande.

---

## Limites connues et non-objectifs

- Mono-utilisateur uniquement : pas de partage, pas de multi-comptes.
- Pas de récupération de mot de passe, pas de 2FA.
- Pas de corbeille ni d'annulation : une suppression confirmée est définitive.
- Desktop et mobile tactile : les gestes essentiels sont pris en charge sur téléphone/tablette, mais il n'y a pas de matrice de tests sur tous les appareils et navigateurs mobiles. Pas de version hors-ligne installable.
- Pas de synchronisation temps réel, pas de mode hors-ligne, pas de PWA.
- Pas d'import/export, de recherche globale, de tags ni de notifications.
- Conçu pour un usage personnel ; pour un usage critique, prévoir sauvegardes et relecture du code.
