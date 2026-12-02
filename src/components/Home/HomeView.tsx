import React, { useState } from 'react';
import {
  Search,
  Sliders,
  Columns,
  Terminal,
  Keyboard,
  Globe,
  Layers,
  Zap,
  FolderGit2,
  FileText,
  FileSpreadsheet,
  Folder,
  Compass,
  Plus,
  CornerDownLeft,
  CheckCircle2,
  Palette,
  Trophy,
  Cloud,
} from 'lucide-react';
import { getKeybindingDisplay } from '../../services/shortcuts';
import { useShortcut } from '../../hooks/useShortcut';
import { TabItem, WorkspaceInfo } from '../../types';

interface HomeViewProps {
  onOpenPicker: () => void;
  onOpenSettings: () => void;
  onOpenThemePicker?: () => void;
  onOpenDocs?: () => void;
  onOpenExplorer?: () => void;
  onOpenEditor?: () => void;
  onOpenMarkdown?: () => void;
  onOpenPdf?: () => void;
  onOpenChess?: () => void;
  onOpenCloud?: () => void;
  onSplitVertical?: () => void;
  isSplitView?: boolean;
  tabs?: TabItem[];
  activeTabId?: string;
  onSelectTab?: (id: string) => void;
  onNewTab?: () => void;
  currentWorkspace?: WorkspaceInfo;
  currentTheme?: string;
  vimMode?: 'NORMAL' | 'INSERT' | 'VISUAL';
  isActive?: boolean;
}

