import React, { useState, useEffect, useRef } from 'react';
import { TabItem, ThemeId, PickerItem, WorkspaceInfo, Keybind, EditorCursorPosition } from './types';
import { THEME_PRESETS, DEFAULT_THEME_ID, THEMES_LIST } from './themePresets';
import { Bufferline } from './components/Bufferline';
import { Statusline } from './components/Statusline';
import { CommandBar } from './components/CommandBar';
import { WhichKey } from './components/WhichKey/WhichKey';
import { SnacksPicker } from './components/SnacksPicker';
import { SettingsModal } from './components/SettingsModal';
import { SettingsPage } from './components/SettingsPage/SettingsPage';
import { VimiumHintsOverlay } from './components/VimiumHints/VimiumHintsOverlay';
import { HomeView } from './components/Home/HomeView';
import { DocumentViewerPage } from './components/DocumentViewer/DocumentViewerPage';
import { MarkdownViewer } from './components/MarkdownViewer/MarkdownViewer';
import { PdfViewer } from './components/PdfViewer/PdfViewer';
import { FileExplorer } from './components/FileExplorer/FileExplorer';
import { NvimEditor } from './components/NvimEditor/NvimEditor';
import { ChessModule } from './features/chess';
import { CloudModule } from './features/cloud';
import defaultKeybindings from './config/keybindings.json';
import { getKeybindingDisplay, shortcutManager } from './services/shortcuts';

import { useGlobalShortcuts } from './hooks/useGlobalShortcuts';
import { useShortcut } from './hooks/useShortcut';
import { useWhichKey } from './hooks/useWhichKey';
import { loadAppSettings, saveAppSettings } from './services/settingsService';
import { editorBridge } from './services/editorBridge';

const DEFAULT_WORKSPACE: WorkspaceInfo = {
  path: 'C:/dev/template_tauri',
  name: 'template_tauri',
  gitBranch: 'main',
};

