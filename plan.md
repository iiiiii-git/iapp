# ♟️ Plan d'Implémentation : Intégration du Module Échecs dans une Application Tauri v2

> [!IMPORTANT]
> **CADRE & DIRECTIVES MAJEURES POUR L'AGENT** :
> 1. **Démarrage sur un template existant** : Ne jamais réinitialiser un projet Tauri depuis zéro. Le travail partira d'un template Tauri pré-configuré fourni par l'utilisateur.
> 2. **Application plus vaste (Architecture Modulaire)** : Les fonctionnalités d'échecs ne constituent **qu'un module / une sous-partie d'une application plus large**. 
>    - Le module échecs doit être **strictement encapsulé** (ex: dans `src/features/chess/` ou `src/modules/chess/`).
>    - Il ne doit **jamais monopoliser l'application**, la navigation globale ou le layout racine.
>    - Il doit s'insérer comme une section, une route ou un onglet parmi d'autres fonctionnalités de l'application hôte.

---

## 1. Contexte & Vision

### Ce qui existe dans ce dossier source
- **`front_chess/`** : Code React 19 / Next.js contenant la logique d'analyse et d'interaction avec l'échiquier :
  - Composant central : [`ChessViewer.tsx`](file:///C:/Users/ilanm/Desktop/PROJET/front_chess/front_chess/src/app/components/board/ChessViewer.tsx) & [`MovesList.tsx`](file:///C:/Users/ilanm/Desktop/PROJET/front_chess/front_chess/src/app/components/board/MovesList.tsx) (échiquier interactif, tracé de flèches graphiques par coup, annotations, variantes, barre d'évaluation).
  - Types : [`data_type.tsx`](file:///C:/Users/ilanm/Desktop/PROJET/front_chess/front_chess/src/app/data/data_type.tsx).
- **`back_chess/`** : Backend Python FastAPI :
  - Base SQLite : [`games.db`](file:///C:/Users/ilanm/Desktop/PROJET/front_chess/back_chess/games.db) (contient 21 parties déjà annotées et enregistrées).
  - Moteur Stockfish : Binaire 17 AVX2 ([`stockfish-windows-x86-64-avx2.exe`](file:///C:/Users/ilanm/Desktop/PROJET/front_chess/back_chess/engine/stockfish/stockfish-windows-x86-64-avx2.exe)) et analyse UCI ([`game_analyser.py`](file:///C:/Users/ilanm/Desktop/PROJET/front_chess/back_chess/game_analyser.py)).
  - API Chess.com : Récupération des parties publiques d'un joueur ([`client.py`](file:///C:/Users/ilanm/Desktop/PROJET/front_chess/back_chess/client.py)).

### Objectif d'intégration
Transférer ces capacités d'échecs sous forme de **module autonome et enfichable** dans l'application Tauri :
- **Autonome** : Stockfish tourne en Sidecar Tauri (aucun runtime Python chez l'utilisateur final).
- **Isolé** : Cycle de vie maîtrisé (Stockfish n'est actif que lorsque l'utilisateur est dans la section Échecs).
- **Intégré** : Les données d'échecs cohabitent proprement dans la base SQLite locale de l'application globale.

---

## 2. Principes d'Encapsulation & Directives pour l'Agent

L'agent travaillant sur le projet doit scrupuleusement appliquer ces 4 règles :

### Règle 1 : Isolation du code (Dossier dédié)
Regrouper l'intégralité du code échecs dans un sous-dossier dédié (Feature-based structure) :
```text
src/
├── features/chess/              # TOUT le code du module échecs réside ici
│   ├── components/
│   │   ├── ChessViewer.tsx      # Échiquier, flèches, variantes
│   │   ├── MovesList.tsx        # Liste des coups annotés
│   │   └── ChessControls.tsx    # Boutons d'action et navigation
│   ├── pages/
│   │   ├── ChessHubPage.tsx     # Page d'accueil du module échecs (parties Chess.com & locales)
│   │   └── ChessAnalysisPage.tsx# Page d'analyse interactive
│   ├── services/
│   │   ├── chessEngine.ts       # Cycle de vie & commandes UCI Stockfish
│   │   ├── chessDb.ts           # CRUD SQLite spécifique aux échecs
│   │   └── chessComApi.ts       # Requêtes HTTP publiques Chess.com
│   ├── types/
│   │   └── chess.types.ts       # Types TypeScript (Move, GameSaved, etc.)
│   ├── styles/
│   │   └── chess.css            # Styles isolés
│   └── index.ts                 # Point d'entrée public exportant le composant racine du module
```

### Règle 2 : Respect du Layout et de la Navigation Globale
- **Ne pas toucher à la structure globale de l'app hôte** (sidebar générale, navbar principale, système d'authentification ou autres modules existants).
- Déclarer simplement une **route ou un onglet dédié** vers le module (ex: `/chess` ou composant `<ChessFeature />`).

### Règle 3 : Gestion du Cycle de Vie des Ressources (Stockfish)
> [!CAUTION]
> **Stockfish ne doit pas tourner en continu !**
> L'application hôte sert à d'autres usages. Le processus Stockfish ne doit être lancé que lorsque l'utilisateur accède au module d'échecs ou déclenche une analyse, et doit être impérativement coupé (`quit` / `child.kill()`) lorsque l'utilisateur quitte la page d'analyse ou change de module dans l'application.

### Règle 4 : Cohabitation dans la Base de Données
- Les tables SQLite d'échecs (`games`, `move_arrows`, `move_comments`) doivent coexister avec les autres tables de l'application hôte.
- Utiliser si besoin un préfixe ou s'assurer que les noms de tables n'entrent pas en collision avec d'autres fonctionnalités existantes.

---

## 3. Inventaire des Éléments à Réutiliser

| Composant source | Emplacement source | Destination dans le module `features/chess/` |
| :--- | :--- | :--- |
| **Échiquier interactif & Canvas flèches** | `front_chess/src/app/components/board/ChessViewer.tsx` | `features/chess/components/ChessViewer.tsx` |
| **Liste des coups** | `front_chess/src/app/components/board/MovesList.tsx` | `features/chess/components/MovesList.tsx` |
| **Boutons & Actions** | `front_chess/src/app/components/ButtonsFar.tsx`, `ButtonBoard.tsx` | `features/chess/components/` (adaptés aux composants UI du template) |
| **Types TypeScript** | `front_chess/src/app/data/data_type.tsx` | `features/chess/types/chess.types.ts` |
| **Styles** | `front_chess/src/app/components/board/styleList.css`, `GooeyNav.css` | `features/chess/styles/chess.css` |
| **Moteur Stockfish** | `back_chess/engine/stockfish/stockfish-windows-x86-64-avx2.exe` | `src-tauri/binaries/stockfish-x86_64-pc-windows-msvc.exe` |
| **Données & Schéma** | `back_chess/games.db` & `back_chess/db/models.py` | Importées dans la base SQLite locale du template |
| **Logique d'analyse** | `back_chess/game_analyser.py` | Transcrite dans `features/chess/services/chessEngine.ts` |
| **Client Chess.com** | `back_chess/client.py` | Transcrit dans `features/chess/services/chessComApi.ts` |

---

## 4. Plan d'Implémentation par Étapes

```mermaid
flowchart TD
    App["Application Globale (Template)"] --> Mod["Module Échecs (/chess)"]
    
    subgraph ModuleChess ["features/chess (Isolé)"]
        UI["Composants UI (ChessViewer, MovesList)"]
        EngineService["Service Stockfish (UCI on-demand)"]
        DbService["Service SQLite (Tables 'games', etc.)"]
        ApiService["Service Chess.com (fetch)"]
    end
    
    Mod --> UI
    UI --> EngineService
    UI --> DbService
    UI --> ApiService
    
    EngineService -.-> SF["Sidecar Stockfish (Processus temporaire)"]
    DbService -.-> DB["SQLite App Locale"]
```

### Étape 1 : Dépendances & Permissions du Template
1. **Installer les dépendances requises par le module échecs** :
   ```bash
   npm install chess.js react-chessboard react-icons
   ```
2. **Ajouter les plugins Tauri nécessaires** (s'ils ne sont pas déjà inclus dans le template global) :
   - `shell` (pour le Sidecar Stockfish).
   - `sql` (pour SQLite).
3. **Permissions dans `src-tauri/capabilities/`** :
   - Autoriser l'exécution du Sidecar `binaries/stockfish`.
   - Autoriser l'accès aux requêtes SQL.

---

### Étape 2 : Intégration du Sidecar Stockfish
1. **Copier le binaire** :
   - Source : `back_chess/engine/stockfish/stockfish-windows-x86-64-avx2.exe`
   - Cible : `src-tauri/binaries/stockfish-x86_64-pc-windows-msvc.exe`
2. **Déclarer dans `src-tauri/tauri.conf.json`** :
   ```json
   {
     "bundle": {
       "externalBin": [
         "binaries/stockfish"
       ]
     }
   }
   ```
3. **Service `chessEngine.ts` avec gestion de cycle de vie** :
   - Fonction `startEngine()` : démarre le processus Stockfish via `Command.sidecar('binaries/stockfish').spawn()`.
   - Fonction `stopEngine()` : envoie `quit` et détruit le processus enfant à la fermeture du composant.
   - Envoi de commandes UCI (`position fen ...`, `go depth 15 multipv 2`).
   - Parsing de la sortie `stdout` (`best_line`, `second_best_line`, centipions) et classification des coups (*best*, *good*, *inaccuracy*, *mistake*, *blunder*).

---

### Étape 3 : Base de Données SQLite du Module Échecs
1. **Création des tables échecs** (exécutée à l'initialisation du module sans écraser les autres tables) :
   ```sql
   CREATE TABLE IF NOT EXISTS games (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     category TEXT NOT NULL,
     white TEXT NOT NULL,
     black TEXT NOT NULL,
     result TEXT NOT NULL,
     date TEXT NOT NULL,
     pgn TEXT NOT NULL,
     comments_general TEXT,
     url TEXT
   );

   CREATE TABLE IF NOT EXISTS move_arrows (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     game_id INTEGER REFERENCES games(id) ON DELETE CASCADE,
     move_index INTEGER NOT NULL,
     from_square TEXT NOT NULL,
     to_square TEXT NOT NULL,
     color TEXT NOT NULL
   );

   CREATE TABLE IF NOT EXISTS move_comments (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     game_id INTEGER REFERENCES games(id) ON DELETE CASCADE,
     move_index INTEGER NOT NULL,
     comment TEXT
   );
   ```
2. **Import des 21 parties existantes** :
   - Proposer une migration ou un script d'import depuis `back_chess/games.db` pour injecter les parties existantes dans la base SQLite locale de l'application.
3. **Méthodes CRUD dans `chessDb.ts`** :
   - Récupération, sauvegarde, mise à jour et suppression des parties annotées.

---

### Étape 4 : Adaptation de `ChessViewer` & Composants UI
1. **Nettoyer les dépendances Next.js** :
   - Retirer `next/navigation`, `next/head`, `next/link`.
   - Remplacer les hooks Next par des callbacks ou le système de navigation interne du template.
2. **Garantir l'encapsulation visuelle** :
   - Vérifier que les styles de l'échiquier et de la liste des coups ne bavent pas sur le reste de l'application globale.

---

### Étape 5 : Intégration du Module dans l'Application Globale
1. **Créer le point d'entrée du module (`src/features/chess/index.ts`)** :
   - Exporter le composant principal (ex: `<ChessModule />`) et les sous-vues.
2. **Brancher dans le menu / routeur global** :
   - Ajouter simplement une entrée dans la barre de navigation ou le routeur de l'application globale (ex: icône d'échecs menant à `/chess`).
   - Le reste de l'application reste totalement inchangé.

---

## 5. Critères de Validation pour l'Agent

- [ ] L'application globale compile et fonctionne normalement, sans régression sur les fonctionnalités hors-échecs.
- [ ] Le module échecs est accessible via la navigation de l'application hôte.
- [ ] Stockfish se lance uniquement quand on entre dans le module d'échecs et s'arrête proprement quand on le quitte.
- [ ] La récupération des parties Chess.com fonctionne.
- [ ] La visualisation, le dessin des flèches et les annotations de coups fonctionnent sur l'échiquier.
- [ ] Les parties enregistrées persistent fidèlement dans SQLite.
- [ ] Le build natif de l'application globale (`npm run tauri build`) réussit.
