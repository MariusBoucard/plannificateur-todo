# Spécification — Dashboard « Plannificateur »

Version 1.0 — 17/12/2026
Statut : à valider avant développement

---

## 1. Contexte et intention

Dashboard personnel mono-utilisateur présenté comme un **tableau de liège** : on y « épingle » des notes (post-its) et des listes incrémentales (disciplines à découvrir). Le tout est servi comme un site web, sauvegardé dans un fichier JSON sur le système de fichiers du serveur.

Un seul compte existe. Il est créé à la première connexion. **Pas de fichier de données = pas d'utilisateur** : le front bascule alors automatiquement en mode inscription.

### Objectifs

- Organiser des tâches de long terme (post-its) et des disciplines/progressions (listes incrémentales).
- Interface visuelle réaliste (liège, papier, punaises), agréable et non générique.
- Persistance simple, lisible et robuste dans un unique fichier JSON.
- Authentification obligatoire : aucune donnée n'est accessible sans JWT valide.

### Non-objectifs

- Multi-utilisateurs, partage, collaboration.
- Synchronisation temps réel, mode hors-ligne, PWA.
- Mobile / tactile (desktop only pour la v1).
- Récupération de mot de passe (volontairement absent).
- Notifications, rappels, calendrier, tags, recherche globale.
- Undo/redo ou corbeille (la suppression est définitive après confirmation).

---

## 2. Stack technique

| Couche | Choix |
|---|---|
| Front | Vue 3 (`<script setup lang="ts">`) + TypeScript + Vite |
| Back | Express + TypeScript (exécuté via `tsx` en dev, compilé avec `tsc` en prod) |
| État front | Pinia |
| Routage front | Vue Router |
| Validation back | Zod |
| CSS | Tailwind CSS v4 (CSS-first, `@theme`) + CSS custom pour le rendu réaliste |
| Hash mot de passe | `bcryptjs` (évite les build tools natifs sous Windows), coût 12 |
| Auth | JWT signé HS256, stocké dans un cookie httpOnly |
| Upload | `multer` (disque) |
| Drag & drop / resize | Pointer Events natifs, aucun framework de drag |

Node.js ≥ 20. Développement sous Windows.

---

## 3. Architecture et arborescence

```
plannificateur/
├─ client/                     # application Vue (racine Vite)
│  ├─ index.html
│  ├─ src/
│  │  ├─ main.ts
│  │  ├─ App.vue
│  │  ├─ router/index.ts
│  │  ├─ stores/auth.ts
│  │  ├─ stores/board.ts
│  │  ├─ api/client.ts         # fetch wrapper + gestion 401
│  │  ├─ api/endpoints.ts
│  │  ├─ views/LoginView.vue
│  │  ├─ views/DashboardView.vue
│  │  ├─ components/…          # voir §9
│  │  ├─ styles/main.css       # Tailwind + textures liège/papier
│  │  └─ lib/…                 # drag, dates, formatage
│  ├─ vite.config.ts           # proxy /api et /uploads → :3000
│  └─ tsconfig.json
├─ server/
│  ├─ src/
│  │  ├─ index.ts              # bootstrap Express
│  │  ├─ config.ts             # env (PORT, DATA_DIR)
│  │  ├─ db.ts                 # lecture/écriture atomique du JSON
│  │  ├─ auth/…                # jwt, cookie, middleware, bcrypt
│  │  ├─ routes/auth.ts
│  │  ├─ routes/widgets.ts
│  │  ├─ routes/uploads.ts
│  │  ├─ schemas.ts            # schémas Zod
│  │  └─ errors.ts
│  └─ tsconfig.json
├─ shared/types.ts             # types partagés front/back (types purs)
├─ doc/specification-projet.md
├─ data/                       # (généré) dashboard.json + uploads/
└─ package.json                # workspaces client + server
```

### Environnement

| Variable | Défaut | Rôle |
|---|---|---|
| `PORT` | `3000` | port Express |
| `DATA_DIR` | `./data` | dossier du JSON et des uploads |
| `NODE_ENV` | `development` | `production` active le cookie `secure` si HTTPS |