interface FeatureCard {
  id: string;
  title: string;
  description: string;
  shortcut: string;
  icon: React.ReactNode;
  category: string;
  action: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  onOpenPicker,
  onOpenSettings,
  onOpenThemePicker,
  onOpenDocs,
  onOpenExplorer,
  onOpenEditor,
  onOpenMarkdown,
  onOpenPdf,
  onOpenChess,
  onOpenCloud,
  onSplitVertical,
  isSplitView = false,
  tabs = [],
  activeTabId,
  onSelectTab,
  onNewTab,
  currentWorkspace,
  currentTheme = 'tokyo-night',
  vimMode = 'NORMAL',
  isActive = true,
}) => {
  const [testInputValue, setTestInputValue] = useState('');
  const [lastAction, setLastAction] = useState('Pret');
  const [selectedCardIndex, setSelectedCardIndex] = useState<number>(0);

  const recordAction = (name: string, handler?: () => void) => {
    console.log(`LOG_DASHBOARD_${name.toUpperCase().replace(/\s+/g, '_')}`);
    setLastAction(name);
    if (handler) {
      handler();
    }
  };

  const featureCards: FeatureCard[] = [
    {
      id: 'cloud',
      title: 'Coffre Cloud Notes',
      description: 'Notes Markdown, images protegees et synchro hors-ligne via Rust',
      shortcut: getKeybindingDisplay('cloud.open') || 'Space v o',
      icon: <Cloud size={16} style={{ color: 'var(--accent-blue)' }} />,
      category: 'Donnees',
      action: () => recordAction('Coffre Cloud Notes', onOpenCloud),
    },
    {
      id: 'chess',
      title: 'Module Échecs & Analyse',
      description: 'Analyse Stockfish locale, échiquier interactif et parties Chess.com',
      shortcut: getKeybindingDisplay('chess.open') || 'Space v c',
      icon: <Trophy size={16} style={{ color: 'var(--accent-blue)' }} />,
      category: 'Outils',
      action: () => recordAction('Module Echecs', onOpenChess),
    },
    {
      id: 'explorer',
      title: 'Explorateur Yazi / Superfile',
      description: 'Explorateur Miller 3 colonnes pour systeme de fichiers',
      shortcut: getKeybindingDisplay('explorer.open') || 'Space e',
      icon: <FolderGit2 size={16} style={{ color: 'var(--accent-blue)' }} />,
      category: 'Fichiers',
      action: () => recordAction('Explorateur Fichiers', onOpenExplorer),
    },
    {
      id: 'editor',
      title: 'Editeur Neovim',
      description: 'Edition de texte et code avec keybinds Vim et commandes Ex',
      shortcut: getKeybindingDisplay('editor.open') || 'Space v e',
      icon: <FileText size={16} style={{ color: 'var(--nvim-green)' }} />,
      category: 'Fichiers',
      action: () => recordAction('Editeur Neovim', onOpenEditor),
    },
    {
      id: 'markdown',
      title: 'Visualiseur Markdown',
      description: 'Rendu riche GFM, éditeur brut et table des matières dynamique',
      shortcut: getKeybindingDisplay('markdown.open') || 'Space v m',
      icon: <FileText size={16} style={{ color: 'var(--nvim-cyan)' }} />,
      category: 'Donnees',
      action: () => recordAction('Visualiseur Markdown', onOpenMarkdown),
    },
    {
      id: 'pdf',
      title: 'Visualiseur PDF',
      description: 'Lecteur PDF vectoriel plein écran avec zoom et rotation',
      shortcut: getKeybindingDisplay('pdf.open') || 'Space v p',
      icon: <FileSpreadsheet size={16} style={{ color: 'var(--nvim-orange)' }} />,
      category: 'Donnees',
      action: () => recordAction('Visualiseur PDF', onOpenPdf),
    },
    {
      id: 'picker',
      title: 'Palette Telescope',
      description: 'Recherche floue de fichiers, buffers et commandes',
      shortcut: getKeybindingDisplay('picker.open') || 'Space f f',
      icon: <Search size={16} style={{ color: 'var(--accent-blue)' }} />,
      category: 'Navigation',
      action: () => recordAction('Telescope Picker', onOpenPicker),
    },
    {
      id: 'buffers',
      title: 'Navigation d\'onglets',
      description: 'Bascule rapide entre buffers ouverts',
      shortcut: 'H / L',
      icon: <Layers size={16} style={{ color: 'var(--nvim-green)' }} />,
      category: 'Navigation',
      action: () => recordAction('Parcourir les onglets'),
    },
    {
      id: 'split',
      title: isSplitView ? 'Fermer la division' : 'Division d\'ecran (:vsplit)',
      description: 'Partition verticale pour affichage multi-panneaux',
      shortcut: getKeybindingDisplay('window.splitVertical') || 'Space w v',
      icon: <Columns size={16} style={{ color: 'var(--nvim-cyan)' }} />,
      category: 'Navigation',
      action: () => recordAction('Split Vertical', onSplitVertical),
    },
    {
      id: 'hints',
      title: 'Vimium Link Hints',
      description: 'Cibler et cliquer sur n\'importe quel element sans souris',
      shortcut: 'f',
      icon: <Zap size={16} style={{ color: 'var(--nvim-yellow)' }} />,
      category: 'Clavier-First',
      action: () => recordAction('Vimium Hints'),
    },
    {
      id: 'commandbar',
      title: 'Ligne de commande Vim',
      description: 'Invite d\'execution pour :tabnew, :colorscheme, :q',
      shortcut: ':',
      icon: <Terminal size={16} style={{ color: 'var(--nvim-magenta)' }} />,
      category: 'Clavier-First',
      action: () => recordAction('Ligne de Commande'),
    },
    {
      id: 'whichkey',
      title: 'Which-Key Navigator',
      description: 'Menu flottant contextuel dynamique des raccourcis',
      shortcut: '<Space>',
      icon: <Compass size={16} style={{ color: 'var(--accent-blue)' }} />,
      category: 'Clavier-First',
      action: () => recordAction('Which Key Menu'),
    },
    {
      id: 'theme',
      title: 'Sélecteur de Thèmes',
      description: 'Palettes Tokyo Night, Catppuccin, Nord, Gruvbox, OLED (:colorscheme)',
      shortcut: getKeybindingDisplay('theme.open') || 'Space t t',
      icon: <Palette size={16} style={{ color: 'var(--nvim-orange)' }} />,
      category: 'Apparence',
      action: () => recordAction('Selecteur de Themes', onOpenThemePicker || onOpenSettings),
    },
    {
      id: 'settings',
      title: 'Paramètres',
      description: 'Configuration générale, interface, raccourcis et système (:settings)',
      shortcut: getKeybindingDisplay('settings.open') || 'Space t s',
      icon: <Sliders size={16} style={{ color: 'var(--accent-blue)' }} />,
      category: 'Systeme',
      action: () => recordAction('Parametres Officiels', onOpenSettings),
    },
    {
      id: 'newtab',
      title: 'Nouveau Buffer',
      description: 'Creer un nouvel onglet de travail (:tabnew)',
      shortcut: getKeybindingDisplay('tab.new') || 'Space t n',
      icon: <Plus size={16} style={{ color: 'var(--nvim-green)' }} />,
      category: 'Systeme',
      action: () => recordAction('Nouvel Onglet', onNewTab),
    },
  ];

  const totalCards = featureCards.length;

  useShortcut('nav.paneLeft', () => {
    if (!isActive) return;
    console.log("LOG_HOME_GRID_LEFT");
    setSelectedCardIndex((prev) => (prev - 1 + totalCards) % totalCards);
  });

  useShortcut('nav.paneRight', () => {
    if (!isActive) return;
    console.log("LOG_HOME_GRID_RIGHT");
    setSelectedCardIndex((prev) => (prev + 1) % totalCards);
  });

  useShortcut('nav.paneDown', () => {
    if (!isActive) return;
    console.log("LOG_HOME_GRID_DOWN");
    setSelectedCardIndex((prev) => (prev + 2) % totalCards);
  });

  useShortcut('nav.paneUp', () => {
    if (!isActive) return;
    console.log("LOG_HOME_GRID_UP");
    setSelectedCardIndex((prev) => (prev - 2 + totalCards) % totalCards);
  });

  useShortcut('nav.down', () => {
    if (!isActive) return;
    console.log("LOG_HOME_NAV_DOWN");
    setSelectedCardIndex((prev) => (prev + 2) % totalCards);
  });

  useShortcut('nav.up', () => {
    if (!isActive) return;
    console.log("LOG_HOME_NAV_UP");
    setSelectedCardIndex((prev) => (prev - 2 + totalCards) % totalCards);
  });

  useShortcut('nav.select', () => {
    if (!isActive) return;
    console.log("LOG_HOME_GRID_SELECT");
    const target = featureCards[selectedCardIndex];
    if (target) {
      target.action();
    }
  });

  return (
    <div className="dashboard-container">
      <div className="dashboard-wrapper">
        <header className="dashboard-header">
          <div className="dashboard-ascii-art">
            {` __      ___           _______                      _       _       
 \\ \\    / (_)         |__   __|                    | |     | |      
  \\ \\  / / _ _ __ ___    | | ___ _ __ ___  _ __   | | __ _| |_ ___ 
   \\ \\/ / | | '_ \` _ \\   | |/ _ \\ '_ \` _ \\| '_ \\  | |/ _\` | __/ _ \\
    \\  /  | | | | | | |  | |  __/ | | | | | |_) | | | (_| | ||  __/
     \\/   |_|_| |_| |_|  |_|\\___|_| |_| |_| .__/  |_|\\__,_|\\__\\___|
                                          | |                      
                                          |_|                      `}
          </div>

          <div className="dashboard-pills-row">
            <div className="dashboard-pill">
              <FolderGit2 size={12} style={{ color: 'var(--accent-blue)' }} />
              <span>{currentWorkspace?.name || 'template'}</span>
              <span className="pill-divider">/</span>
              <span style={{ color: 'var(--accent-blue)' }}>{currentWorkspace?.gitBranch || 'main'}</span>
            </div>

            <div className="dashboard-pill">
              <span className={`mode-badge ${vimMode.toLowerCase()}`}>{vimMode}</span>
            </div>

            <div className="dashboard-pill">
              <Sliders size={12} style={{ color: 'var(--nvim-cyan)' }} />
              <span>{currentTheme}</span>
            </div>

            <div className="dashboard-pill">
              <Layers size={12} style={{ color: 'var(--nvim-green)' }} />
              <span>{tabs.length} onglet{tabs.length > 1 ? 's' : ''} actif{tabs.length > 1 ? 's' : ''}</span>
            </div>
          </div>
        </header>

        <section className="dashboard-search-section">
          <div
            className="dashboard-search-prompt"
            role="button"
            data-clickable="true"
            tabIndex={0}
            onClick={() => recordAction('Recherche Rapide Prompt', onOpenPicker)}
            title="Cliquez ou appuyez sur Space f f"
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1 }}>
              <Search size={15} style={{ color: 'var(--accent-blue)' }} />
              <span className="prompt-text">Rechercher des commandes, fichiers ou actions...</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="prompt-shortcut-badge">{getKeybindingDisplay('picker.open') || 'Space f f'}</span>
              <CornerDownLeft size={12} style={{ color: 'var(--nvim-comment)' }} />
            </div>
          </div>
        </section>

        <section className="dashboard-section">
          <div className="section-header-title">
            <span>FONCTIONNALITES PRINCIPALES</span>
            <span className="section-subtitle">Acces direct par cartes ou raccourcis clavier</span>
          </div>

          <div className="dashboard-grid">
            {featureCards.map((card, idx) => (
              <button
                key={card.id}
                onClick={() => {
                  setSelectedCardIndex(idx);
                  card.action();
                }}
                className={`feature-card ${selectedCardIndex === idx ? 'focused' : ''}`}
                data-clickable="true"
              >
                <div className="feature-card-header">
                  <div className="feature-card-icon-box">{card.icon}</div>
                  <span className="feature-card-shortcut">{card.shortcut}</span>
                </div>
                <div className="feature-card-title">{card.title}</div>
                <div className="feature-card-desc">{card.description}</div>
              </button>
            ))}
          </div>
        </section>

        {tabs.length > 0 && (
          <section className="dashboard-section">
            <div className="section-header-title">
              <span>BUFFERS ACTIFS</span>
              <span className="section-subtitle">Navigation rapide entre les pages ouvertes</span>
            </div>

            <div className="buffers-grid">
              {tabs.map((tab, idx) => {
                const isActive = tab.id === activeTabId;
                const quickKey = idx === 0 ? '&' : idx === 1 ? 'é' : idx === 2 ? '"' : idx === 3 ? "'" : idx === 4 ? '(' : `${idx + 1}`;

                return (
                  <div
                    key={tab.id}
                    onClick={() => {
                      recordAction(`Selection Buffer ${tab.title}`);
                      if (onSelectTab) onSelectTab(tab.id);
                    }}
                    className={`buffer-card ${isActive ? 'active' : ''}`}
                    data-clickable="true"
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className="buffer-num-badge">Space {quickKey}</span>
                      <Globe size={13} style={{ opacity: isActive ? 1 : 0.6 }} />
                      <span className="buffer-name">{tab.title}</span>
                    </div>
                    <span className="buffer-url">{tab.url}</span>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <section className="dashboard-section">
          <div className="section-header-title">
            <span>TEST DU MODE INSERT & ESCAPE</span>
            <span className="section-subtitle">Verification de la bascule de saisie Vim</span>
          </div>

          <div className="test-input-card">
            <div style={{ fontSize: '11px', color: 'var(--nvim-fg-dark)', lineHeight: '1.4' }}>
              Appuyez sur <strong style={{ color: 'var(--accent-blue)' }}>a</strong> ou <strong style={{ color: 'var(--accent-blue)' }}>i</strong> pour focus le champ et passer en mode <strong style={{ color: 'var(--nvim-green)' }}>INSERT</strong>. Appuyez sur <strong style={{ color: 'var(--accent-blue)' }}>Escape</strong> pour revenir en mode <strong style={{ color: 'var(--nvim-green)' }}>NORMAL</strong>.
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <input
                type="text"
                value={testInputValue}
                onChange={(e) => setTestInputValue(e.target.value)}
                placeholder="Tapez du texte ici pour tester le mode INSERT..."
                className="dashboard-text-input"
              />
              <span className={`inline-mode-tag ${vimMode.toLowerCase()}`}>{vimMode}</span>
            </div>
          </div>
        </section>

        <footer className="dashboard-footer">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Keyboard size={13} style={{ color: 'var(--accent-blue)' }} />
            <span>Touche Leader par defaut : <strong style={{ color: 'var(--accent-blue)' }}>Espace</strong></span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <CheckCircle2 size={13} style={{ color: 'var(--nvim-green)' }} />
            <span>Derniere action : {lastAction}</span>
          </div>
        </footer>
      </div>
    </div>
  );
};