export const App: React.FC = () => {
  const [tabs, setTabs] = useState<TabItem[]>([
    { id: 'tab-1', title: 'Accueil', url: 'template://home', closable: false },
    { id: 'tab-2', title: 'Explorateur', url: 'template://files' },
    { id: 'tab-3', title: 'Markdown', url: 'template://markdown' },
    { id: 'tab-4', title: 'Lecteur PDF', url: 'template://pdf' },
    { id: 'tab-5', title: 'Paramètres', url: 'template://settings' },
    { id: 'tab-6', title: 'Échecs', url: 'template://chess' },
    { id: 'tab-7', title: 'Cloud Notes', url: 'template://cloud' },
  ]);
  const [activeTabId, setActiveTabId] = useState<string>('tab-1');
  const [previousTabId, setPreviousTabId] = useState<string>('tab-1');
  const [selectedMarkdownPath, setSelectedMarkdownPath] = useState<string | undefined>();
  const [selectedPdfPath, setSelectedPdfPath] = useState<string | undefined>();

  const [isSplitView, setIsSplitView] = useState<boolean>(false);
  const [activePane, setActivePane] = useState<'left' | 'right'>('left');

  const [currentTheme, setCurrentTheme] = useState<ThemeId>(() => loadAppSettings().theme);
  const [isTransparent, setIsTransparent] = useState<boolean>(() => loadAppSettings().isTransparent);
  const [opacity, setOpacity] = useState<number>(() => loadAppSettings().opacity);

  const [vimMode, setVimMode] = useState<'NORMAL' | 'INSERT' | 'VISUAL'>('NORMAL');
  const editorModesRef = useRef<Record<string, 'NORMAL' | 'INSERT' | 'VISUAL'>>({});
  const activeTabIdRef = useRef<string>(activeTabId);
  activeTabIdRef.current = activeTabId;
  const [cursorPos, setCursorPos] = useState<EditorCursorPosition | undefined>(undefined);
  const [embedCursorPos, setEmbedCursorPos] = useState<EditorCursorPosition | undefined>(undefined);
  const [lastKeystroke, setLastKeystroke] = useState<string>('');

  const [isPickerOpen, setIsPickerOpen] = useState<boolean>(false);
  const [pickerTitle, setPickerTitle] = useState<string>('snacks.picker');
  const [pickerItems, setPickerItems] = useState<PickerItem[]>([]);

  const [isThemePickerOpen, setIsThemePickerOpen] = useState<boolean>(false);

  const [isCommandBarOpen, setIsCommandBarOpen] = useState<boolean>(false);
  const [commandBarValue, setCommandBarValue] = useState<string>('');

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];

  useEffect(() => {
    const preset = THEME_PRESETS[currentTheme] || THEME_PRESETS[DEFAULT_THEME_ID] || THEMES_LIST[0];
    if (!preset) return;
    const root = document.documentElement;

    const hexToRgba = (hex: string, alpha: number) => {
      const clean = hex.replace('#', '');
      const r = parseInt(clean.slice(0, 2), 16) || 0;
      const g = parseInt(clean.slice(2, 4), 16) || 0;
      const b = parseInt(clean.slice(4, 6), 16) || 0;
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    };

    const finalBg = isTransparent ? hexToRgba(preset.bg, opacity) : preset.bg;
    const finalBgDark = isTransparent ? hexToRgba(preset.bgDark, Math.min(1, opacity + 0.05)) : preset.bgDark;
    const finalBgHighlight = isTransparent ? hexToRgba(preset.bgHighlight, Math.min(1, opacity + 0.12)) : preset.bgHighlight;

    root.style.setProperty('--nvim-bg', finalBg);
    root.style.setProperty('--nvim-bg-dark', finalBgDark);
    root.style.setProperty('--nvim-bg-highlight', finalBgHighlight);
    root.style.setProperty('--nvim-border', preset.border);
    root.style.setProperty('--nvim-border-highlight', preset.border);
    root.style.setProperty('--nvim-fg', preset.fg);
    root.style.setProperty('--accent-blue', preset.accent);

    const rootEl = document.getElementById('root');
    if (rootEl) {
      if (isTransparent) {
        rootEl.style.backgroundColor = hexToRgba(preset.bgDark, opacity);
        rootEl.style.backdropFilter = `blur(${Math.max(4, Math.round(opacity * 20))}px)`;
        (rootEl.style as any).webkitBackdropFilter = `blur(${Math.max(4, Math.round(opacity * 20))}px)`;
      } else {
        rootEl.style.backgroundColor = preset.bgDark;
        rootEl.style.backdropFilter = 'none';
        (rootEl.style as any).webkitBackdropFilter = 'none';
      }
    }
  }, [currentTheme, isTransparent, opacity]);

  useEffect(() => {
    const handleFocusChange = () => {
      const activeEl = document.activeElement as HTMLElement | null;
      const isInsideNvimEditor = Boolean(activeEl?.closest('[data-nvim-editor="true"]'));
      if (isInsideNvimEditor && activeEl) {
        const isPanelInput = ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeEl.tagName);
        if (isPanelInput) {
          setVimMode('INSERT');
        } else if (activeTab.url.startsWith('template://editor')) {
          setVimMode(editorModesRef.current[activeTabIdRef.current] || 'NORMAL');
        } else {
          setVimMode(editorBridge.getState().mode);
        }
        return;
      }

      const isInput =
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.tagName === 'SELECT' ||
          activeEl.isContentEditable);

      setEmbedCursorPos(undefined);
      setVimMode(isInput ? 'INSERT' : 'NORMAL');
    };

    document.addEventListener('focusin', handleFocusChange);
    document.addEventListener('focusout', handleFocusChange);
    return () => {
      document.removeEventListener('focusin', handleFocusChange);
      document.removeEventListener('focusout', handleFocusChange);
    };
  }, [activeTab.url]);

  useEffect(() => {
    return editorBridge.subscribe((state) => {
      if (state.active) {
        setVimMode(state.mode);
        setEmbedCursorPos(state.cursorPos);
      } else {
        setEmbedCursorPos(undefined);
      }
    });
  }, []);

  useEffect(() => {
    if (!activeTab.url.startsWith('template://editor')) {
      setCursorPos(undefined);
      setEmbedCursorPos(undefined);
      setVimMode('NORMAL');
    } else {
      setVimMode(editorModesRef.current[activeTab.id] || 'NORMAL');
    }
  }, [activeTab.id, activeTab.url]);

  const {
    isOpen: isWhichKeyOpen,
    currentPath: whichKeyPath,
    currentItems: whichKeyItems,
    handleSelectKey: handleWhichKeySelect,
    closeWhichKey,
  } = useWhichKey(vimMode);

  useGlobalShortcuts(
    'space',
    vimMode,
    () => setVimMode('NORMAL'),
    (key) => setLastKeystroke(key)
  );

  const switchTab = (id: string) => {
    if (id !== activeTabId) {
      setPreviousTabId(activeTabId);
      setActiveTabId(id);
    }
  };

  const handleSelectTab = (id: string) => {
    console.log("LOG_TAB_SELECTED");
    switchTab(id);
  };

  const handleCloseTab = (id: string, force: boolean = false) => {
    console.log("LOG_TAB_CLOSED");
    if (tabs.length <= 1) return;
    const target = tabs.find((t) => t.id === id);
    if (target && target.closable === false) return;
    if (target && target.isDirty && !force) {
      const confirmed = window.confirm('Des modifications ne sont pas enregistrees. Fermer quand meme ?');
      if (!confirmed) return;
    }
    const remaining = tabs.filter((t) => t.id !== id);
    setTabs(remaining);
    if (activeTabId === id) {
      const fallbackId = remaining.some((t) => t.id === previousTabId && t.id !== id)
        ? previousTabId
        : remaining[0].id;
      setActiveTabId(fallbackId);
    }
  };

  const handleCloseOtherTabs = () => {
    console.log("LOG_CLOSE_OTHER_BUFFERS");
    const preserved = tabs.filter(
      (t) => t.id === activeTabId || t.closable === false
    );
    setTabs(preserved);
  };

  const handleNewTab = () => {
    console.log("LOG_NEW_TAB_CREATED");
    const newId = `tab-${Date.now()}`;
    const newTab: TabItem = {
      id: newId,
      title: `Page ${tabs.length + 1}`,
      url: `template://page-${tabs.length + 1}`,
    };
    setPreviousTabId(activeTabId);
    setTabs([...tabs, newTab]);
    setActiveTabId(newId);
  };

  const openOrSwitchTab = (preferredId: string, title: string, url: string) => {
    const existing = tabs.find((t) => t.url === url);
    if (existing) {
      switchTab(existing.id);
    } else {
      const newTab: TabItem = {
        id: `${preferredId}-${Date.now()}`,
        title,
        url,
      };
      setPreviousTabId(activeTabId);
      setTabs((prev) => [...prev, newTab]);
      setActiveTabId(newTab.id);
    }
  };

  const handleOpenExplorer = () => {
    console.log("LOG_APP_OPEN_EXPLORER");
    openOrSwitchTab('tab-files', 'Explorateur', 'template://files');
  };

  const handleOpenEditor = (filePath?: string) => {
    console.log(`LOG_APP_OPEN_EDITOR: ${filePath || 'empty'}`);
    if (filePath) {
      const existing = tabs.find(
        (t) => t.url.startsWith('template://editor') && t.filePath === filePath
      );
      if (existing) {
        switchTab(existing.id);
        return;
      }
      const shortName = filePath.split(/[\\/]/).pop() || 'Editeur';
      const newTab: TabItem = {
        id: `tab-editor-${Date.now()}`,
        title: shortName,
        url: `template://editor?path=${encodeURIComponent(filePath)}`,
        filePath,
        isDirty: false,
      };
      setPreviousTabId(activeTabId);
      setTabs((prev) => [...prev, newTab]);
      setActiveTabId(newTab.id);
      return;
    }

    const emptyEditor = tabs.find((t) => t.url === 'template://editor' && !t.filePath);
    if (emptyEditor) {
      switchTab(emptyEditor.id);
      return;
    }
    const newTab: TabItem = {
      id: `tab-editor-${Date.now()}`,
      title: 'Editeur',
      url: 'template://editor',
      isDirty: false,
    };
    setPreviousTabId(activeTabId);
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(newTab.id);
  };

  const handleOpenMarkdown = (filePath?: string) => {
    console.log(`LOG_APP_OPEN_MARKDOWN: ${filePath || 'default'}`);
    if (filePath) setSelectedMarkdownPath(filePath);
    openOrSwitchTab('tab-markdown', 'Markdown', 'template://markdown');
  };

  const handleOpenPdf = (filePath?: string) => {
    console.log(`LOG_APP_OPEN_PDF: ${filePath || 'default'}`);
    if (filePath) setSelectedPdfPath(filePath);
    openOrSwitchTab('tab-pdf', 'Lecteur PDF', 'template://pdf');
  };

  const handleOpenChess = () => {
    console.log("LOG_APP_OPEN_CHESS");
    openOrSwitchTab('tab-chess', 'Échecs', 'template://chess');
  };

  const handleOpenCloud = () => {
    console.log("LOG_APP_OPEN_CLOUD");
    openOrSwitchTab('tab-cloud', 'Cloud Notes', 'template://cloud');
  };

  const handleOpenDocs = () => {
    console.log("LOG_OPEN_DOCS");
    openOrSwitchTab('tab-docs', 'Documentation', 'template://docs');
  };

  const handleOpenSettings = () => {
    console.log("LOG_APP_OPEN_SETTINGS");
    openOrSwitchTab('tab-settings', 'Paramètres', 'template://settings');
  };

  const handleOpenThemePicker = () => {
    console.log("LOG_APP_OPEN_THEME_PICKER");
    setIsThemePickerOpen(true);
  };

  const handleSelectTheme = (theme: ThemeId) => {
    console.log("LOG_THEME_CHANGED");
    setCurrentTheme(theme);
    saveAppSettings({ theme });
  };

  const handleToggleTransparent = (val: boolean) => {
    console.log("LOG_TRANSPARENCY_CHANGED");
    setIsTransparent(val);
    saveAppSettings({ isTransparent: val });
  };

  const handleChangeOpacity = (val: number) => {
    console.log("LOG_OPACITY_CHANGED");
    setOpacity(val);
    saveAppSettings({ opacity: val });
  };

  const EXCLUDED_PICKER_COMMANDS = new Set([
    'ui.handleEscape',
    'nav.down',
    'nav.up',
    'nav.select',
    'nav.back',
    'nav.pageDown',
    'nav.pageUp',
    'vim.insertOrFocusInput',
  ]);

  const getCommandCategory = (commandId: string): 'command' | 'setting' | 'action' => {
    if (commandId.startsWith('settings.') || commandId.startsWith('theme.')) return 'setting';
    if (commandId.startsWith('view.') || commandId.startsWith('explorer.') || commandId.startsWith('editor.') || commandId.startsWith('chess.') || commandId.startsWith('cloud.')) return 'action';
    return 'command';
  };

  const buildStandardPickerItems = (): PickerItem[] => {
    const bufferItems: PickerItem[] = tabs.map((t, index) => ({
      id: `buffer-${t.id}`,
      title: `Buffer ${index + 1}: ${t.title}`,
      subtitle: t.url,
      category: 'buffer' as const,
      preview: {
        type: 'text' as const,
        content: `Buffer #${index + 1}\nID: ${t.id}\nTitre: ${t.title}\nURL: ${t.url}\nActif: ${t.id === activeTabId ? 'Oui' : 'Non'}`,
      },
    }));

    const commandItems: PickerItem[] = (defaultKeybindings as Keybind[])
      .filter((entry) => !EXCLUDED_PICKER_COMMANDS.has(entry.command))
      .map((entry) => {
        const shortcutDisplay = getKeybindingDisplay(entry.command);
        return {
          id: `cmd-${entry.command}`,
          title: entry.name || entry.command,
          subtitle: shortcutDisplay ? `Raccourci: ${shortcutDisplay}` : entry.command,
          category: getCommandCategory(entry.command),
          actionCommand: entry.command,
          preview: {
            type: 'text' as const,
            content: `Commande: ${entry.command}\nDescription: ${entry.name || entry.command}\nRaccourci: ${shortcutDisplay || 'Aucun'}`,
          },
        };
      });

    return [...bufferItems, ...commandItems];
  };

  const openPickerWithItems = (title: string, items: PickerItem[]) => {
    setPickerTitle(title);
    setPickerItems(items);
    setIsPickerOpen(true);
  };

  useShortcut('ui.handleEscape', () => {
    console.log("LOG_ESCAPE_TRIGGERED");
    if (isPickerOpen) setIsPickerOpen(false);
    if (isThemePickerOpen) setIsThemePickerOpen(false);
    if (isCommandBarOpen) setIsCommandBarOpen(false);
    if (isWhichKeyOpen) closeWhichKey();
    setVimMode('NORMAL');
  });

  useShortcut('picker.open', () => {
    console.log("LOG_PICKER_OPEN");
    openPickerWithItems('snacks.picker (Tous)', buildStandardPickerItems());
  });

  useShortcut('picker.buffers', () => {
    console.log("LOG_PICKER_BUFFERS_OPEN");
    const bufferItems: PickerItem[] = tabs.map((t, index) => ({
      id: `buffer-${t.id}`,
      title: `Buffer ${index + 1}: ${t.title}`,
      subtitle: t.url,
      category: 'buffer',
      preview: {
        type: 'text',
        content: `Buffer #${index + 1}\nID: ${t.id}\nTitre: ${t.title}\nURL: ${t.url}\nActif: ${t.id === activeTabId ? 'Oui' : 'Non'}`,
      },
    }));
    openPickerWithItems('snacks.picker (Buffers)', bufferItems);
  });

  useShortcut('picker.commands', () => {
    console.log("LOG_PICKER_COMMANDS_OPEN");
    const commandItems: PickerItem[] = buildStandardPickerItems().filter(
      (item) => item.category === 'command' || item.category === 'setting' || item.category === 'action'
    );
    openPickerWithItems('snacks.picker (Commandes)', commandItems);
  });

  useShortcut('view.home', () => {
    console.log("LOG_APP_OPEN_HOME");
    openOrSwitchTab('tab-home', 'Accueil', 'template://home');
  });

  useShortcut('settings.open', handleOpenSettings);
  useShortcut('theme.open', handleOpenThemePicker);

  useShortcut('tab.new', handleNewTab);

  useShortcut('tab.close', () => {
    handleCloseTab(activeTabId);
  });

  useShortcut('buffer.delete', () => {
    console.log("LOG_BUFFER_DELETE");
    handleCloseTab(activeTabId);
  });

  useShortcut('buffer.deleteOthers', () => {
    console.log("LOG_BUFFER_DELETE_OTHERS");
    handleCloseOtherTabs();
  });

  useShortcut('buffer.switchOther', () => {
    console.log("LOG_BUFFER_SWITCH_OTHER");
    if (previousTabId && previousTabId !== activeTabId && tabs.some((t) => t.id === previousTabId)) {
      switchTab(previousTabId);
    }
  });

  useShortcut('tab.next', () => {
    const idx = tabs.findIndex((t) => t.id === activeTabId);
    if (idx !== -1) {
      const nextIdx = (idx + 1) % tabs.length;
      switchTab(tabs[nextIdx].id);
    }
  });

  useShortcut('tab.prev', () => {
    const idx = tabs.findIndex((t) => t.id === activeTabId);
    if (idx !== -1) {
      const prevIdx = (idx - 1 + tabs.length) % tabs.length;
      switchTab(tabs[prevIdx].id);
    }
  });

  useShortcut('tab.select1', () => tabs[0] && switchTab(tabs[0].id));
  useShortcut('tab.select2', () => tabs[1] && switchTab(tabs[1].id));
  useShortcut('tab.select3', () => tabs[2] && switchTab(tabs[2].id));
  useShortcut('tab.select4', () => tabs[3] && switchTab(tabs[3].id));
  useShortcut('tab.select5', () => tabs[4] && switchTab(tabs[4].id));
  useShortcut('explorer.open', handleOpenExplorer);
  useShortcut('editor.open', () => handleOpenEditor());
  useShortcut('markdown.open', () => handleOpenMarkdown());
  useShortcut('pdf.open', () => handleOpenPdf());
  useShortcut('chess.open', handleOpenChess);
  useShortcut('cloud.open', handleOpenCloud);
  useShortcut('doc.openPdf', () => handleOpenPdf());
  useShortcut('doc.openViewer', handleOpenDocs);

  useShortcut('window.splitVertical', () => {
    console.log("LOG_TOGGLE_SPLIT_VIEW");
    setIsSplitView((prev) => !prev);
  });

  useShortcut('window.closeSplit', () => {
    console.log("LOG_CLOSE_SPLIT_VIEW");
    setIsSplitView(false);
    setActivePane('left');
  });

  useShortcut('window.delete', () => {
    console.log("LOG_WINDOW_DELETE");
    if (isSplitView) {
      setIsSplitView(false);
      setActivePane('left');
    } else {
      handleCloseTab(activeTabId);
    }
  });

  useShortcut('window.switchPane', () => {
    console.log("LOG_SWITCH_ACTIVE_PANE");
    setActivePane((prev) => (prev === 'left' ? 'right' : 'left'));
  });

  useShortcut('nav.paneLeft', () => {
    console.log("LOG_PANE_NAV_LEFT");
    if (isSplitView) {
      setActivePane('left');
    }
  });

  useShortcut('nav.paneRight', () => {
    console.log("LOG_PANE_NAV_RIGHT");
    if (isSplitView) {
      setActivePane('right');
    }
  });

  useShortcut('nav.paneDown', () => {
    console.log("LOG_PANE_NAV_DOWN");
    if (isSplitView) {
      setActivePane('right');
    }
  });

  useShortcut('nav.paneUp', () => {
    console.log("LOG_PANE_NAV_UP");
    if (isSplitView) {
      setActivePane('left');
    }
  });

  useShortcut('commandbar.open', () => {
    console.log("LOG_COMMANDBAR_OPEN");
    setIsCommandBarOpen(true);
    setCommandBarValue('');
  });

  const handleCommandBarSubmit = (cmd: string) => {
    console.log(`LOG_COMMAND_SUBMIT_${cmd.trim()}`);
    setIsCommandBarOpen(false);

    const clean = cmd.trim();
    if (clean === ':tabnew' || clean === 'tabnew') {
      handleNewTab();
    } else if (clean === ':home' || clean === 'home') {
      openOrSwitchTab('tab-home', 'Accueil', 'template://home');
    } else if (clean === ':e' || clean === ':explore' || clean === ':yazi' || clean === ':superfile' || clean === 'e' || clean === 'explore') {
      handleOpenExplorer();
    } else if (clean === ':edit' || clean === ':nvim' || clean === 'edit' || clean === 'nvim') {
      handleOpenEditor();
    } else if (clean === ':w' || clean === 'w') {
      shortcutManager.trigger('editor.save');
    } else if (clean === ':md' || clean === ':markdown' || clean === 'md' || clean === 'markdown') {
      handleOpenMarkdown();
    } else if (clean === ':pdf' || clean === 'pdf') {
      handleOpenPdf();
    } else if (clean === ':chess' || clean === 'chess') {
      handleOpenChess();
    } else if (clean === ':cloud' || clean === 'cloud' || clean === ':notes' || clean === 'notes') {
      handleOpenCloud();
    } else if (clean === ':docs' || clean === ':doc' || clean === 'docs' || clean === 'doc') {
      handleOpenDocs();
    } else if (clean === ':colorscheme' || clean === 'colorscheme' || clean === ':theme' || clean === 'theme') {
      setIsThemePickerOpen(true);
    } else if (clean === ':settings' || clean === 'settings' || clean === ':set' || clean === 'set' || clean === ':options' || clean === 'options') {
      handleOpenSettings();
    } else if (clean === ':vsplit' || clean === 'vsplit') {
      setIsSplitView(true);
    } else if (clean === ':only' || clean === 'only') {
      setIsSplitView(false);
    } else if (clean === ':bd' || clean === ':bdelete' || clean === 'bd' || clean === 'bdelete') {
      handleCloseTab(activeTabId);
    } else if (clean === ':bo' || clean === ':bother' || clean === 'bo' || clean === 'bother') {
      handleCloseOtherTabs();
    } else if (clean === ':bnext' || clean === 'bnext') {
      const idx = tabs.findIndex((t) => t.id === activeTabId);
      if (idx !== -1) switchTab(tabs[(idx + 1) % tabs.length].id);
    } else if (clean === ':bprev' || clean === 'bprev') {
      const idx = tabs.findIndex((t) => t.id === activeTabId);
      if (idx !== -1) switchTab(tabs[(idx - 1 + tabs.length) % tabs.length].id);
    } else if (clean === ':q' || clean === 'q') {
      if (isThemePickerOpen) setIsThemePickerOpen(false);
      else if (isPickerOpen) setIsPickerOpen(false);
      else if (isSplitView) setIsSplitView(false);
      else handleCloseTab(activeTabId);
    }
  };

  const handlePickerSelect = (item: PickerItem) => {
    console.log(`LOG_PICKER_SELECTED_${item.id}`);
    setIsPickerOpen(false);

    if (item.actionCommand) {
      shortcutManager.trigger(item.actionCommand);
    } else if (item.category === 'buffer') {
      const tabId = item.id.startsWith('buffer-') ? item.id.slice(7) : item.id;
      switchTab(tabId);
    }
  };

  return (
    <div className="app-container">
      <Bufferline
        tabs={tabs}
        activeTabId={activeTabId}
        onSelectTab={handleSelectTab}
        onCloseTab={handleCloseTab}
        onNewTab={handleNewTab}
        onOpenSettings={handleOpenSettings}
        onOpenPicker={() => openPickerWithItems('snacks.picker', buildStandardPickerItems())}
        isSplitView={isSplitView}
        onSplitVertical={() => setIsSplitView((prev) => !prev)}
        onCloseSplit={() => setIsSplitView(false)}
      />

      <main className={`main-content ${isSplitView ? 'is-split' : ''}`}>
        <div
          className={`pane-view ${isSplitView && activePane === 'left' ? 'active-pane' : ''}`}
          onClick={() => setActivePane('left')}
        >
          <div
            style={{
              display: activeTab.url === 'template://files' ? 'flex' : 'none',
              width: '100%',
              height: '100%',
              flexDirection: 'column',
            }}
          >
            <FileExplorer
              isActive={activeTab.url === 'template://files'}
              onOpenMarkdown={handleOpenMarkdown}
              onOpenPdf={handleOpenPdf}
              onOpenFile={handleOpenEditor}
            />
          </div>

          {tabs
            .filter((t) => t.url.startsWith('template://editor'))
            .map((editorTab) => {
              const isEditorActive = activeTab.id === editorTab.id;
              return (
                <div
                  key={editorTab.id}
                  style={{
                    display: isEditorActive ? 'flex' : 'none',
                    width: '100%',
                    height: '100%',
                    flexDirection: 'column',
                  }}
                >
                  <NvimEditor
                    filePath={editorTab.filePath}
                    isActive={isEditorActive}
                    onFilePathChange={(newPath) => {
                      const shortName = newPath.split(/[\\/]/).pop() || 'Editeur';
                      setTabs((prev) =>
                        prev.map((t) =>
                          t.id === editorTab.id
                            ? {
                                ...t,
                                filePath: newPath,
                                title: shortName,
                                url: `template://editor?path=${encodeURIComponent(newPath)}`,
                              }
                            : t
                        )
                      );
                    }}
                    onModeChange={(mode) => {
                      editorModesRef.current[editorTab.id] = mode;
                      if (activeTabIdRef.current === editorTab.id) {
                        setVimMode(mode);
                      }
                    }}
                    onCursorChange={(pos) => {
                      if (activeTabId === editorTab.id) {
                        setCursorPos(pos);
                      }
                    }}
                    onDirtyChange={(dirty) => {
                      setTabs((prev) =>
                        prev.map((t) =>
                          t.id === editorTab.id ? { ...t, isDirty: dirty } : t
                        )
                      );
                    }}
                    onRequestClose={(force) => handleCloseTab(editorTab.id, force)}
                  />
                </div>
              );
            })}

          <div
            style={{
              display: activeTab.url === 'template://pdf' ? 'flex' : 'none',
              width: '100%',
              height: '100%',
              flexDirection: 'column',
            }}
          >
            <PdfViewer
              initialPath={selectedPdfPath}
            />
          </div>

          <div
            style={{
              display: activeTab.url === 'template://markdown' ? 'flex' : 'none',
              width: '100%',
              height: '100%',
              flexDirection: 'column',
            }}
          >
            <MarkdownViewer
              filePath={selectedMarkdownPath}
              isActive={activeTab.url === 'template://markdown'}
            />
          </div>

          <div
            style={{
              display: activeTab.url === 'template://chess' ? 'flex' : 'none',
              width: '100%',
              height: '100%',
              flexDirection: 'column',
            }}
          >
            <ChessModule isActive={activeTab.url === 'template://chess'} />
          </div>

          <div
            style={{
              display: activeTab.url === 'template://cloud' ? 'flex' : 'none',
              width: '100%',
              height: '100%',
              flexDirection: 'column',
            }}
          >
            <CloudModule
              isActive={activeTab.url === 'template://cloud'}
              onOpenAppSettings={handleOpenSettings}
            />
          </div>

          <div
            style={{
              display: activeTab.url === 'template://settings' ? 'flex' : 'none',
              width: '100%',
              height: '100%',
              flexDirection: 'column',
            }}
          >
            <SettingsPage
              currentTheme={currentTheme}
              onSelectTheme={handleSelectTheme}
              isTransparent={isTransparent}
              onToggleTransparent={handleToggleTransparent}
              opacity={opacity}
              onChangeOpacity={handleChangeOpacity}
              onOpenThemePicker={handleOpenThemePicker}
              isActive={activeTab.url === 'template://settings'}
            />
          </div>

          {activeTab.url === 'template://docs' ? (
            <DocumentViewerPage />
          ) : activeTab.url !== 'template://files' &&
            !activeTab.url.startsWith('template://editor') &&
            activeTab.url !== 'template://pdf' &&
            activeTab.url !== 'template://markdown' &&
            activeTab.url !== 'template://settings' &&
            activeTab.url !== 'template://chess' &&
            activeTab.url !== 'template://cloud' ? (
            <HomeView
              isActive={activeTab.url === 'template://home' || activeTab.url.startsWith('template://page-')}
              onOpenPicker={() => openPickerWithItems('snacks.picker', buildStandardPickerItems())}
              onOpenSettings={handleOpenSettings}
              onOpenThemePicker={handleOpenThemePicker}
              onSplitVertical={() => setIsSplitView((prev) => !prev)}
              isSplitView={isSplitView}
              tabs={tabs}
              activeTabId={activeTabId}
              onSelectTab={handleSelectTab}
              onNewTab={handleNewTab}
              currentWorkspace={DEFAULT_WORKSPACE}
              currentTheme={currentTheme}
              vimMode={vimMode}
              onOpenExplorer={handleOpenExplorer}
              onOpenEditor={() => handleOpenEditor()}
              onOpenMarkdown={() => handleOpenMarkdown()}
              onOpenPdf={() => handleOpenPdf()}
              onOpenChess={handleOpenChess}
              onOpenCloud={handleOpenCloud}
            />
          ) : null}
        </div>

        {isSplitView && (
          <div
            className={`pane-view ${activePane === 'right' ? 'active-pane' : ''}`}
            onClick={() => setActivePane('right')}
          >
            <div style={{ padding: '24px', height: '100%', overflowY: 'auto' }}>
              <div
                style={{
                  background: 'var(--nvim-bg)',
                  border: '1px solid var(--nvim-border)',
                  borderRadius: '4px',
                  padding: '24px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                }}
              >
                <h2 style={{ fontSize: '15px', color: 'var(--accent-blue)', margin: 0 }}>
                  Panneau Secondaire (:vsplit)
                </h2>
                <p style={{ fontSize: '12px', color: 'var(--nvim-comment)', lineHeight: '1.5' }}>
                  Ce panneau illustre le partitionnement d'ecran multi-buffers Neovim. Appuyez sur <strong style={{ color: 'var(--nvim-cyan)' }}>Space w w</strong> pour changer de panneau actif, ou <strong style={{ color: 'var(--nvim-cyan)' }}>Space w c</strong> pour fermer.
                </p>
              </div>
            </div>
          </div>
        )}
      </main>

      <CommandBar
        isOpen={isCommandBarOpen}
        value={commandBarValue}
        onChange={setCommandBarValue}
        onSubmit={handleCommandBarSubmit}
        onClose={() => setIsCommandBarOpen(false)}
      />

      <Statusline
        currentUrl={activeTab.url}
        currentWorkspace={DEFAULT_WORKSPACE}
        mode={vimMode}
        lastKeystroke={lastKeystroke}
        cursorPos={activeTab.url.startsWith('template://editor') ? cursorPos : embedCursorPos}
      />

      <WhichKey
        isOpen={isWhichKeyOpen}
        currentPath={whichKeyPath}
        items={whichKeyItems}
        onSelectKey={handleWhichKeySelect}
        onClose={closeWhichKey}
      />

      <SnacksPicker
        isOpen={isPickerOpen}
        title={pickerTitle}
        items={pickerItems}
        onSelect={handlePickerSelect}
        onClose={() => setIsPickerOpen(false)}
      />

      <SettingsModal
        isOpen={isThemePickerOpen}
        onClose={() => setIsThemePickerOpen(false)}
        currentTheme={currentTheme}
        onSelectTheme={handleSelectTheme}
        isTransparent={isTransparent}
        onToggleTransparent={handleToggleTransparent}
        opacity={opacity}
        onChangeOpacity={handleChangeOpacity}
      />

      <VimiumHintsOverlay />
    </div>
  );
};
export default App;