- **Dev** : `npm run dev` lance Express (`:3000`) + Vite (`:5173`) en parallèle. Vite proxifie `/api` et `/uploads` vers `:3000`. Le cookie est same-origin via le proxy.
- **Prod** : `npm run build` (build client + compile serveur), puis `npm start`. Express sert l'API **et** `client/dist` (fallback SPA vers `index.html` hors `/api` et `/uploads`). Un seul port.

---

## 4. Modèle de données

### 4.1 Fichier `data/dashboard.json`

Un seul fichier contient le compte **et** les données. Son absence signifie : **aucun compte, aucune donnée**.

```json
{
  "schemaVersion": 1,
  "auth": {
    "username": "marius",
    "passwordHash": "$2b$12$…",
    "jwtSecret": "64-hex-chars",
    "createdAt": "2026-12-17T10:00:00.000Z"
  },
  "widgets": []
}
```

### 4.2 Types

```ts
// shared/types.ts

export type WidgetType = 'note' | 'incremental'

export interface Layout {
  x: number        // px dans le repère du tableau (origine haut-gauche)
  y: number
  width: number
  height: number
  z: number        // entier, ordre d'empilement
}

export interface BaseWidget {
  id: string            // crypto.randomUUID()
  type: WidgetType
  title: string
  description: string
  image: string | null  // nom de fichier dans data/uploads/
  createdAt: string     // ISO 8601
  dueDate: string | null // 'YYYY-MM-DD' ou null
  layout: Layout
  visible: boolean      // true = épinglé sur le tableau, false = rangé dans le panneau droit
}

export interface NoteWidget extends BaseWidget {
  type: 'note'
}

export interface IncrementalWidget extends BaseWidget {
  type: 'incremental'
  fields: {
    description: boolean // afficher la description des taskItems
    dueDate: boolean     // afficher la date des taskItems
  }
  items: TaskItem[]      // l'ordre du tableau = l'ordre affiché
}

export interface TaskItem {
  id: string
  title: string
  description: string       // toujours stockée, affichée seulement si fields.description
  dueDate: string | null    // toujours stockée, affichée seulement si fields.dueDate
  done: boolean
}

export type Widget = NoteWidget | IncrementalWidget

export interface AppData {
  schemaVersion: 1
  auth: {
    username: string
    passwordHash: string
    jwtSecret: string
    createdAt: string
  }
  widgets: Widget[]
}
```

### 4.3 Règles du modèle

