# Template Tauri Vim-Like Frontend

Template d'application de bureau React + TypeScript + Tauri 2.0 inspire de l'experience utilisateur Neovim (Bufferline, Lualine, Which-Key, Telescope / Snacks Picker, Vimium Hints).

## Fonctionnalites integrees

- Shell clavier-first complet avec gestion automatique des modes NORMAL et INSERT
- Bufferline personnalisee (onglets numerotes, fermeture d'onglets, split vertical, controles de fenetre sans bordure)
- Statusline (Lualine style : mode actif, workspace, branche git, vue active, touche pressee en direct, encodage et horloge)
- Which-Key dynamique : menu flottant en bas a droite construit a la volee d'apres `keybindings.json` des l'appui sur `<Space>`
- Snacks / Telescope Picker : palette de recherche floue avec previsualisation integrant filtres et categories
- Vimium Hints : overlay interactif active par la touche `f` pour cliquer n'importe quel bouton ou lien au clavier
- Navigation Vim native : `j` (bas), `k` (haut), `l` (selectionner/ouvrir), `h` (reculer), `d` (demi-page bas), `u` (demi-page haut)
- CommandBar Vim : prompt modale activee par `:` pour executer des commandes rapides
- Systemes de themes : Tokyo Night, Catppuccin, Nord, Gruvbox, OLED Pure Black avec controle de transparence et d'opacite de fenetre

## Architecture et Conventions

1. `src/config/keybindings.json` : Source unique de verite de tous les raccourcis.
2. `src/config/themes.json` : Configuration et ajout rapide des palettes de couleurs.
3. `src/hooks/useShortcut.ts` : Hook React pour ecouter les commandes sans attacher d'evenement global manuel.
4. `src/hooks/useGlobalShortcuts.ts` : Gestionnaire de l'etat du clavier (mode NORMAL vs INSERT, Escape pour flouter, interception Leader).
5. `src/services/whichKeyBuilder.ts` : Parseur d'arborescence pour sous-menus Which-Key.

## Lancement

### Frontend (navigateur)

```bash
npm install
npm run dev
```

### Application Desktop Tauri

```bash
npm run tauri dev
```

## Raccourcis Principaux

| Touche | Commande | Description |
| --- | --- | --- |
| `<Space>` | `<leader>` | Ouvre le menu Which-Key |
| `f` | `vimium.hints` | Affiche les hints sur les elements cliquables |
| `a` ou `i` | `vim.insertOrFocusInput` | Passe en mode INSERT / cible un champ texte |
| `:` | `commandbar.open` | Ouvre l'invite de commande |
| `Esc` | `ui.handleEscape` | Ferme les modales ou quitte le mode INSERT |
| `<leader>ff` | `picker.open` | Ouvre la palette de recherche floue |
| `<leader>ts` | `settings.open` | Ouvre la fenetre des options et themes |
| `<leader>tn` | `tab.new` | Ouvre un nouvel onglet |
| `H` | `tab.prev` | Onglet precedent (:bprev) |
| `L` | `tab.next` | Onglet suivant (:bnext) |
| `<leader>&`, `<leader>é`, etc. | `tab.select` | Bascule vers l'onglet correspondant (supporte direct ou Shift+& / chiffres) |

## CI & Deploiement

- **CI (`.github/workflows/ci.yml`)** : Valide le typage TypeScript (`tsc --noEmit`), le build Vite et la compilation Rust (`cargo fmt`, `cargo check`) a chaque push ou pull request sur `main`/`master`.
- **Release (`.github/workflows/release.yml`)** : Compile automatiquement les installateurs natifs (.exe/.msi Windows, .dmg macOS, .deb/.AppImage Linux) et publie une Release GitHub lors de la creation d'un tag `v*` (ex: `v0.1.0`) ou par declenchement manuel.
