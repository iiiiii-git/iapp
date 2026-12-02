import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Cloud,
  FileText,
  Folder,
  FolderOpen,
  ChevronRight,
  ChevronDown,
  Image as ImageIcon,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Search,
  Upload,
  Eye,
  FileCode,
  Columns,
  Settings,
  Check,
  Copy,
  AlertTriangle,
  Wifi,
  WifiOff,
  BookOpen,
  ListTree,
  X,
} from 'lucide-react';
import cloudConfig from '../config/cloudConfig.json';
import {
  CloudAssetMetadata,
  CloudCacheInfo,
  CloudHealthStatus,
  CloudNoteMetadata,
  CloudSearchHit,
  CloudSettings,
  NoteData,
} from '../types/cloud.types';
import {
  checkCloudHealth,
  copyCloudNote,
  deleteCloudAsset,
  deleteCloudFolder,
  deleteCloudNote,
  fetchCloudNote,
  getCloudCacheInfo,
  listCloudAssets,
  listCloudNotes,
  loadCloudSettings,
  moveCloudFolder,
  moveCloudNote,
  saveCloudNote,
  saveCloudSettings,
  searchCloudNotes,
  subscribeCloudSettings,
  syncCloudVault,
  uploadCloudAssetFile,
} from '../services/cloudService';
import { CloudImage } from './CloudImage';
import { NvimCodeEditor } from '../../../components/NvimEditor/NvimCodeEditor';
import { useShortcut } from '../../../hooks/useShortcut';
import { shortcutManager } from '../../../services/shortcuts';

interface CloudVaultPageProps {
  isActive?: boolean;
  onOpenAppSettings?: () => void;
}

type CloudPane = 'editor' | 'explorer';
type ExplorerTab = 'notes' | 'assets';
type EditorViewMode = 'render' | 'source' | 'split';

interface TreeNode {
  id: string;
  name: string;
  path: string;
  type: 'folder' | 'file';
  depth: number;
  parentPath: string;
  noteMeta?: CloudNoteMetadata;
  children?: TreeNode[];
}

type TreeActionType = 'add' | 'newFolder' | 'delete' | 'move' | 'rename' | 'copy';

interface ActiveTreeAction {
  type: TreeActionType;
  targetPath: string;
  targetIsFolder: boolean;
  targetAsset?: CloudAssetMetadata;
  inputValue: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;
}

function buildNotesTree(notes: CloudNoteMetadata[], virtualFolders: string[]): TreeNode[] {
  interface MutableNode {
    name: string;
    path: string;
    type: 'folder' | 'file';
    noteMeta?: CloudNoteMetadata;
    children: Map<string, MutableNode>;
  }

  const root = new Map<string, MutableNode>();

  const ensureFolderChain = (segments: string[]) => {
    let level = root;
    let accum = '';
    for (const seg of segments) {
      accum = accum ? `${accum}/${seg}` : seg;
      if (!level.has(seg)) {
        level.set(seg, {
          name: seg,
          path: accum,
          type: 'folder',
          children: new Map(),
        });
      }
      level = level.get(seg)!.children;
    }
  };

  for (const folder of virtualFolders) {
    const clean = folder.replace(/^\/+|\/+$/g, '');
    if (!clean) continue;
    ensureFolderChain(clean.split('/').filter(Boolean));
  }

  for (const note of notes) {
    const parts = note.path.split('/').filter(Boolean);
    if (parts.length === 0) continue;

    let level = root;
    let accum = '';
    for (let i = 0; i < parts.length; i++) {
      const seg = parts[i];
      accum = accum ? `${accum}/${seg}` : seg;
      const isLast = i === parts.length - 1;

      if (isLast) {
        level.set(`file:${seg}`, {
          name: seg,
          path: note.path,
          type: 'file',
          noteMeta: note,
          children: new Map(),
        });
      } else {
        if (!level.has(seg)) {
          level.set(seg, {
            name: seg,
            path: accum,
            type: 'folder',
            children: new Map(),
          });
        }
        level = level.get(seg)!.children;
      }
    }
  }

  const toSortedArray = (
    map: Map<string, MutableNode>,
    depth: number,
    parentPath: string
  ): TreeNode[] => {
    const values = Array.from(map.values());
    values.sort((a, b) => {
      if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
      return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
    });

    return values.map((v) => ({
      id: `${v.type}:${v.path}`,
      name: v.name,
      path: v.path,
      type: v.type,
      depth,
      parentPath,
      noteMeta: v.noteMeta,
      children:
        v.type === 'folder' ? toSortedArray(v.children, depth + 1, v.path) : undefined,
    }));
  };

  return toSortedArray(root, 0, '');
}

function flattenTree(nodes: TreeNode[], expandedFolders: Set<string>): TreeNode[] {
  const flat: TreeNode[] = [];
  for (const node of nodes) {
    flat.push(node);
    if (node.type === 'folder' && expandedFolders.has(node.path) && node.children) {
      flat.push(...flattenTree(node.children, expandedFolders));
    }
  }
  return flat;
}