- `title` : 1 à 120 caractères, obligatoire, trimé.
- `description` : 0 à 2000 caractères.
- `createdAt` : fixé par le serveur.
- `dueDate` : date seule `YYYY-MM-DD` (pas d'heure), optionnelle.
- **Les champs désactivés (`fields.description` / `fields.dueDate`) conservent leurs valeurs en JSON.** Désactiver masque, réactiver restaure intégralement. Aucune donnée n'est effacée par ce mécanisme.
- `done` est toujours actif (les cases à cocher ne se désactivent pas).
- Supprimer un widget supprime ses `items` et son fichier image s'il n'est plus référencé.
- `visible = false` ne supprime rien : le widget garde son `layout` pour être restauré au même endroit.
- Nouveau widget : `z = max(z existants) + 1`, `visible = true`, `createdAt = now`.

### 4.4 Écriture du fichier

- Le JSON est chargé une fois en mémoire au démarrage, puis maintenu en mémoire.
- Toutes les écritures passent par une **file d'attente sérialisée** (une écriture à la fois).
- Écriture **atomique** : écrire `dashboard.json.tmp`, `fsync`, puis `rename` vers `dashboard.json`. Le JSON n'est jamais partiellement écrit.
- Formatage : JSON indenté (2 espaces) pour rester lisible et éditable à la main.
- Fichier absent au boot → état « aucun compte ».
- Fichier présent mais illisible/invalide (JSON cassé, schéma inconnu) → **le serveur refuse de démarrer** avec un message clair. Il ne réinitialise jamais silencieusement les données.
- `schemaVersion` est vérifié au boot ; une version inconnue bloque le démarrage.

---

## 5. Authentification

### 5.1 Principes

- Compte unique : `username` + mot de passe hashé bcrypt.
- `jwtSecret` est généré aléatoirement (32 octets hex) **à la création du compte** et persisté dans le JSON → les tokens survivent au redémarrage du serveur.
- JWT HS256, payload `{ sub: username, iat, exp }`, durée **30 minutes**.
- Transport : cookie `token`, `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age=1800`, `Secure` en production HTTPS. Le front ne stocke jamais le token.
- **Fenêtre glissante** : à chaque requête authentifiée, si `exp - now < 15 min`, le serveur réémet un token (nouveau cookie, +30 min). L'utilisateur n'est déconnecté qu'après 30 minutes sans activité.
- Toute réponse `401` côté front vide le store et redirige vers `/login` avec le toast « Session expirée ».
- `POST /api/auth/logout` efface le cookie.

### 5.2 Parcours

**Au chargement du front** : `GET /api/auth/status` (public).

- `{ "registered": false }` → écran d'**inscription** avec le bandeau explicite :
  > « Aucun compte n'existe encore sur ce serveur. Créez le vôtre pour commencer. »
  Champs : identifiant, mot de passe, confirmation. Bouton « Créer mon compte ».
- `{ "registered": true }` → écran de **connexion**. Champs : identifiant, mot de passe. Bouton « Se connecter ». Lien discret de bascule vers l'inscription ? **Non** : pas d'inscription possible une fois le compte créé (le serveur renvoie `409`).

**Après login/register réussi** : cookie posé, redirection vers `/`, chargement de `GET /api/board`.

**Au rechargement de page** : `GET /api/auth/me` (protégé) ; 200 → dashboard, 401 → `/login`.

### 5.3 Validation des identifiants

- `username` : 3 à 40 caractères, `[A-Za-z0-9._-]`.
- `password` : 8 à 200 caractères.
- Vérification bcrypt en temps constant (`bcryptjs.compare`).
- Anti-bruteforce : 10 tentatives échouées par IP sur 15 minutes → `429 TOO_MANY_ATTEMPTS` (compteur en mémoire, remis à zéro au succès).

---

## 6. API REST

Base : `/api`. Toutes les routes sauf `/auth/status`, `/auth/register`, `/auth/login` exigent un JWT valide.

**Format d'erreur uniforme :**

```json
{ "error": { "code": "INVALID_CREDENTIALS", "message": "Identifiant ou mot de passe incorrect." } }
```

Codes utilisés : `VALIDATION_ERROR` (400), `UNAUTHORIZED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `ALREADY_REGISTERED` (409), `PAYLOAD_TOO_LARGE` (413), `TOO_MANY_ATTEMPTS` (429), `INTERNAL_ERROR` (500).

### 6.1 Auth

| Méthode | Route | Corps / Réponse |
|---|---|---|
| GET | `/api/auth/status` | `200 { registered: boolean }` |
| POST | `/api/auth/register` | `{ username, password }` → `201 { username }` + cookie. `409` si le fichier de données existe déjà. |
| POST | `/api/auth/login` | `{ username, password }` → `200 { username }` + cookie. `401` si invalide. |
| POST | `/api/auth/logout` | `204`, cookie effacé. |
| GET | `/api/auth/me` | `200 { username }` / `401`. |

### 6.2 Board

| Méthode | Route | Corps / Réponse |
|---|---|---|
| GET | `/api/board` | `200 { widgets: Widget[] }` — widgets visibles **et** masqués, triés par `z`. |

### 6.3 Widgets

| Méthode | Route | Corps / Réponse |
|---|---|---|
| POST | `/api/widgets` | `{ type, title, description?, image?, dueDate?, layout? { x, y, width, height }, fields? }` → `201 Widget` (id, createdAt, z, visible assignés serveur). |
| GET | `/api/widgets/:id` | `200 Widget` / `404`. |
| PATCH | `/api/widgets/:id` | Partiel : `title`, `description`, `image`, `dueDate`, `visible`, `fields`, `layout` → `200 Widget`. `404`. |
| DELETE | `/api/widgets/:id` | `204`. Supprime le widget, ses items et son image orpheline. |

Détails :

- `fields` n'est accepté que sur un widget `incremental` (`400` sinon). Valeur par défaut à la création : `{ description: true, dueDate: true }`.
- `layout` est validé et **clampé** : `0 ≤ x`, `0 ≤ y`, `x + width ≤ 3000`, `y + height ≤ 2000`, `240 ≤ width ≤ 2000`, `160 ≤ height ≤ 2000` (note) ; `260 ≤ width`, `240 ≤ height` (incrémental). `z` est un entier ≥ 0.
- `image` doit être le nom d'un fichier existant dans `data/uploads/` ou `null`. Remplacer l'image supprime l'ancien fichier.
- `visible: false` ne modifie ni `layout` ni `z`.

### 6.4 Task items (widget `incremental` uniquement)

| Méthode | Route | Corps / Réponse |
|---|---|---|
| POST | `/api/widgets/:id/items` | `{ title, description?, dueDate? }` → `201 TaskItem`, ajouté en fin de liste. `404` si widget absent ; `400` si non incrémental. |
| PATCH | `/api/widgets/:id/items/:itemId` | Partiel : `title`, `description`, `dueDate`, `done` → `200 TaskItem`. |
| DELETE | `/api/widgets/:id/items/:itemId` | `204`. |
| PUT | `/api/widgets/:id/items/order` | `{ ids: string[] }` → `200 { items: TaskItem[] }`. `400` si `ids` ne contient pas exactement les items du widget. |

### 6.5 Uploads

| Méthode | Route | Corps / Réponse |
|---|---|---|
| POST | `/api/uploads` | `multipart/form-data`, champ `image` → `201 { filename, url: "/uploads/<filename>" }`. Types acceptés : `image/jpeg`, `image/png`, `image/webp`, `image/gif`. Taille max : 5 Mo (`413`). Nom : UUID + extension. |
| GET | `/uploads/:filename` | Fichier statique (sans auth, noms non devinables). `404` sinon. |

`POST /api/uploads` exige l'auth. Un upload non référencé par un widget peut rester orphelin ; il n'est pas nettoyé automatiquement en v1.

---

## 7. Canvas et interaction

### 7.1 Dimensions

- Tableau logique : **3000 × 2000 px**, fond liège.
- Les coordonnées sont absolues dans ce repère ; aucune mise en page responsive ne les modifie.
- Fenêtre plus petite : **pan + zoom** (transformation CSS `translate + scale` appliquée à la scène).
  - Pan : glisser le fond du tableau ; bouton du milieu ou `Espace + drag` également.
  - Zoom : `Ctrl + molette` (0.25 → 2). Centre de zoom = curseur.
  - Bouton « Ajuster » dans l'en-tête : zoome pour afficher tous les widgets visibles.
  - Échelle persistée en `localStorage` (confort, pas dans le JSON).
- Le scroll natif n'est pas utilisé : la scène remplit la zone centrale.

### 7.2 Sidebar catalogue (gauche)

Largeur ~260 px, look « étagère » en bois clair. Titre « Catalogue ». Deux tuiles rectangulaires :

1. **Post-it** — icône note.
2. **Liste incrémentale** — icône liste cochée.

Chaque tuile est **draggable** vers le tableau : un ghost semi-transparent suit le curseur ; au drop, une **modale de création** s'ouvre, préremplie avec le type choisi. Un clic simple crée au centre de la vue courante (accessibilité).

### 7.3 Widgets

**Rendu commun**

- Papier texturé, légère rotation fixe aléatoire par widget (… stabilisée par `id`, entre -1,2° et +1,2°), ombre portée douce.
- **Punaise** visible en haut au centre.
- En-tête : titre en police manuscrite, drag par l'en-tête pour déplacer.
- Pied discret : date de création (`créé le …`).
- Échéance affichée en pastille ; si `dueDate < aujourd'hui`, pastille rouge « en retard ».
- Image : vignette en haut du contenu, `object-fit: cover`, coins légèrement irréguliers.
- Poignée de redimensionnement visible en bas à droite au survol.

**Post-it (`note`)**

- Contenu : titre, description, image, échéance.
- Taille min 240 × 160, par défaut 300 × 260.
- Aucun contenu interactif hors boutons de la modale → tout le corps peut servir de poignée, mais seuls l'en-tête et le bord haut déplacent (pour ne pas gêner le redimensionnement).

**Liste incrémentale (`incremental`)**

- En-tête : titre, description, échéance.
- Liste scrollable (`overflow-y: auto`) de `TaskItem` :
  - poignée de drag (⋮⋮) à gauche ;
  - checkbox `done` → style barré + opacité réduite ;
  - titre ;
  - description si `fields.description` ;
  - date si `fields.dueDate` (rouge si en retard et non cochée).
- Réordonnancement par drag de la poignée ; l'ordre est envoyé via `PUT …/items/order` au drop.
- Pied du widget : champ texte « Ajouter un élément… » + touche `Entrée` pour créer un item avec le titre seul, plus un chevron qui déplie deux champs optionnels (description, date) relatifs à **cet ajout**, puis bouton « Ajouter ».
- Les champs masqués par `fields` ne sont **pas** proposés dans le formulaire d'ajout rapide ; ils restent accessibles via « Modifier » l'item (voir §7.5).
- Taille min 260 × 240, par défaut 360 × 420.

**Déplacement / empilement**

- Drag par l'en-tête : position en temps réel, `PATCH layout` **au pointerup** uniquement.
- `pointerdown` sur un widget le met au premier plan : `z = max + 1` (envoyé dans le même `PATCH` si la position a aussi changé, sinon `PATCH` dédié).
- Aucune grille magnétique, aucun snapping. Les chevauchements sont permis.
- Clamp dans le tableau pendant le drag (le widget ne sort jamais de 3000 × 2000).

### 7.4 Clic droit (menu contextuel)

Sur un widget épinglé :

- **Modifier** → modale d'édition.
- **Masquer** → `PATCH visible: false`, le widget rejoint le panneau droit.
- **Supprimer** → modale de confirmation « Supprimer définitivement « <titre> » ? » (bouton danger) → `DELETE`.

Sur un taskItem :

- **Modifier** → modale : titre, description, date, coché.
- **Supprimer** → confirmation → `DELETE`.

Le menu se ferme au clic ailleurs, à `Échap`, ou au scroll. Positionné au curseur et recadré s'il dépasse de la fenêtre.

### 7.5 Modales

**Création / édition d'un widget**

- Champs : titre (requis), description (textarea), image (sélection de fichier + aperçu + retrait), échéance (input date), pour un incrémental : cases « Description des éléments » et « Date des éléments ».
- **Édition d'un incrémental** : montre l'état courant des deux cases. Décocher masque sans effacer ; recocher restaure les valeurs existantes (mention explicite dans l'UI : « Les valeurs existantes sont conservées. »).
- Boutons : Annuler / Enregistrer (ou Créer).

**Confirmation de suppression** : titre du widget + bouton rouge « Supprimer », focus initial sur Annuler.

### 7.6 Panneau droit (widgets masqués)

- Panneau repliable, largeur ~300 px, ouvert via un bouton « Masqués (n) » dans l'en-tête.
- Liste des widgets `visible === false` : icône de type, titre, échéance, aperçu d'une ligne de description.
- Actions par ligne : **Restaurer** (`PATCH visible: true`, réapparaît à sa position sauvegardée) et **Supprimer** (confirmation).
- Clic sur une ligne → ouvre « Modifier ».

### 7.7 En-tête du dashboard

- Titre « **Dashboard** » en haut, police manuscrite, à gauche.
- À droite : bouton « Ajuster », bouton « Masqués (n) », identifiant de l'utilisateur + menu « Déconnexion ».

---

## 8. Design visuel

- **Palette** : liège `#c8a06a → #a97c4a` (dégradé + bruit), papier `#fdfaf2`, encre `#2b2620`, accents rouges `#b3402f` (retard / danger), vert `#4f7c4a` (validé), punaise rouge `#a8261f`.
- **Texture liège** : filtre SVG `feTurbulence` + `feColorMatrix` en overlay `mix-blend-mode: multiply`, plus une fine trame de points (radial-gradient) pour le grain. Aucun asset binaire.
- **Papier** : fond crème, très légère texture, `box-shadow` multi-couches (contact + diffuse), bord supérieur légèrement plus clair (lumière).
- **Punaise** : cercle en `radial-gradient` rouge, reflet blanc en haut à gauche, ombre courte portée sous la tête.
- **Typographie** : titres en `Caveat` (manuscrite, `@fontsource/caveat`) ; texte courant en `Inter` (`@fontsource-variable/inter`). Tailles : titre widget 22–24 px, corps 14 px.
- **Animations** : 120–160 ms, `ease-out` — apparition d'un widget (léger scale + rotation), menu contextuel (fade + 2 px), modale (fade + scale 0,98 → 1). Respect de `prefers-reduced-motion`.
- **Accessibilité minimale** : focus visibles, `Échap` ferme menu/modale, contrastes texte ≥ 4.5:1, boutons avec `aria-label`.
- **Densité** : sidebar et panneau droit sobres (bois clair / lin) pour laisser le liège dominer.

---

## 9. Front — structure et comportement

### 9.1 Routes

| Route | Vue | Garde |
|---|---|---|
| `/login` | `LoginView` | redirige vers `/` si déjà authentifié |
| `/` | `DashboardView` | redirige vers `/login` si non authentifié |

### 9.2 Stores Pinia

**`auth`** : `username`, `registered`, `status` (`loading | anonymous | authenticated`). Actions `checkStatus()`, `login()`, `register()`, `logout()`, `fetchMe()`.

**`board`** : `widgets: Widget[]`, `loading`, `error`. Getters : `visible`, `hidden`, `maxZ`. Actions CRUD qui **mettent à jour l'état local de façon optimiste** et font un rollback + toast en cas d'échec réseau.

### 9.3 Composants

`LoginView`, `DashboardView`, `CpHeader`, `CatalogSidebar`, `BoardCanvas`, `NoteWidget`, `IncrementalWidget`, `TaskItemRow`, `HiddenPanel`, `ContextMenu`, `WidgetFormModal`, `TaskItemFormModal`, `ConfirmModal`, `ImageField`, `ToastStack`.

### 9.4 Règles de sauvegarde

- Une action utilisateur = un appel API ; pas de sauvegarde globale différée.
- Déplacement/redimensionnement : `PATCH layout` au `pointerup` uniquement.
- Indicateur discret en cas d'échec : toast rouge « Échec de l'enregistrement » + rollback visuel.
- Chargement initial : spinner centré sur le liège.

### 9.5 Gestion des erreurs

- `401` sur n'importe quel appel → purge du store auth, toast « Session expirée », redirection `/login`.
- Autres erreurs → toast avec le `message` renvoyé par l'API.
- Les modales ne se ferment qu'en cas de succès (sinon elles restent avec l'erreur).

---

## 10. Critères d'acceptation

1. Dossier `data/` vide → `/login` affiche le mode inscription avec le bandeau « aucun compte ».
2. Créer un compte crée `data/dashboard.json` (hash bcrypt, secret JWT) et connecte l'utilisateur.
3. Une fois le compte créé, `/login` n'affiche plus que la connexion ; `POST /register` renvoie `409`.
4. Sans cookie valide, `GET /api/board` renvoie `401` et aucune donnée n'est exposée.
5. Après 30 min d'inactivité, une requête renvoie `401` → retour au login avec toast.
6. Un redémarrage du serveur ne déconnecte pas un utilisateur actif (secret persisté).
7. Glisser « Post-it » du catalogue vers le tableau ouvre la modale, puis crée le widget aux coordonnées du drop.
8. Déplacer, redimensionner et empiler un widget persistent après rechargement (x, y, width, height, z).
9. Un widget incrémental accepte des items (ajout rapide + métadonnées), les coche, les réordonne ; l'ordre persiste.
10. Décocher « Description des éléments » masque les descriptions sans les effacer ; recocher les réaffiche intactes.
11. Clic droit → Masquer range le widget à droite ; « Restaurer » le remet à sa position d'origine.
12. Clic droit → Supprimer demande confirmation puis supprime définitivement (item, image incluse).
13. L'image uploadée est stockée dans `data/uploads/` et le JSON ne contient que son nom de fichier.
14. Le fichier JSON reste valide après des écritures concurrentes (écriture atomique + file d'attente).
15. `npm run build && npm start` sert le site complet sur un seul port.
16. Sur une fenêtre plus petite, le pan et le zoom permettent d'atteindre tous les widgets sans déformation des positions.

---

## 11. Décisions prises (pour mémoire)

- Backend en TypeScript, types partagés dans `shared/types.ts`.
- Dates en `YYYY-MM-DD`, affichées en `fr-FR`.
- Canvas 3000 × 2000, pan/zoom, pas de reflow responsive.
- Session glissante de 30 min, JWT en cookie httpOnly.
- Suppression avec confirmation, définitive.
- Champs de taskItem désactivés : données conservées.
- `data/` configurable par `DATA_DIR`.
- Desktop only, pas de support tactile ni de clic droit alternatif mobile.
