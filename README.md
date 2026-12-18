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

- **Tableau infini (3000 × 2000 px)** avec déplacement, redimensionnement, mise au premier plan, pan et zoom (Ctrl + molette, 25 %–200 %), bouton « Ajuster », position de vue mémorisée dans le navigateur.
- **Post-its** : titre, description, échéance, image, couleur/rotation réaliste, punaise.
- **Listes incrémentales** : éléments cochables, ajout rapide, description et échéance optionnelles par élément, réordonnancement par poignée, champs d'éléments affichables/masquables sans perte de données.
- **Catalogue** : création par glisser-déposer sur le tableau ou par simple clic.
- **Panneau des widgets masqués** : restaurer un widget à sa position d'origine ou le supprimer définitivement.
- **Menus contextuels**, modales d'édition, confirmations avant suppression.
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

Variables d'environnement (toutes optionnelles) :

| Variable | Défaut | Rôle |
|---|---|---|
| `PORT` | `3000` | Port d'écoute du serveur |
| `HOST` | `127.0.0.1` | Interface d'écoute. `0.0.0.0` pour exposer sur le réseau |
| `DATA_DIR` | `<racine>/data` | Dossier des données (JSON + uploads) |
| `NODE_ENV` | — | `production` active les en-têtes CSP et sert le front compilé |
| `TRUST_PROXY` | désactivé | `1` uniquement derrière un reverse proxy maîtrisé (HTTPS) |

Exemple :

```bash
PORT=8080 DATA_DIR=/var/lib/plannificateur npm start
```

---

## Déploiement derrière nginx + pm2 (Linux)

Méthode pour un serveur Linux (Debian/Ubuntu) : nginx termine le HTTPS, pm2 maintient le processus Node en vie et le redémarre au boot. L'application n'écoute que sur `127.0.0.1:3000`, jamais exposée directement.

### 1. Préparation

```bash
# Node.js >= 20, nginx et pm2
sudo apt update
sudo apt install -y nginx
sudo npm install -g pm2

# Utilisateur système dédié + dossiers persistants
sudo adduser --system --group --home /opt/plannificateur plannificateur
sudo mkdir -p /opt/plannificateur /var/lib/plannificateur
sudo chown -R plannificateur:plannificateur /opt/plannificateur /var/lib/plannificateur

# Récupération du code (en tant que plannificateur)
sudo -u plannificateur git clone <url-du-depot> /opt/plannificateur
cd /opt/plannificateur
sudo -u plannificateur npm ci
sudo -u plannificateur npm run build

# Optionnel : ne garder que les dépendances d'exécution
# (pm2 lance node directement, cross-env n'est donc pas nécessaire)
sudo -u plannificateur npm prune --omit=dev
```

> `npm prune --omit=dev` supprime Vite, TypeScript, etc. Avant chaque future mise à jour, relance `npm ci` puis `npm run build`.

### 2. `ecosystem.config.cjs`

À placer à la racine du projet (`/opt/plannificateur/ecosystem.config.cjs`) :

```js
// ecosystem.config.cjs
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
      env: {
        NODE_ENV: 'production',
        HOST: '127.0.0.1',
        PORT: '3000',
        TRUST_PROXY: '1',    // obligatoire derrière nginx (HTTPS + IP réelle)
        DATA_DIR: '/var/lib/plannificateur',
      },
    },
  ],
}
```

Pourquoi `instances: 1` : l'état du tableau est tenu en mémoire et écrit dans un seul fichier JSON. Plusieurs processus écriraient chacun leur version et corrompraient les données. pm2 ne doit **jamais** être passé en `cluster`.

### 3. Commandes pm2

> Lance pm2 avec **le même utilisateur que celui qui possède le code** (ici `plannificateur`) : `sudo -iu plannificateur`. Sinon le démon pm2 et les journaux appartiendront à root, et les droits sur `DATA_DIR` ne correspondront plus.

