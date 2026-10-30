### Architecture Frontend et Regles de Developpement (Vim-Like)

Ce template definit une maniere de faire basee sur une interface bureau clavier-first (style Neovim / Vimium) avec React et Tauri 2.0.

### Regle stricte pour les raccourcis clavier (Keybindings)

Tout raccourci clavier DOIT provenir uniquement de `src/config/keybindings.json` et etre branche avec le hook `useShortcut`.
Ne JAMAIS ajouter de `window.addEventListener('keydown')` direct dans un composant applicatif.

Ne JAMAIS afficher de labels ou mentions textuelles de raccourcis clavier en dur dans les en-tetes ou le corps des panneaux et composants (par exemple : 'ctrl j', 'Ctrl+h/l/j/k', 'j/k', etc.). Les raccourcis sont decouverts uniquement via Which-Key ou la palette de commandes.

Dans `src/config/keybindings.json`, definir l'entree avec la touche, l'identifiant de commande, la description pour Which-Key et la condition :

```json
{ "key": "<leader>ff", "command": "picker.open", "name": "Trouver un element (Picker)", "when": "always" }
```

Dans le composant React concerne :

```ts
useShortcut('picker.open', handleOpenPicker);
```

Which-Key (`which-key.nvim`) lit dynamiquement `keybindings.json` pour afficher en bas a droite les sous-menus et libelles sans configuration manuelle supplementaire.

### Regle stricte sur les commentaires et le style de code

Ne JAMAIS inserer de numerotation dans les commentaires de code (par exemple eviter les listes 1., 2.). Privilegier des titres de section descriptifs ou des commentaires explicites sans listes numerotees.
Ne JAMAIS utiliser de separateurs avec des tirets successifs dans les commentaires.
PAS DE EMOJIS dans les commentaires ni dans l'interface utilisateur.

### Regle pour les ajouts de composants et d'actions

A chaque ajout de composant, de bouton cliquable ou de commande sans logique metier definie, associer l'action a une fonction qui trace explicitement :

```ts
const handleAction = () => {
  console.log("LOG_NOM_ACTION");
};
```

### Regle pour les ajouts de fonctionalitée

JAMAIS de variable codé en dur

```ts
const VARIABLE = "blabla"
```

soit des fichiers de config soit des mocks fichiers de données

### Modes de saisie et navigation

Le mode par defaut est NORMAL.
Lorsqu'un champ de saisie (`input`, `textarea`, `select`, ou element editable) prend le focus, le mode passe en INSERT.
L'appui sur la touche Escape quitte le mode INSERT, retire le focus du champ et declenche la commande `ui.handleEscape`.
La touche `f` declenche l'overlay Vimium Hints permettant de cibler n'importe quel element interactif directement au clavier.
La touche Leader par defaut est Espace (`<leader>`).

### Norme Visuelle des Composants et Panneaux (Style Lazygit)

Tous les conteneurs, fenetres, panneaux, cartes, modales et zones de grille DOIVENT respecter la direction artistique de Lazygit avec des bordures visibles et des coins arrondis lisses.

Regle generale pour les panneaux et cartes :
```css
.panel {
  border: 1px solid var(--nvim-border);
  border-radius: 4px;
}
```

Regle pour les onglets et elements a ancrage superieur :
```css
.tab {
  border-top-left-radius: 4px;
  border-top-right-radius: 4px;
  border-bottom-right-radius: 0;
  border-bottom-left-radius: 0;
}
```

Regle pour les encadres d'apercu, citations ou callouts lateraux :
```css
.callout {
  border-radius: 0 4px 4px 0;
}
```

Mise en surbrillance du composant ou panneau actif :
Le panneau ou composant actuellement selectionne au clavier prend imperativement la couleur d'accentuation en bordure :
```css
.panel.is-focused,
.panel.active {
  border-color: var(--accent-blue);
}
```

### Deplacement Inter-Composants et Grille (Ctrl + h / l / j / k)

Le deplacement d'un composant a un autre ou entre colonnes et panneaux d'un affichage en grille s'effectue systematiquement avec les touches modificatrices Ctrl + touches de direction Vim :

- `Ctrl+h` : Aller au composant, volet ou colonne de gauche (`nav.paneLeft`)
- `Ctrl+l` : Aller au composant, volet ou colonne de droite (`nav.paneRight`)
- `Ctrl+j` : Aller au composant, volet ou section du bas (`nav.paneDown`)
- `Ctrl+k` : Aller au composant, volet ou section du haut (`nav.paneUp`)

Les touches `j` et `k` seules sont strictement reservees au defilement interne ou a la selection d'elements a l'interieur d'une meme liste ou d'un meme composant.
Tout nouveau panneau, ecran scinde, explorateur multi-colonnes ou vue sous forme de grille DOIT brancher les commandes `nav.paneLeft`, `nav.paneRight`, `nav.paneDown`, `nav.paneUp` via `useShortcut`.

### Configuration des Themes

Tous les themes de couleurs sont declares dans `src/config/themes.json`.
Pour ajouter un nouveau theme, ajouter simplement un objet avec `id`, `name`, `bg`, `bgDark`, `bgHighlight`, `border`, `fg`, `accent` dans ce fichier sans toucher au code TypeScript.