export const CloudVaultPage: React.FC<CloudVaultPageProps> = ({
  isActive = true,
  onOpenAppSettings,
}) => {
  const [settings, setSettings] = useState<CloudSettings>(() => loadCloudSettings());
  const [focusedPane, setFocusedPane] = useState<CloudPane>('explorer');
  const [explorerTab, setExplorerTab] = useState<ExplorerTab>('notes');
  const [viewMode, setViewMode] = useState<EditorViewMode>('split');
  const [showOutline, setShowOutline] = useState<boolean>(false);

  const [health, setHealth] = useState<CloudHealthStatus | null>(null);
  const [cacheInfo, setCacheInfo] = useState<CloudCacheInfo | null>(null);
  const [isOffline, setIsOffline] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [conflictError, setConflictError] = useState<string | null>(null);

  const [notes, setNotes] = useState<CloudNoteMetadata[]>([]);
  const [assets, setAssets] = useState<CloudAssetMetadata[]>([]);
  const [virtualFolders, setVirtualFolders] = useState<string[]>([]);
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(() => new Set());
  const [selectedIndex, setSelectedIndex] = useState<number>(0);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchHits, setSearchHits] = useState<CloudSearchHit[] | null>(null);

  const [activeNote, setActiveNote] = useState<NoteData | null>(null);
  const [draftContent, setDraftContent] = useState<string>('');
  const [isLoadingNote, setIsLoadingNote] = useState<boolean>(false);
  const [isSavingNote, setIsSavingNote] = useState<boolean>(false);

  const [selectedAsset, setSelectedAsset] = useState<CloudAssetMetadata | null>(null);
  const [copiedSnippet, setCopiedSnippet] = useState<boolean>(false);

  const [treeAction, setTreeAction] = useState<ActiveTreeAction | null>(null);

  const [isSettingsPopupOpen, setIsSettingsPopupOpen] = useState<boolean>(false);
  const [popupApiUrl, setPopupApiUrl] = useState<string>(() => loadCloudSettings().apiUrl);
  const [popupToken, setPopupToken] = useState<string>(() => loadCloudSettings().token);
  const [isTestingPopup, setIsTestingPopup] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const actionInputRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  const isDirty = activeNote !== null && draftContent !== activeNote.content;

  useEffect(() => {
    shortcutManager.setContext({
      cloudActive: isActive,
      cloudExplorerFocused:
        isActive &&
        focusedPane === 'explorer' &&
        !isSettingsPopupOpen &&
        treeAction === null,
    });
    return () => {
      shortcutManager.setContext({
        cloudActive: false,
        cloudExplorerFocused: false,
      });
    };
  }, [isActive, focusedPane, isSettingsPopupOpen, treeAction]);

  const treeActionKey = treeAction
    ? `${treeAction.type}:${treeAction.targetPath}`
    : null;

  useEffect(() => {
    if (!treeActionKey || treeAction?.type === 'delete') return;
    const timer = setTimeout(() => {
      const input = actionInputRef.current;
      if (!input) return;
      input.focus();
      if (treeAction?.type === 'add' || treeAction?.type === 'newFolder') {
        const len = input.value.length;
        input.setSelectionRange(len, len);
      } else {
        input.select();
      }
    }, 20);
    return () => clearTimeout(timer);
  }, [treeActionKey]);

  useEffect(() => {
    return subscribeCloudSettings(() => {
      const updated = loadCloudSettings();
      setSettings(updated);
      setPopupApiUrl(updated.apiUrl);
      setPopupToken(updated.token);
    });
  }, []);

  const refreshVaultData = useCallback(
    async (overrideSettings?: CloudSettings) => {
      const activeSettings = overrideSettings || settings;
      console.log('LOG_CLOUD_REFRESH_VAULT');
      setErrorMessage(null);

      try {
        const [healthRes, notesRes, assetsRes, cacheRes] = await Promise.all([
          checkCloudHealth(activeSettings.apiUrl, activeSettings.token),
          listCloudNotes(activeSettings.apiUrl, activeSettings.token),
          listCloudAssets(activeSettings.apiUrl, activeSettings.token),
          getCloudCacheInfo(),
        ]);

        setHealth(healthRes);
        setNotes(notesRes.notes);
        setAssets(assetsRes.assets);
        setCacheInfo(cacheRes);
        setIsOffline(!healthRes.online || notesRes.offline);
      } catch (err) {
        const msg = String(err);
        console.log('LOG_CLOUD_REFRESH_ERROR', msg);
        setErrorMessage(msg);
      }
    },
    [settings]
  );

  useEffect(() => {
    if (!isActive) return;
    refreshVaultData();
  }, [isActive, refreshVaultData]);

  const handleOpenNote = useCallback(
    async (notePath: string) => {
      console.log('LOG_CLOUD_OPEN_NOTE', notePath);
      setIsLoadingNote(true);
      setErrorMessage(null);
      setConflictError(null);
      setSelectedAsset(null);

      try {
        const loaded = await fetchCloudNote(settings.apiUrl, settings.token, notePath);
        setActiveNote(loaded);
        setDraftContent(loaded.content);
        setStatusMessage(loaded.from_cache ? 'Chargee depuis le cache' : 'Note synchronisee');
        const cacheRes = await getCloudCacheInfo();
        setCacheInfo(cacheRes);
      } catch (err) {
        const msg = String(err);
        console.log('LOG_CLOUD_OPEN_NOTE_ERROR', msg);
        setErrorMessage(msg);
      } finally {
        setIsLoadingNote(false);
      }
    },
    [settings.apiUrl, settings.token]
  );

  const handleSaveCurrentNote = useCallback(
    async (forceOverwrite: boolean = false) => {
      if (!activeNote) return;
      console.log('LOG_CLOUD_SAVE_NOTE', activeNote.path);
      setIsSavingNote(true);
      setErrorMessage(null);
      setConflictError(null);

      try {
        const expectedVer = forceOverwrite ? undefined : activeNote.version;
        const saved = await saveCloudNote(
          settings.apiUrl,
          settings.token,
          activeNote.path,
          draftContent,
          expectedVer
        );
        setActiveNote(saved);
        setDraftContent(saved.content);
        setStatusMessage('Note enregistree sur le Cloud');
        await refreshVaultData();
      } catch (err) {
        const msg = String(err);
        console.log('LOG_CLOUD_SAVE_NOTE_ERROR', msg);
        if (msg.startsWith('CONFLICT:')) {
          setConflictError(
            'Conflit de version detecte : la note a ete modifiee ailleurs depuis son ouverture.'
          );
        } else {
          setErrorMessage(msg);
        }
      } finally {
        setIsSavingNote(false);
      }
    },
    [activeNote, draftContent, settings.apiUrl, settings.token, refreshVaultData]
  );

  const handleSyncAll = useCallback(async () => {
    console.log('LOG_CLOUD_SYNC_ALL');
    setIsSyncing(true);
    setErrorMessage(null);

    try {
      const res = await syncCloudVault(settings.apiUrl, settings.token);
      setStatusMessage(
        `Synchro OK : ${res.synced_notes} note(s), ${res.synced_assets} image(s)`
      );
      if (res.errors.length > 0) {
        setErrorMessage(res.errors.join(' | '));
      }
      await refreshVaultData();
    } catch (err) {
      console.log('LOG_CLOUD_SYNC_ERROR', err);
      setErrorMessage(String(err));
    } finally {
      setIsSyncing(false);
    }
  }, [settings.apiUrl, settings.token, refreshVaultData]);

  const handleUploadFiles = async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return;
    console.log('LOG_CLOUD_UPLOAD_ASSETS', fileArray.length);
    setErrorMessage(null);

    try {
      const uploadedSnippets: string[] = [];
      for (const file of fileArray) {
        const res = await uploadCloudAssetFile(
          settings.apiUrl,
          settings.token,
          file,
          cloudConfig.defaultAssetsFolder
        );
        uploadedSnippets.push(res.markdown);
      }

      if (activeNote && uploadedSnippets.length > 0) {
        const insertion = `\n${uploadedSnippets.join('\n')}\n`;
        setDraftContent((prev) => `${prev}${insertion}`);
        setStatusMessage('Image importee et inseree');
      } else {
        setStatusMessage(`${uploadedSnippets.length} image(s) envoyee(s)`);
      }
      await refreshVaultData();
    } catch (err) {
      console.log('LOG_CLOUD_UPLOAD_ERROR', err);
      setErrorMessage(String(err));
    }
  };

  const handleSearchChange = async (value: string) => {
    setSearchQuery(value);
    if (!value.trim()) {
      setSearchHits(null);
      return;
    }
    if (explorerTab === 'notes') {
      try {
        const hits = await searchCloudNotes(settings.apiUrl, settings.token, value);
        setSearchHits(hits);
        setSelectedIndex(0);
      } catch (err) {
        console.log('LOG_CLOUD_SEARCH_ERROR', err);
      }
    }
  };

  const handleSavePopupSettings = async () => {
    console.log('LOG_CLOUD_SAVE_POPUP_SETTINGS');
    setIsTestingPopup(true);
    const saved = saveCloudSettings({
      apiUrl: popupApiUrl.trim() || cloudConfig.defaultApiUrl,
      token: popupToken.trim(),
    });
    setSettings(saved);
    try {
      await refreshVaultData(saved);
      setIsSettingsPopupOpen(false);
    } finally {
      setIsTestingPopup(false);
    }
  };

  const treeRoots = useMemo(
    () => buildNotesTree(notes, virtualFolders),
    [notes, virtualFolders]
  );

  const visibleTreeNodes = useMemo(
    () => flattenTree(treeRoots, expandedFolders),
    [treeRoots, expandedFolders]
  );

  const visibleAssets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return assets;
    return assets.filter((a) => a.path.toLowerCase().includes(q));
  }, [assets, searchQuery]);

  const isSearchMode = explorerTab === 'notes' && searchQuery.trim().length > 0 && searchHits !== null;
  const activeListLength =
    explorerTab === 'assets'
      ? visibleAssets.length
      : isSearchMode
      ? searchHits!.length
      : visibleTreeNodes.length;

  useEffect(() => {
    if (selectedIndex >= activeListLength) {
      setSelectedIndex(Math.max(0, activeListLength - 1));
    }
  }, [activeListLength, selectedIndex]);

  const getCurrentFolderPrefix = useCallback((): string => {
    if (explorerTab !== 'notes' || isSearchMode) return '';
    const node = visibleTreeNodes[selectedIndex];
    if (!node) return '';
    if (node.type === 'folder') return `${node.path}/`;
    return node.parentPath ? `${node.parentPath}/` : '';
  }, [explorerTab, isSearchMode, visibleTreeNodes, selectedIndex]);

  const getSelectedTarget = useCallback((): {
    path: string;
    isFolder: boolean;
    asset?: CloudAssetMetadata;
  } | null => {
    if (explorerTab === 'assets') {
      const asset = visibleAssets[selectedIndex];
      return asset ? { path: asset.path, isFolder: false, asset } : null;
    }
    if (isSearchMode) {
      const hit = searchHits?.[selectedIndex];
      return hit ? { path: hit.path, isFolder: false } : null;
    }
    const node = visibleTreeNodes[selectedIndex];
    return node ? { path: node.path, isFolder: node.type === 'folder' } : null;
  }, [explorerTab, isSearchMode, searchHits, visibleAssets, visibleTreeNodes, selectedIndex]);

  const expandFolderChain = (relPath: string) => {
    const parts = relPath.split('/').filter(Boolean);
    if (parts.length <= 1) return;
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      let accum = '';
      for (let i = 0; i < parts.length - 1; i++) {
        accum = accum ? `${accum}/${parts[i]}` : parts[i];
        next.add(accum);
      }
      return next;
    });
  };

  const executeTreeAction = async () => {
    if (!treeAction) return;
    const val = treeAction.inputValue.trim().replace(/\\/g, '/').replace(/^\/+/, '');
    setErrorMessage(null);

    try {
      if (treeAction.type === 'add' || treeAction.type === 'newFolder') {
        if (!val) return;
        const asFolder = treeAction.type === 'newFolder' || val.endsWith('/');
        if (asFolder) {
          const folderClean = val.replace(/\/+$/, '');
          if (!folderClean) return;
          console.log('LOG_CLOUD_TREE_CREATE_FOLDER', folderClean);
          setVirtualFolders((prev) =>
            prev.includes(folderClean) ? prev : [...prev, folderClean]
          );
          setExpandedFolders((prev) => new Set(prev).add(folderClean));
          setStatusMessage(`Dossier cree : ${folderClean}`);
        } else {
          console.log('LOG_CLOUD_TREE_CREATE_FILE', val);
          const created = await saveCloudNote(
            settings.apiUrl,
            settings.token,
            val,
            cloudConfig.defaultNoteTemplate,
            '0'
          );
          expandFolderChain(created.path);
          setActiveNote(created);
          setDraftContent(created.content);
          setSelectedAsset(null);
          setFocusedPane('editor');
          setStatusMessage(`Fichier cree : ${created.path}`);
          await refreshVaultData();
        }
      } else if (treeAction.type === 'delete') {
        console.log('LOG_CLOUD_TREE_DELETE', treeAction.targetPath);
        if (treeAction.targetAsset) {
          await deleteCloudAsset(settings.apiUrl, settings.token, treeAction.targetAsset.path);
          if (selectedAsset?.path === treeAction.targetAsset.path) {
            setSelectedAsset(null);
          }
          setStatusMessage(`Image supprimee : ${treeAction.targetAsset.path}`);
        } else if (treeAction.targetIsFolder) {
          await deleteCloudFolder(settings.apiUrl, settings.token, treeAction.targetPath, notes);
          setVirtualFolders((prev) =>
            prev.filter(
              (f) => f !== treeAction.targetPath && !f.startsWith(`${treeAction.targetPath}/`)
            )
          );
          if (activeNote && activeNote.path.startsWith(`${treeAction.targetPath}/`)) {
            setActiveNote(null);
            setDraftContent('');
          }
          setStatusMessage(`Dossier supprime : ${treeAction.targetPath}`);
        } else {
          const meta = notes.find((n) => n.path === treeAction.targetPath);
          await deleteCloudNote(
            settings.apiUrl,
            settings.token,
            treeAction.targetPath,
            meta?.version
          );
          if (activeNote?.path === treeAction.targetPath) {
            setActiveNote(null);
            setDraftContent('');
          }
          setStatusMessage(`Note supprimee : ${treeAction.targetPath}`);
        }
        await refreshVaultData();
      } else if (treeAction.type === 'move' || treeAction.type === 'rename') {
        if (!val || val === treeAction.targetPath) {
          setTreeAction(null);
          return;
        }
        console.log('LOG_CLOUD_TREE_MOVE_OR_RENAME', treeAction.targetPath, val);
        if (treeAction.targetIsFolder) {
          await moveCloudFolder(
            settings.apiUrl,
            settings.token,
            treeAction.targetPath,
            val,
            notes.map((n) => n.path)
          );
          setVirtualFolders((prev) =>
            prev.map((f) =>
              f === treeAction.targetPath
                ? val.replace(/\/+$/, '')
                : f.startsWith(`${treeAction.targetPath}/`)
                ? `${val.replace(/\/+$/, '')}/${f.slice(treeAction.targetPath.length + 1)}`
                : f
            )
          );
          if (activeNote && activeNote.path.startsWith(`${treeAction.targetPath}/`)) {
            const newOpenPath = `${val.replace(/\/+$/, '')}/${activeNote.path.slice(
              treeAction.targetPath.length + 1
            )}`;
            await handleOpenNote(newOpenPath);
          }
          setStatusMessage(`Dossier deplace vers ${val}`);
        } else {
          const moved = await moveCloudNote(
            settings.apiUrl,
            settings.token,
            treeAction.targetPath,
            val
          );
          expandFolderChain(moved.path);
          if (activeNote?.path === treeAction.targetPath) {
            setActiveNote(moved);
            setDraftContent(moved.content);
          }
          setStatusMessage(`Deplace vers ${moved.path}`);
        }
        await refreshVaultData();
      } else if (treeAction.type === 'copy') {
        if (!val || treeAction.targetIsFolder) {
          setTreeAction(null);
          return;
        }
        console.log('LOG_CLOUD_TREE_COPY', treeAction.targetPath, val);
        const copied = await copyCloudNote(
          settings.apiUrl,
          settings.token,
          treeAction.targetPath,
          val
        );
        expandFolderChain(copied.path);
        setStatusMessage(`Copie creee : ${copied.path}`);
        await refreshVaultData();
      }
      setTreeAction(null);
    } catch (err) {
      console.log('LOG_CLOUD_TREE_ACTION_ERROR', err);
      setErrorMessage(String(err));
    }
  };

  const headings = useMemo(() => {
    const lines = draftContent.split('\n');
    const list: Array<{ level: number; text: string; id: string }> = [];
    for (const line of lines) {
      const match = line.match(/^(#{1,3})\s+(.+)$/);
      if (match) {
        const level = match[1].length;
        const text = match[2].trim();
        const id = text.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        list.push({ level, text, id });
      }
    }
    return list;
  }, [draftContent]);

  /* Raccourcis globaux du module Cloud via useShortcut */
  useShortcut('cloud.settings', () => {
    if (!isActive) return;
    console.log('LOG_CLOUD_OPEN_SETTINGS_POPUP');
    setPopupApiUrl(settings.apiUrl);
    setPopupToken(settings.token);
    setIsSettingsPopupOpen((prev) => !prev);
  });

  useShortcut('ui.handleEscape', () => {
    if (!isActive) return;
    if (isSettingsPopupOpen) {
      console.log('LOG_CLOUD_CLOSE_SETTINGS_POPUP');
      setIsSettingsPopupOpen(false);
    }
    if (treeAction) {
      console.log('LOG_CLOUD_CANCEL_TREE_ACTION');
      setTreeAction(null);
    }
  });

  useShortcut('cloud.saveNote', () => {
    if (!isActive || !activeNote) return;
    handleSaveCurrentNote(false);
  });

  useShortcut('cloud.sync', () => {
    if (!isActive) return;
    handleSyncAll();
  });

  useShortcut('cloud.newNote', () => {
    if (!isActive || isSettingsPopupOpen) return;
    console.log('LOG_CLOUD_SHORTCUT_ADD');
    setFocusedPane('explorer');
    setExplorerTab('notes');
    setTreeAction({
      type: 'add',
      targetPath: '',
      targetIsFolder: false,
      inputValue: `${getCurrentFolderPrefix()}${cloudConfig.defaultNewNoteName}`,
    });
  });

  /* Navigation inter-panneaux (Explorateur a gauche, Editeur a droite) */
  useShortcut('nav.paneLeft', () => {
    if (!isActive || isSettingsPopupOpen || treeAction) return;
    console.log('LOG_CLOUD_PANE_LEFT_EXPLORER');
    const activeEl = document.activeElement as HTMLElement | null;
    if (activeEl?.closest('[data-nvim-editor="true"]')) {
      activeEl.blur();
    }
    setFocusedPane('explorer');
  });

  useShortcut('nav.paneRight', () => {
    if (!isActive || isSettingsPopupOpen || treeAction) return;
    console.log('LOG_CLOUD_PANE_RIGHT_EDITOR');
    setFocusedPane('editor');
  });

  /* Navigation dans l'explorateur de fichiers a droite */
  useShortcut('nav.down', () => {
    if (!isActive || isSettingsPopupOpen || treeAction) return;
    if (focusedPane === 'explorer' && activeListLength > 0) {
      setSelectedIndex((prev) => (prev + 1) % activeListLength);
    } else if (focusedPane === 'editor') {
      previewRef.current?.scrollBy({ top: 100, behavior: 'smooth' });
    }
  });

  useShortcut('nav.up', () => {
    if (!isActive || isSettingsPopupOpen || treeAction) return;
    if (focusedPane === 'explorer' && activeListLength > 0) {
      setSelectedIndex((prev) => (prev - 1 + activeListLength) % activeListLength);
    } else if (focusedPane === 'editor') {
      previewRef.current?.scrollBy({ top: -100, behavior: 'smooth' });
    }
  });

  useShortcut('nav.select', () => {
    if (!isActive || isSettingsPopupOpen) return;
    if (treeAction?.type === 'delete') {
      executeTreeAction();
      return;
    }
    if (treeAction || focusedPane !== 'explorer') return;

    if (explorerTab === 'assets') {
      const asset = visibleAssets[selectedIndex];
      if (asset) {
        console.log('LOG_CLOUD_SELECT_ASSET', asset.path);
        setSelectedAsset(asset);
        setFocusedPane('editor');
      }
      return;
    }

    if (isSearchMode) {
      const hit = searchHits?.[selectedIndex];
      if (hit) {
        handleOpenNote(hit.path);
        setFocusedPane('editor');
      }
      return;
    }

    const node = visibleTreeNodes[selectedIndex];
    if (!node) return;
    if (node.type === 'folder') {
      console.log('LOG_CLOUD_TOGGLE_FOLDER', node.path);
      setExpandedFolders((prev) => {
        const next = new Set(prev);
        if (next.has(node.path)) next.delete(node.path);
        else next.add(node.path);
        return next;
      });
    } else {
      handleOpenNote(node.path);
      setFocusedPane('editor');
    }
  });

  useShortcut('nav.back', () => {
    if (!isActive || isSettingsPopupOpen || treeAction || focusedPane !== 'explorer') return;
    if (explorerTab !== 'notes' || isSearchMode) return;
    const node = visibleTreeNodes[selectedIndex];
    if (!node) return;

    if (node.type === 'folder' && expandedFolders.has(node.path)) {
      console.log('LOG_CLOUD_COLLAPSE_FOLDER', node.path);
      setExpandedFolders((prev) => {
        const next = new Set(prev);
        next.delete(node.path);
        return next;
      });
      return;
    }

    if (node.parentPath) {
      const parentIdx = visibleTreeNodes.findIndex(
        (n) => n.type === 'folder' && n.path === node.parentPath
      );
      if (parentIdx !== -1) {
        setSelectedIndex(parentIdx);
      }
    }
  });

  /* Actions LazyVim Neo-tree sur le panneau Explorateur */
  useShortcut('cloud.treeAdd', () => {
    if (!isActive || isSettingsPopupOpen || treeAction) return;
    console.log('LOG_CLOUD_TREE_ADD');
    setFocusedPane('explorer');
    setExplorerTab('notes');
    setTreeAction({
      type: 'add',
      targetPath: '',
      targetIsFolder: false,
      inputValue: getCurrentFolderPrefix(),
    });
  });

  useShortcut('cloud.treeNewFolder', () => {
    if (!isActive || isSettingsPopupOpen || treeAction) return;
    console.log('LOG_CLOUD_TREE_NEW_FOLDER');
    setFocusedPane('explorer');
    setExplorerTab('notes');
    setTreeAction({
      type: 'newFolder',
      targetPath: '',
      targetIsFolder: true,
      inputValue: getCurrentFolderPrefix(),
    });
  });

  useShortcut('cloud.treeDelete', () => {
    if (!isActive || focusedPane !== 'explorer' || isSettingsPopupOpen || treeAction) return;
    const target = getSelectedTarget();
    if (!target) return;
    console.log('LOG_CLOUD_TREE_DELETE_PROMPT', target.path);
    setTreeAction({
      type: 'delete',
      targetPath: target.path,
      targetIsFolder: target.isFolder,
      targetAsset: target.asset,
      inputValue: '',
    });
  });

  useShortcut('cloud.treeMove', () => {
    if (!isActive || focusedPane !== 'explorer' || isSettingsPopupOpen || treeAction) return;
    const target = getSelectedTarget();
    if (!target || target.asset) return;
    console.log('LOG_CLOUD_TREE_MOVE_PROMPT', target.path);
    setTreeAction({
      type: 'move',
      targetPath: target.path,
      targetIsFolder: target.isFolder,
      inputValue: target.path,
    });
  });

  useShortcut('cloud.treeRename', () => {
    if (!isActive || focusedPane !== 'explorer' || isSettingsPopupOpen || treeAction) return;
    const target = getSelectedTarget();
    if (!target || target.asset) return;
    console.log('LOG_CLOUD_TREE_RENAME_PROMPT', target.path);
    setTreeAction({
      type: 'rename',
      targetPath: target.path,
      targetIsFolder: target.isFolder,
      inputValue: target.path,
    });
  });

  useShortcut('cloud.treeCopy', () => {
    if (!isActive || focusedPane !== 'explorer' || isSettingsPopupOpen || treeAction) return;
    const target = getSelectedTarget();
    if (!target || target.isFolder || target.asset) return;
    console.log('LOG_CLOUD_TREE_COPY_PROMPT', target.path);
    const suggested = target.path.endsWith('.md')
      ? `${target.path.slice(0, -3)}-copie.md`
      : `${target.path}-copie.md`;
    setTreeAction({
      type: 'copy',
      targetPath: target.path,
      targetIsFolder: false,
      inputValue: suggested,
    });
  });

  useShortcut('cloud.treeYankPath', () => {
    if (!isActive || focusedPane !== 'explorer' || isSettingsPopupOpen || treeAction) return;
    const target = getSelectedTarget();
    if (!target) return;
    console.log('LOG_CLOUD_TREE_YANK_PATH', target.path);
    const toCopy = target.asset
      ? `![${target.path.split('/').pop()}](/assets/${target.path})`
      : target.path;
    navigator.clipboard.writeText(toCopy);
    setStatusMessage(`Copie : ${toCopy}`);
  });

  useShortcut('cloud.treeUpload', () => {
    if (!isActive || focusedPane !== 'explorer' || isSettingsPopupOpen || treeAction) return;
    console.log('LOG_CLOUD_TREE_UPLOAD');
    fileInputRef.current?.click();
  });

  useShortcut('cloud.treeRefresh', () => {
    if (!isActive || focusedPane !== 'explorer' || isSettingsPopupOpen || treeAction) return;
    console.log('LOG_CLOUD_TREE_REFRESH');
    handleSyncAll();
  });

  const handleCopySnippet = (snippet: string) => {
    console.log('LOG_CLOUD_COPY_ASSET_MARKDOWN');
    navigator.clipboard.writeText(snippet);
    setCopiedSnippet(true);
    setTimeout(() => setCopiedSnippet(false), 1800);
  };

  const renderActionLabel = (type: TreeActionType): string => {
    switch (type) {
      case 'add':
        return 'Nouveau fichier ou dossier';
      case 'newFolder':
        return 'Nouveau dossier';
      case 'move':
        return 'Deplacer vers';
      case 'rename':
        return 'Renommer en';
      case 'copy':
        return 'Copier vers';
      case 'delete':
        return 'Confirmer la suppression';
    }
  };

  return (
    <div className="cloud-container">
      <input
        ref={fileInputRef}
        type="file"
        accept={cloudConfig.supportedAssetAccept}
        multiple
        style={{ display: 'none' }}
        onChange={(e) => {
          if (e.target.files) {
            handleUploadFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />

      <div className="cloud-grid-two-panes">
        {/* Colonne gauche : Explorateur arborescent style LazyVim Neo-tree */}
        <aside
          className={`panel cloud-explorer-left ${
            focusedPane === 'explorer' ? 'is-focused active' : ''
          }`}
          onClick={() => setFocusedPane('explorer')}
        >
          <div className="panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <FolderOpen size={14} />
              <span>EXPLORATEUR</span>
            </div>
            <div className="cloud-header-actions">
              <button
                className="cloud-icon-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  console.log('LOG_CLOUD_EXPLORER_ADD_BTN');
                  setExplorerTab('notes');
                  setTreeAction({
                    type: 'add',
                    targetPath: '',
                    targetIsFolder: false,
                    inputValue: getCurrentFolderPrefix(),
                  });
                }}
                title="Creer fichier ou dossier"
                data-clickable="true"
              >
                <Plus size={13} />
              </button>
              <button
                className="cloud-icon-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  console.log('LOG_CLOUD_EXPLORER_UPLOAD_BTN');
                  fileInputRef.current?.click();
                }}
                title="Envoyer une image"
                data-clickable="true"
              >
                <Upload size={13} />
              </button>
            </div>
          </div>

          <div className="cloud-tabs-row">
            <button
              className={`tab cloud-tab-btn ${explorerTab === 'notes' ? 'active is-focused' : ''}`}
              onClick={(e) => {
                e.stopPropagation();
                console.log('LOG_CLOUD_TAB_NOTES');
                setExplorerTab('notes');
                setSelectedIndex(0);
              }}
              data-clickable="true"
            >
              <FileText size={12} />
              <span>Fichiers ({notes.length})</span>
            </button>
            <button
              className={`tab cloud-tab-btn ${explorerTab === 'assets' ? 'active is-focused' : ''}`}
              onClick={(e) => {
                e.stopPropagation();
                console.log('LOG_CLOUD_TAB_ASSETS');
                setExplorerTab('assets');
                setSelectedIndex(0);
              }}
              data-clickable="true"
            >
              <ImageIcon size={12} />
              <span>Images ({assets.length})</span>
            </button>
          </div>

          <div className="cloud-search-box">
            <Search size={13} style={{ color: 'var(--nvim-comment)' }} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder={explorerTab === 'notes' ? 'Rechercher...' : 'Filtrer les images...'}
              className="cloud-search-input"
            />
            {searchQuery && (
              <button
                className="cloud-icon-btn"
                onClick={() => {
                  console.log('LOG_CLOUD_CLEAR_SEARCH');
                  handleSearchChange('');
                }}
                data-clickable="true"
              >
                <X size={12} />
              </button>
            )}
          </div>

          {treeAction && (
            <div className="callout cloud-tree-action-callout">
              <div className="cloud-section-label">{renderActionLabel(treeAction.type)}</div>
              {treeAction.type === 'delete' ? (
                <div className="cloud-delete-confirm-box">
                  <div className="cloud-delete-target">{treeAction.targetPath}</div>
                  <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
                    <button
                      className="cloud-danger-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        executeTreeAction();
                      }}
                      data-clickable="true"
                    >
                      <Trash2 size={12} />
                      <span>Supprimer</span>
                    </button>
                    <button
                      className="cloud-secondary-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        setTreeAction(null);
                      }}
                      data-clickable="true"
                    >
                      Annuler
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    executeTreeAction();
                  }}
                  style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}
                >
                  <input
                    ref={actionInputRef}
                    type="text"
                    value={treeAction.inputValue}
                    onChange={(e) =>
                      setTreeAction({ ...treeAction, inputValue: e.target.value })
                    }
                    className="cloud-input"
                    placeholder="chemin/fichier.md ou dossier/"
                  />
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button type="submit" className="cloud-primary-btn" data-clickable="true">
                      Valider
                    </button>
                    <button
                      type="button"
                      className="cloud-secondary-btn"
                      onClick={() => setTreeAction(null)}
                      data-clickable="true"
                    >
                      Annuler
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          <div className="panel-body cloud-list-body">
            {explorerTab === 'assets' ? (
              visibleAssets.length === 0 ? (
                <div className="cloud-empty-list">Aucune image enregistree.</div>
              ) : (
                visibleAssets.map((asset, idx) => {
                  const isSelected = focusedPane === 'explorer' && selectedIndex === idx;
                  const isOpen = selectedAsset?.path === asset.path;
                  return (
                    <div
                      key={asset.path}
                      className={`cloud-list-item ${isOpen ? 'is-open' : ''} ${
                        isSelected ? 'is-cursor' : ''
                      }`}
                      onClick={() => {
                        console.log('LOG_CLOUD_CLICK_ASSET', asset.path);
                        setSelectedIndex(idx);
                        setSelectedAsset(asset);
                      }}
                      data-clickable="true"
                    >
                      <span className="cloud-item-cursor">{isSelected ? '❯' : ''}</span>
                      <ImageIcon size={13} style={{ color: 'var(--nvim-cyan)', flexShrink: 0 }} />
                      <div className="cloud-item-info">
                        <div className="cloud-item-name">{asset.path}</div>
                        <div className="cloud-item-sub">{formatBytes(asset.size)}</div>
                      </div>
                    </div>
                  );
                })
              )
            ) : isSearchMode ? (
              searchHits!.length === 0 ? (
                <div className="cloud-empty-list">Aucun resultat.</div>
              ) : (
                searchHits!.map((hit, idx) => {
                  const isSelected = focusedPane === 'explorer' && selectedIndex === idx;
                  const isOpen = activeNote?.path === hit.path;
                  return (
                    <div
                      key={hit.path}
                      className={`cloud-list-item ${isOpen ? 'is-open' : ''} ${
                        isSelected ? 'is-cursor' : ''
                      }`}
                      onClick={() => {
                        setSelectedIndex(idx);
                        handleOpenNote(hit.path);
                      }}
                      data-clickable="true"
                    >
                      <span className="cloud-item-cursor">{isSelected ? '❯' : ''}</span>
                      <FileText size={13} style={{ color: 'var(--accent-blue)', flexShrink: 0 }} />
                      <div className="cloud-item-info">
                        <div className="cloud-item-name">{hit.path}</div>
                        <div className="cloud-item-sub">{hit.snippet}</div>
                      </div>
                    </div>
                  );
                })
              )
            ) : visibleTreeNodes.length === 0 ? (
              <div className="cloud-empty-list">
                {settings.token
                  ? 'Coffre vide.'
                  : 'Ouvrez les parametres Cloud pour vous connecter.'}
              </div>
            ) : (
              visibleTreeNodes.map((node, idx) => {
                const isSelected = focusedPane === 'explorer' && selectedIndex === idx;
                const isOpen = node.type === 'file' && activeNote?.path === node.path;
                const isExpanded = node.type === 'folder' && expandedFolders.has(node.path);

                return (
                  <div
                    key={node.id}
                    className={`cloud-list-item ${isOpen ? 'is-open' : ''} ${
                      isSelected ? 'is-cursor' : ''
                    }`}
                    style={{ paddingLeft: `${8 + node.depth * 14}px` }}
                    onClick={() => {
                      setSelectedIndex(idx);
                      if (node.type === 'folder') {
                        setExpandedFolders((prev) => {
                          const next = new Set(prev);
                          if (next.has(node.path)) next.delete(node.path);
                          else next.add(node.path);
                          return next;
                        });
                      } else {
                        handleOpenNote(node.path);
                      }
                    }}
                    data-clickable="true"
                  >
                    <span className="cloud-item-cursor">{isSelected ? '❯' : ''}</span>
                    {node.type === 'folder' ? (
                      <>
                        {isExpanded ? (
                          <ChevronDown size={12} style={{ opacity: 0.7, flexShrink: 0 }} />
                        ) : (
                          <ChevronRight size={12} style={{ opacity: 0.7, flexShrink: 0 }} />
                        )}
                        {isExpanded ? (
                          <FolderOpen size={13} style={{ color: 'var(--nvim-yellow)', flexShrink: 0 }} />
                        ) : (
                          <Folder size={13} style={{ color: 'var(--nvim-yellow)', flexShrink: 0 }} />
                        )}
                      </>
                    ) : (
                      <FileText size={13} style={{ color: 'var(--accent-blue)', flexShrink: 0 }} />
                    )}
                    <div className="cloud-item-info">
                      <div className="cloud-item-name">{node.name}</div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="cloud-explorer-footer">
            <span>{statusMessage || `${notes.length} note(s) | ${assets.length} image(s)`}</span>
          </div>
        </aside>

        {/* Colonne droite/principale : Editeur et Apercu Markdown */}
        <section
          className={`panel cloud-editor-pane ${focusedPane === 'editor' ? 'is-focused active' : ''}`}
          onClick={() => setFocusedPane('editor')}
        >
          <div className="panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
              <span className="cloud-active-path">
                {selectedAsset
                  ? `Asset : ${selectedAsset.path}`
                  : activeNote
                  ? activeNote.path
                  : 'Coffre Cloud Notes'}
              </span>
              {isDirty && <span className="cloud-badge cloud-badge-warn">Modifie</span>}
              {activeNote?.from_cache && (
                <span className="cloud-badge cloud-badge-muted">Cache</span>
              )}
              <span
                className={`cloud-badge ${
                  !isOffline && health?.online && health?.token_valid
                    ? 'cloud-badge-ok'
                    : 'cloud-badge-muted'
                }`}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
              >
                {!isOffline && health?.online ? <Wifi size={10} /> : <WifiOff size={10} />}
                <span>
                  {health?.online
                    ? health.token_valid
                      ? health.storage_backend
                      : 'Token invalide'
                    : 'Hors-ligne'}
                </span>
              </span>
            </div>

            <div className="cloud-toolbar-controls">
              {activeNote && !selectedAsset && (
                <>
                  <button
                    className={`cloud-icon-btn ${showOutline ? 'is-active-btn' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      console.log('LOG_CLOUD_TOGGLE_OUTLINE');
                      setShowOutline((prev) => !prev);
                    }}
                    title="Afficher ou masquer le sommaire"
                    data-clickable="true"
                  >
                    <ListTree size={13} />
                  </button>

                  <div className="cloud-mode-switch">
                    <button
                      className={`cloud-mode-btn ${viewMode === 'render' ? 'active' : ''}`}
                      onClick={() => {
                        console.log('LOG_CLOUD_MODE_RENDER');
                        setViewMode('render');
                      }}
                      data-clickable="true"
                    >
                      <Eye size={12} />
                      <span>Apercu</span>
                    </button>
                    <button
                      className={`cloud-mode-btn ${viewMode === 'source' ? 'active' : ''}`}
                      onClick={() => {
                        console.log('LOG_CLOUD_MODE_SOURCE');
                        setViewMode('source');
                      }}
                      data-clickable="true"
                    >
                      <FileCode size={12} />
                      <span>Source</span>
                    </button>
                    <button
                      className={`cloud-mode-btn ${viewMode === 'split' ? 'active' : ''}`}
                      onClick={() => {
                        console.log('LOG_CLOUD_MODE_SPLIT');
                        setViewMode('split');
                      }}
                      data-clickable="true"
                    >
                      <Columns size={12} />
                      <span>Split</span>
                    </button>
                  </div>

                  <button
                    className="cloud-primary-btn"
                    disabled={isSavingNote || !isDirty}
                    onClick={() => handleSaveCurrentNote(false)}
                    data-clickable="true"
                  >
                    <Save size={12} />
                    <span>{isSavingNote ? 'Envoi...' : 'Enregistrer'}</span>
                  </button>
                </>
              )}

              <button
                className="cloud-icon-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  handleSyncAll();
                }}
                title="Synchroniser le coffre"
                data-clickable="true"
              >
                <RefreshCw size={13} className={isSyncing ? 'cloud-spin' : ''} />
              </button>

              <button
                className="cloud-icon-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  console.log('LOG_CLOUD_CLICK_SETTINGS_POPUP');
                  setPopupApiUrl(settings.apiUrl);
                  setPopupToken(settings.token);
                  setIsSettingsPopupOpen(true);
                }}
                title="Parametres Cloud"
                data-clickable="true"
              >
                <Settings size={13} />
              </button>
            </div>
          </div>

          {errorMessage && (
            <div className="callout cloud-callout-error">
              <AlertTriangle size={14} />
              <span style={{ flex: 1 }}>{errorMessage}</span>
              <button
                className="cloud-icon-btn"
                onClick={() => setErrorMessage(null)}
                data-clickable="true"
              >
                <X size={12} />
              </button>
            </div>
          )}

          {conflictError && activeNote && (
            <div className="callout cloud-callout-warn">
              <AlertTriangle size={14} />
              <span style={{ flex: 1 }}>{conflictError}</span>
              <button
                className="cloud-secondary-btn"
                onClick={() => handleOpenNote(activeNote.path)}
                data-clickable="true"
              >
                Recharger cloud
              </button>
              <button
                className="cloud-primary-btn"
                onClick={() => handleSaveCurrentNote(true)}
                data-clickable="true"
              >
                Forcer l'ecrasement
              </button>
            </div>
          )}

          <div className="panel-body cloud-editor-body">
            {selectedAsset ? (
              <div className="cloud-asset-viewer">
                <div className="cloud-asset-preview-frame">
                  <CloudImage
                    src={`/assets/${selectedAsset.path}`}
                    alt={selectedAsset.path}
                    apiUrl={settings.apiUrl}
                    token={settings.token}
                  />
                </div>
                <div className="cloud-asset-actions-bar">
                  <code className="cloud-snippet-code">
                    {`![${selectedAsset.path.split('/').pop()}](/assets/${selectedAsset.path})`}
                  </code>
                  <button
                    className="cloud-secondary-btn"
                    onClick={() =>
                      handleCopySnippet(
                        `![${selectedAsset.path.split('/').pop()}](/assets/${selectedAsset.path})`
                      )
                    }
                    data-clickable="true"
                  >
                    {copiedSnippet ? <Check size={12} /> : <Copy size={12} />}
                    <span>Copier Markdown</span>
                  </button>
                  {activeNote && (
                    <button
                      className="cloud-primary-btn"
                      onClick={() => {
                        console.log('LOG_CLOUD_INSERT_ASSET_INTO_NOTE');
                        const snippet = `\n![${selectedAsset.path.split('/').pop()}](/assets/${selectedAsset.path})\n`;
                        setDraftContent((prev) => `${prev}${snippet}`);
                        setSelectedAsset(null);
                      }}
                      data-clickable="true"
                    >
                      <span>Inserer dans la note</span>
                    </button>
                  )}
                </div>
              </div>
            ) : isLoadingNote ? (
              <div className="cloud-center-placeholder">Chargement de la note...</div>
            ) : !activeNote ? (
              <div className="cloud-center-placeholder">
                <Cloud size={34} style={{ color: 'var(--accent-blue)', opacity: 0.7 }} />
                <div>Selectionnez une note dans l'explorateur a gauche.</div>
                {statusMessage && <div className="cloud-status-sub">{statusMessage}</div>}
                {!settings.token && (
                  <button
                    className="cloud-primary-btn"
                    onClick={() => setIsSettingsPopupOpen(true)}
                    data-clickable="true"
                  >
                    <Settings size={13} />
                    <span>Configurer l'API Cloud</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="cloud-editor-split-wrap">
                {showOutline && (
                  <aside className="cloud-inline-outline">
                    <div className="cloud-section-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <BookOpen size={12} />
                      <span>Sommaire</span>
                    </div>
                    <div className="cloud-outline-list">
                      {headings.length === 0 ? (
                        <div className="cloud-status-sub">Aucun titre</div>
                      ) : (
                        headings.map((h, idx) => (
                          <button
                            key={`${h.id}-${idx}`}
                            className={`cloud-outline-item level-${h.level}`}
                            onClick={() => {
                              console.log('LOG_CLOUD_OUTLINE_JUMP', h.id);
                              document.getElementById(h.id)?.scrollIntoView({ behavior: 'smooth' });
                            }}
                            data-clickable="true"
                          >
                            {h.text}
                          </button>
                        ))
                      )}
                    </div>
                  </aside>
                )}

                <div className={`cloud-workspace-mode mode-${viewMode}`}>
                  {(viewMode === 'source' || viewMode === 'split') && (
                    <div className="cloud-source-column">
                      <NvimCodeEditor
                        value={draftContent}
                        onChange={setDraftContent}
                        filePath={activeNote.path}
                        isActive={isActive && focusedPane === 'editor' && !isSettingsPopupOpen && !treeAction}
                        autoFocus={focusedPane === 'editor' && (viewMode === 'source' || viewMode === 'split')}
                        onExSave={() => handleSaveCurrentNote(false)}
                        onPasteFiles={handleUploadFiles}
                      />
                    </div>
                  )}

                  {(viewMode === 'render' || viewMode === 'split') && (
                    <div ref={previewRef} className="cloud-preview-column">
                      <article className="markdown-rendered-content">
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm]}
                          components={{
                            img: ({ node: _node, ...props }) => (
                              <CloudImage
                                {...props}
                                apiUrl={settings.apiUrl}
                                token={settings.token}
                              />
                            ),
                            h1: ({ children, ...props }) => {
                              const id = String(children).toLowerCase().replace(/[^a-z0-9]+/g, '-');
                              return <h1 id={id} {...props}>{children}</h1>;
                            },
                            h2: ({ children, ...props }) => {
                              const id = String(children).toLowerCase().replace(/[^a-z0-9]+/g, '-');
                              return <h2 id={id} {...props}>{children}</h2>;
                            },
                            h3: ({ children, ...props }) => {
                              const id = String(children).toLowerCase().replace(/[^a-z0-9]+/g, '-');
                              return <h3 id={id} {...props}>{children}</h3>;
                            },
                          }}
                        >
                          {draftContent}
                        </ReactMarkdown>
                      </article>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Popup modale des Parametres Cloud */}
      {isSettingsPopupOpen && (
        <div
          className="cloud-modal-overlay"
          onClick={() => setIsSettingsPopupOpen(false)}
        >
          <div
            className="panel cloud-modal-box is-focused active"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="panel-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Settings size={14} />
                <span>PARAMETRES CLOUD STORAGE</span>
              </div>
              <button
                className="cloud-icon-btn"
                onClick={() => setIsSettingsPopupOpen(false)}
                data-clickable="true"
              >
                <X size={13} />
              </button>
            </div>

            <div className="panel-body cloud-modal-body">
              <div className="callout cloud-status-callout">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
                  {isOffline || !health?.online ? (
                    <WifiOff size={14} style={{ color: 'var(--nvim-orange)' }} />
                  ) : (
                    <Wifi size={14} style={{ color: 'var(--nvim-green)' }} />
                  )}
                  <span>
                    {health?.online
                      ? health.token_valid
                        ? `Connecte (${health.storage_backend})`
                        : 'Serveur joignable, token invalide ou absent'
                      : 'Hors-ligne (utilisation du cache local)'}
                  </span>
                </div>
                {cacheInfo && (
                  <div className="cloud-status-sub">
                    Cache : {cacheInfo.cached_notes_count} note(s), {cacheInfo.cached_assets_count}{' '}
                    image(s) — {cacheInfo.cache_dir}
                  </div>
                )}
              </div>

              <div className="cloud-modal-field">
                <label className="cloud-field-label">URL du serveur Cloud</label>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <input
                    type="text"
                    value={popupApiUrl}
                    onChange={(e) => setPopupApiUrl(e.target.value)}
                    className="cloud-input"
                    placeholder={cloudConfig.defaultApiUrl}
                  />
                  <button
                    className="cloud-secondary-btn"
                    onClick={() => {
                      console.log('LOG_CLOUD_USE_LOCAL_URL');
                      setPopupApiUrl(cloudConfig.localDevUrl);
                    }}
                    data-clickable="true"
                  >
                    Local
                  </button>
                </div>
              </div>

              <div className="cloud-modal-field">
                <label className="cloud-field-label">Token Bearer (NOTES_API_TOKEN)</label>
                <input
                  type="password"
                  value={popupToken}
                  onChange={(e) => setPopupToken(e.target.value)}
                  className="cloud-input"
                  placeholder="Collez votre token secret..."
                />
              </div>

              <div className="cloud-modal-actions">
                {onOpenAppSettings && (
                  <button
                    className="cloud-link-btn"
                    onClick={() => {
                      console.log('LOG_CLOUD_OPEN_APP_SETTINGS');
                      setIsSettingsPopupOpen(false);
                      onOpenAppSettings();
                    }}
                    data-clickable="true"
                  >
                    Parametres generaux
                  </button>
                )}
                <div style={{ display: 'flex', gap: '8px', marginLeft: 'auto' }}>
                  <button
                    className="cloud-secondary-btn"
                    onClick={handleSyncAll}
                    disabled={isSyncing}
                    data-clickable="true"
                  >
                    <RefreshCw size={12} className={isSyncing ? 'cloud-spin' : ''} />
                    <span>Synchroniser</span>
                  </button>
                  <button
                    className="cloud-primary-btn"
                    onClick={handleSavePopupSettings}
                    disabled={isTestingPopup}
                    data-clickable="true"
                  >
                    <Check size={12} />
                    <span>{isTestingPopup ? 'Test...' : 'Enregistrer & Tester'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