```bash
cd /opt/plannificateur

pm2 start ecosystem.config.cjs      # démarrage
pm2 status                          # état
pm2 logs plannificateur --lines 100 # journaux
pm2 reload plannificateur           # après un nouveau build (sans coupure)
pm2 restart plannificateur          # redémarrage simple
pm2 restart plannificateur --update-env  # après modification des variables d'env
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

### 4. Canevas nginx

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

    # À activer seulement après avoir vérifié que le HTTPS fonctionne :
    # add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;

    location / {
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
sudo ln -s /etc/nginx/sites-available/plannificateur /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

Si le certificat n'existe pas encore : fais d'abord pointer le DNS du domaine vers le serveur, commence par un bloc HTTP simple (sans `return 301`, sans les lignes `ssl_*`), puis `sudo certbot --nginx -d plannificateur.example.com` — certbot ajoute le TLS et la redirection. Vérifie ensuite que la config correspond au canevas ci-dessus.

Pare-feu : n'ouvrir que le web, **pas** le port 3000.

```bash
sudo ufw allow 'Nginx Full'
```

### 5. Points d'attention

- **`TRUST_PROXY=1` est indispensable** derrière nginx : sans lui, Express ne voit pas `X-Forwarded-Proto` (le cookie de session ne serait pas marqué `Secure`) et toutes les requêtes semblent venir de `127.0.0.1` (le throttle de connexion devient global au lieu d'être par IP).
- **`DATA_DIR`** doit être accessible en écriture par l'utilisateur pm2. C'est le seul dossier à sauvegarder.
- **Uploads** : une erreur `413` à l'envoi d'image signifie que `client_max_body_size` est trop bas.
- **502 Bad Gateway** : processus pm2 arrêté ou mauvais port (`pm2 logs`).
- Les en-têtes de sécurité (CSP, `nosniff`, etc.) sont déjà émis par Express : ne pas les redéfinir dans nginx.

### 6. Mise à jour

```bash
cd /opt/plannificateur
sudo tar czf /var/backups/plannificateur-$(date +%F).tar.gz -C /var/lib plannificateur
sudo -u plannificateur git pull
sudo -u plannificateur npm ci
sudo -u plannificateur npm run build
pm2 reload plannificateur
```

---

## Données et sauvegarde

- Tout est stocké dans `data/dashboard.json` (lisible et éditable à la main) et `data/uploads/`.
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
- **En-têtes HTTP en production** : CSP restrictive (`script-src 'self'`, etc.), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, pas de `X-Powered-By` ; les fichiers de `/uploads` sont servis avec une CSP `sandbox`.
- **Hébergement distant** : place l'application derrière un reverse proxy HTTPS et lance-la avec `TRUST_PROXY=1` et `HOST=0.0.0.0` (ou l'interface adaptée). En local, la configuration par défaut suffit.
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
| `npm start` | Serveur de production (front compilé inclus) |

---

## Vérifications effectuées

Le projet a été validé manuellement : build TypeScript, démarrage en production, parcours complet dans un navigateur réel (inscription, connexion, CRUD, drag & drop, zoom, pan, uploads, panneau des masqués, expiration de session) et tests de l'API (validation, erreurs, concurrence, nettoyage des images). **Il n'y a pas de suite de tests automatisée versionnée** : ces vérifications ont été faites à la main et ne sont pas rejouables par une simple commande.

---

## Limites connues et non-objectifs

- Mono-utilisateur uniquement : pas de partage, pas de multi-comptes.
- Pas de récupération de mot de passe, pas de 2FA.
- Pas de corbeille ni d'annulation : une suppression confirmée est définitive.
- Desktop uniquement ; le tactile et le mobile ne sont pas pris en charge.
- Pas de synchronisation temps réel, pas de mode hors-ligne, pas de PWA.
- Pas d'import/export, de recherche globale, de tags ni de notifications.
- Conçu pour un usage personnel ; pour un usage critique, prévoir sauvegardes et relecture du code.
