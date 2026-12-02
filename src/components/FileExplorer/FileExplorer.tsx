import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Folder,
  FolderOpen,
  FileText,
  FileSpreadsheet,
  FileCode,
  File as FileGeneric,
  Image as ImageIcon,
  ChevronRight,
  ArrowUp,
  Search,
  HardDrive,
  ExternalLink,
  Eye,
  CornerDownLeft,
  Home,
  Monitor,
  Download as DownloadIcon,
  FolderArchive,
  Binary,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Sidebar as SidebarIcon,
  Star,
  Plus,
  X,
} from 'lucide-react';
import { invoke, convertFileSrc } from '@tauri-apps/api/core';
import { useShortcut } from '../../hooks/useShortcut';
import defaultFavorites from '../../config/favorites.json';
import defaultLocations from '../../config/defaultLocations.json';

export interface FavoriteItem {
  name: string;
  path: string;
}

export interface FileItem {
  name: string;
  path: string;
  is_dir: boolean;
  size: number;
  extension?: string;
}

export interface QuickLocation {
  name: string;
  path: string;
  icon: string;
}

export interface HexLine {
  offset: string;
  hex: string;
  ascii: string;
}

export interface FileExplorerProps {
  initialPath?: string;
  onOpenMarkdown?: (path: string) => void;
  onOpenPdf?: (path: string) => void;
  onOpenFile?: (path: string) => void;
  isActive?: boolean;
}

const DEFAULT_WORKSPACE_PATH = 'C:/dev/template_tauri';

const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'ico', 'bmp']);
const CODE_EXTENSIONS = new Set([
  'rs', 'ts', 'tsx', 'js', 'jsx', 'json', 'toml', 'css', 'html', 'yaml', 'yml',
  'md', 'txt', 'sh', 'bat', 'ps1', 'c', 'cpp', 'h', 'py', 'lua', 'sql'
]);

export const FileExplorer: React.FC<FileExplorerProps> = ({
  initialPath = DEFAULT_WORKSPACE_PATH,
  onOpenMarkdown,
  onOpenPdf,
  onOpenFile,
  isActive = true,
}) => {
  const [currentPath, setCurrentPath] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('explorer_last_path');
      if (saved && saved.trim()) return saved;
    } catch {
      // ignore
    }
    return initialPath;
  });
  const [items, setItems] = useState<FileItem[]>([]);
  const [selectedIndex, setSelectedIndex] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('explorer_last_index');
      if (saved) {
        const val = parseInt(saved, 10);
        if (!isNaN(val) && val >= 0) return val;
      }
    } catch {
      // ignore
    }
    return 0;
  });
  const [parentItems, setParentItems] = useState<FileItem[]>([]);
  const [previewContent, setPreviewContent] = useState<string>('');
  const [previewItems, setPreviewItems] = useState<FileItem[]>([]);
  const [previewHexLines, setPreviewHexLines] = useState<HexLine[]>([]);
  const [imgNaturalSize, setImgNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [filterQuery, setFilterQuery] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [quickLocations, setQuickLocations] = useState<QuickLocation[]>(defaultLocations as QuickLocation[]);
  const [isEditingPath, setIsEditingPath] = useState<boolean>(false);
  const [manualPathInput, setManualPathInput] = useState<string>(initialPath);
  const [imgZoom, setImgZoom] = useState<number>(100);
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageLoading, setImageLoading] = useState<boolean>(false);
  const [imageError, setImageError] = useState<boolean>(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);
  const [sidebarFocused, setSidebarFocused] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('explorer_sidebar_focused');
      if (saved !== null) return saved === 'true';
    } catch {
      // ignore
    }
    return false;
  });
  const [selectedSidebarIndex, setSelectedSidebarIndex] = useState<number>(0);
  const [favorites, setFavorites] = useState<FavoriteItem[]>(() => {
    try {
      const saved = localStorage.getItem('explorer_favorites');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return defaultFavorites as FavoriteItem[];
  });

  useEffect(() => {
    try {
      localStorage.setItem('explorer_last_path', currentPath);
    } catch {
      // ignore
    }
  }, [currentPath]);

  useEffect(() => {
    try {
      localStorage.setItem('explorer_last_index', String(selectedIndex));
    } catch {
      // ignore
    }
  }, [selectedIndex]);

  useEffect(() => {
    try {
      localStorage.setItem('explorer_sidebar_focused', String(sidebarFocused));
    } catch {
      // ignore
    }
  }, [sidebarFocused]);

  const systemPlaces = useMemo(() => {
    return quickLocations.filter((l) => l.name !== 'Projet Actuel');
  }, [quickLocations]);

  const sidebarEntries = useMemo(() => {
    const places = systemPlaces.map((p) => ({ ...p, isFavorite: false }));
    const favs = favorites.map((f) => ({ name: f.name, path: f.path, icon: 'star', isFavorite: true }));
    return [...places, ...favs];
  }, [systemPlaces, favorites]);

  useEffect(() => {
    invoke<QuickLocation[]>('get_quick_locations')
      .then((locs) => setQuickLocations(locs))
      .catch(() => {
        setQuickLocations(defaultLocations as QuickLocation[]);
      });
  }, []);

  const loadDirectory = useCallback(async (dirPath: string) => {
    setLoading(true);
    console.log(`LOG_EXPLORER_LOAD_DIR: ${dirPath}`);
    setManualPathInput(dirPath);
    try {
      const result = await invoke<FileItem[]>('read_directory', { path: dirPath });
      setItems(result);
      const savedPath = localStorage.getItem('explorer_last_path');
      const savedIndex = localStorage.getItem('explorer_last_index');
      if (savedPath === dirPath && savedIndex) {
        const parsed = parseInt(savedIndex, 10);
        if (!isNaN(parsed) && parsed >= 0 && parsed < result.length) {
          setSelectedIndex(parsed);
          return;
        }
      }
      setSelectedIndex(0);
    } catch (err) {
      console.log(`LOG_EXPLORER_DIR_ERR: ${err}`);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadParentDirectory = useCallback(async (dirPath: string) => {
    const parent = getParentPath(dirPath);
    if (!parent || parent === dirPath) {
      invoke<string[]>('get_system_drives')
        .then((drives) => {
          setParentItems(
            drives.map((d) => ({
              name: d,
              path: d,
              is_dir: true,
              size: 0,
            }))
          );
        })
        .catch(() => setParentItems([]));
      return;
    }
    try {
      const result = await invoke<FileItem[]>('read_directory', { path: parent });
      setParentItems(result);
    } catch {
      setParentItems([]);
    }
  }, []);

  useEffect(() => {
    loadDirectory(currentPath);
    loadParentDirectory(currentPath);
  }, [currentPath, loadDirectory, loadParentDirectory]);

  const filteredItems = useMemo(() => {
    if (!filterQuery) return items;
    return items.filter((it) =>
      it.name.toLowerCase().includes(filterQuery.toLowerCase())
    );
  }, [items, filterQuery]);

  const selectedItem = filteredItems[selectedIndex] || null;

  useEffect(() => {
    setPreviewContent('');
    setPreviewItems([]);
    setPreviewHexLines([]);
    setImgNaturalSize(null);
    setImgZoom(100);
    setImageDataUrl(null);
    setImageError(false);

    if (!selectedItem) return;

    if (selectedItem.is_dir) {
      invoke<FileItem[]>('read_directory', { path: selectedItem.path })
        .then((res) => setPreviewItems(res))
        .catch(() => setPreviewItems([]));
      return;
    }

    const ext = selectedItem.extension?.toLowerCase() || '';

    if (IMAGE_EXTENSIONS.has(ext)) {
      console.log("LOG_EXPLORER_PREVIEW_IMAGE");
      setImageLoading(true);
      invoke<string>('read_image_data', { path: selectedItem.path })
        .then((dataUrl) => {
          setImageDataUrl(dataUrl);
          setImageLoading(false);
        })
        .catch((err) => {
          console.log(`LOG_IMAGE_READ_ERR: ${err}`);
          try {
            setImageDataUrl(convertFileSrc(selectedItem.path));
          } catch {
            setImageError(true);
          }
          setImageLoading(false);
        });
      return;
    }

    if (CODE_EXTENSIONS.has(ext)) {
      invoke<string>('read_file_content', { path: selectedItem.path })
        .then((text) => setPreviewContent(text.slice(0, 4000)))
        .catch(() => setPreviewContent('Impossible de lire ce document textuel'));
      return;
    }

    if (ext !== 'pdf') {
      invoke<HexLine[]>('read_binary_preview', { path: selectedItem.path, max_bytes: 512 })
        .then((lines) => setPreviewHexLines(lines))
        .catch(() => setPreviewHexLines([]));
    }
  }, [selectedItem]);

  const handleNavDown = () => {
    console.log("LOG_EXPLORER_NAV_DOWN");
    if (sidebarFocused) {
      setSelectedSidebarIndex((prev) => Math.min(prev + 1, sidebarEntries.length - 1));
    } else {
      setSelectedIndex((prev) => (prev + 1 < filteredItems.length ? prev + 1 : prev));
    }
  };

  const handleNavUp = () => {
    console.log("LOG_EXPLORER_NAV_UP");
    if (sidebarFocused) {
      setSelectedSidebarIndex((prev) => Math.max(prev - 1, 0));
    } else {
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : 0));
    }
  };

  const handleEnterOrSelect = () => {
    if (sidebarFocused) {
      const selected = sidebarEntries[selectedSidebarIndex];
      if (selected) {
        console.log(`LOG_EXPLORER_SIDEBAR_SELECT: ${selected.path}`);
        setCurrentPath(selected.path);
        setSidebarFocused(false);
      }
      return;
    }

    if (!selectedItem) return;
    console.log(`LOG_EXPLORER_SELECT: ${selectedItem.name}`);

    if (selectedItem.is_dir) {
      setCurrentPath(selectedItem.path);
    } else {
      const ext = selectedItem.extension?.toLowerCase() || '';
      if (ext === 'md') {
        if (onOpenMarkdown) onOpenMarkdown(selectedItem.path);
        else if (onOpenFile) onOpenFile(selectedItem.path);
      } else if (ext === 'pdf') {
        if (onOpenPdf) onOpenPdf(selectedItem.path);
      } else if (CODE_EXTENSIONS.has(ext) && onOpenFile) {
        onOpenFile(selectedItem.path);
      }
    }
  };

  const handleNavParent = () => {
    if (sidebarFocused) {
      setSidebarFocused(false);
      return;
    }
    const parent = getParentPath(currentPath);
    if (parent && parent !== currentPath) {
      console.log(`LOG_EXPLORER_NAV_PARENT: ${parent}`);
      setCurrentPath(parent);
    }
  };

  const handleToggleSidebar = useCallback(() => {
    console.log("LOG_EXPLORER_TOGGLE_SIDEBAR");
    setIsSidebarOpen((prev) => {
      if (!prev) {
        setSidebarFocused(true);
        setSelectedSidebarIndex(0);
        return true;
      } else {
        if (!sidebarFocused) {
          setSidebarFocused(true);
          return true;
        } else {
          setSidebarFocused(false);
          return false;
        }
      }
    });
  }, [sidebarFocused]);

  const handleAddFavorite = useCallback((name: string, path: string) => {
    console.log("LOG_EXPLORER_ADD_FAVORITE");
    setFavorites((prev) => {
      if (prev.some((f) => f.path.toLowerCase() === path.toLowerCase())) return prev;
      const next = [...prev, { name, path }];
      try {
        localStorage.setItem('explorer_favorites', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleRemoveFavorite = useCallback((path: string) => {
    console.log("LOG_EXPLORER_REMOVE_FAVORITE");
    setFavorites((prev) => {
      const next = prev.filter((f) => f.path.toLowerCase() !== path.toLowerCase());
      try {
        localStorage.setItem('explorer_favorites', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleEscape = useCallback(() => {
    if (sidebarFocused) {
      setSidebarFocused(false);
      return;
    }
    if (isSidebarOpen) {
      setIsSidebarOpen(false);
    }
    if (isEditingPath) {
      setIsEditingPath(false);
    }
  }, [sidebarFocused, isSidebarOpen, isEditingPath]);

  useShortcut('nav.down', () => {
    if (!isActive) return;
    handleNavDown();
  });
  useShortcut('nav.up', () => {
    if (!isActive) return;
    handleNavUp();
  });
  useShortcut('nav.paneDown', () => {
    if (!isActive) return;
    console.log("LOG_EXPLORER_PANE_DOWN");
    handleNavDown();
  });
  useShortcut('nav.paneUp', () => {
    if (!isActive) return;
    console.log("LOG_EXPLORER_PANE_UP");
    handleNavUp();
  });
  useShortcut('nav.paneLeft', () => {
    if (!isActive) return;
    console.log("LOG_EXPLORER_PANE_LEFT");
    if (isSidebarOpen && !sidebarFocused) {
      setSidebarFocused(true);
    }
  });
  useShortcut('nav.paneRight', () => {
    if (!isActive) return;
    console.log("LOG_EXPLORER_PANE_RIGHT");
    if (sidebarFocused) {
      setSidebarFocused(false);
    }
  });
  useShortcut('nav.select', () => {
    if (!isActive) return;
    handleEnterOrSelect();
  });
  useShortcut('nav.back', () => {
    if (!isActive) return;
    handleNavParent();
  });
  useShortcut('explorer.toggleSidebar', () => {
    if (!isActive) return;
    handleToggleSidebar();
  });
  useShortcut('ui.handleEscape', () => {
    if (!isActive) return;
    handleEscape();
  });

  function getParentPath(p: string): string {
    const normalized = p.replace(/\\/g, '/').replace(/\/$/, '');
    const isWindowsDrive = /^[a-zA-Z]:$/.test(normalized);
    if (isWindowsDrive) {
      return '';
    }
    const idx = normalized.lastIndexOf('/');
    if (idx === -1) return '';
    const parent = normalized.slice(0, idx);
    if (/^[a-zA-Z]:$/.test(parent)) {
      return `${parent}/`;
    }
    return parent || '/';
  }

  const handleManualPathSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    console.log(`LOG_EXPLORER_MANUAL_PATH: ${manualPathInput}`);
    setIsEditingPath(false);
    if (manualPathInput.trim()) {
      setCurrentPath(manualPathInput.trim());
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '-';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const renderIcon = (item: FileItem) => {
    if (item.is_dir) {
      return <Folder size={14} style={{ color: 'var(--accent-blue)', flexShrink: 0 }} />;
    }
    const ext = item.extension?.toLowerCase() || '';
    if (IMAGE_EXTENSIONS.has(ext)) {
      return <ImageIcon size={14} style={{ color: 'var(--nvim-green)', flexShrink: 0 }} />;
    }
    if (ext === 'md') return <FileText size={14} style={{ color: 'var(--nvim-cyan)', flexShrink: 0 }} />;
    if (ext === 'pdf') return <FileSpreadsheet size={14} style={{ color: 'var(--nvim-orange)', flexShrink: 0 }} />;
    if (ext === 'rs') return <FileCode size={14} style={{ color: 'var(--nvim-yellow)', flexShrink: 0 }} />;
    if (ext === 'ts' || ext === 'tsx' || ext === 'js') {
      return <FileCode size={14} style={{ color: 'var(--accent-blue)', flexShrink: 0 }} />;
    }
    if (['zip', 'rar', 'tar', 'gz', '7z'].includes(ext)) {
      return <FolderArchive size={14} style={{ color: 'var(--nvim-magenta)', flexShrink: 0 }} />;
    }
    if (['exe', 'dll', 'bin', 'dat', 'iso'].includes(ext)) {
      return <Binary size={14} style={{ color: 'var(--nvim-orange)', flexShrink: 0 }} />;
    }
    return <FileGeneric size={14} style={{ color: 'var(--nvim-comment)', flexShrink: 0 }} />;
  };

  const renderQuickIcon = (iconType: string) => {
    if (iconType === 'drive') return <HardDrive size={13} style={{ color: 'var(--accent-blue)' }} />;
    if (iconType === 'home') return <Home size={13} style={{ color: 'var(--nvim-green)' }} />;
    if (iconType === 'desktop') return <Monitor size={13} style={{ color: 'var(--nvim-cyan)' }} />;
    if (iconType === 'documents') return <FileText size={13} style={{ color: 'var(--nvim-purple, #bb9af7)' }} />;
    if (iconType === 'downloads') return <DownloadIcon size={13} style={{ color: 'var(--nvim-yellow)' }} />;
    return <Folder size={13} style={{ color: 'var(--nvim-comment)' }} />;
  };

  const breadcrumbs = currentPath.replace(/\\/g, '/').split('/').filter(Boolean);
  const parentDirName = breadcrumbs.length > 1 ? breadcrumbs[breadcrumbs.length - 2] : '';
  const currentDirName = breadcrumbs.length > 0 ? breadcrumbs[breadcrumbs.length - 1] : '/';

  return (
    <div className="yazi-container">
      <header className="yazi-header">
        <div className="yazi-header-left">
          {isEditingPath ? (
            <form onSubmit={handleManualPathSubmit} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <input
                type="text"
                value={manualPathInput}
                onChange={(e) => setManualPathInput(e.target.value)}
                autoFocus
                className="yazi-search-input"
                style={{ width: '380px', background: 'var(--nvim-bg)', border: '1px solid var(--accent-blue)', padding: '4px 8px' }}
              />
              <button type="submit" className="yazi-crumb-btn" style={{ background: 'var(--accent-blue)', color: '#000' }}>
                Aller
              </button>
              <button
                type="button"
                onClick={() => setIsEditingPath(false)}
                className="yazi-crumb-btn"
              >
                Annuler
              </button>
            </form>
          ) : (
            <div className="yazi-breadcrumbs">
              <button
                onClick={handleToggleSidebar}
                className={`yazi-crumb-btn ${isSidebarOpen ? 'active' : ''}`}
                data-clickable="true"
                title="Sidebar (s)"
              >
                <SidebarIcon size={13} style={{ color: isSidebarOpen ? 'var(--accent-blue)' : 'var(--nvim-comment)' }} />
              </button>
              <button
                onClick={() => setIsEditingPath(true)}
                className="yazi-crumb-btn"
                data-clickable="true"
              >
                <HardDrive size={13} style={{ color: 'var(--accent-blue)' }} />
              </button>
              {breadcrumbs.map((segment, idx) => {
                const isDriveLetter = /^[a-zA-Z]:$/.test(segment);
                const fullSegmentPath = isDriveLetter
                  ? `${segment}\\`
                  : breadcrumbs.slice(0, idx + 1).join('/');

                return (
                  <React.Fragment key={idx}>
                    <button
                      onClick={() => {
                        console.log("LOG_EXPLORER_BREADCRUMB_CLICK");
                        setCurrentPath(fullSegmentPath);
                      }}
                      className="yazi-crumb-btn"
                      data-clickable="true"
                    >
                      {segment}
                    </button>
                    {idx < breadcrumbs.length - 1 && <span className="yazi-crumb-separator">/</span>}
                  </React.Fragment>
                );
              })}
            </div>
          )}
        </div>

        <div className="yazi-header-right">
          <div className="yazi-search-box">
            <Search size={12} style={{ color: 'var(--nvim-comment)' }} />
            <input
              type="text"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="/"
              className="yazi-search-input"
            />
          </div>

          <button
            onClick={handleNavParent}
            className="btn-icon-nvim"
            data-clickable="true"
          >
            <ArrowUp size={13} />
          </button>
        </div>
      </header>

      <div className={`yazi-columns-wrapper ${isSidebarOpen ? 'has-sidebar' : ''}`}>
        {isSidebarOpen && (
          <div className={`yazi-column sidebar-column ${sidebarFocused ? 'is-focused' : ''}`}>
            <div className="yazi-column-title">
              <span>SIDEBAR</span>
              <button
                onClick={() => {
                  setIsSidebarOpen(false);
                  setSidebarFocused(false);
                }}
                className="btn-icon-nvim"
                data-clickable="true"
              >
                <X size={12} />
              </button>
            </div>

            <div className="yazi-list">
              <div className="yazi-sidebar-section-title">LIEUX</div>
              {systemPlaces.map((loc, idx) => {
                const isActive = currentPath.toLowerCase().startsWith(loc.path.toLowerCase().replace(/\\/g, '/'));
                const isNavSelected = sidebarFocused && selectedSidebarIndex === idx;

                return (
                  <div
                    key={idx}
                    className={`yazi-item sidebar-item ${isNavSelected ? 'selected' : ''} ${isActive ? 'active-parent' : ''}`}
                    onClick={() => {
                      console.log(`LOG_EXPLORER_SIDEBAR_PLACE_CLICK: ${loc.path}`);
                      setSelectedSidebarIndex(idx);
                      setCurrentPath(loc.path);
                      setSidebarFocused(false);
                    }}
                    data-clickable="true"
                  >
                    <div className="yazi-item-left">
                      {isNavSelected && <span className="yazi-cursor-marker">❯</span>}
                      {renderQuickIcon(loc.icon)}
                      <span className="yazi-item-name">{loc.name}</span>
                    </div>
                  </div>
                );
              })}

              <div className="yazi-sidebar-section-title" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '10px' }}>
                <span>FAVORIS</span>
                <button
                  onClick={() => handleAddFavorite(currentDirName || 'Dossier', currentPath)}
                  className="btn-icon-nvim"
                  data-clickable="true"
                  title="Ajouter aux favoris"
                >
                  <Plus size={11} />
                </button>
              </div>

              {favorites.length === 0 ? (
                <div className="yazi-empty-notice">Aucun favori</div>
              ) : (
                favorites.map((fav, fIdx) => {
                  const globalIdx = systemPlaces.length + fIdx;
                  const isCurrent = currentPath.toLowerCase() === fav.path.toLowerCase().replace(/\\/g, '/');
                  const isNavSelected = sidebarFocused && selectedSidebarIndex === globalIdx;

                  return (
                    <div
                      key={fIdx}
                      className={`yazi-item sidebar-item ${isNavSelected ? 'selected' : ''} ${isCurrent ? 'active-parent' : ''}`}
                      onClick={() => {
                        console.log(`LOG_EXPLORER_SIDEBAR_FAV_CLICK: ${fav.path}`);
                        setSelectedSidebarIndex(globalIdx);
                        setCurrentPath(fav.path);
                        setSidebarFocused(false);
                      }}
                      data-clickable="true"
                    >
                      <div className="yazi-item-left">
                        {isNavSelected && <span className="yazi-cursor-marker">❯</span>}
                        <Star size={12} style={{ color: 'var(--nvim-yellow)' }} />
                        <span className="yazi-item-name">{fav.name}</span>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveFavorite(fav.path);
                        }}
                        className="btn-icon-nvim btn-delete-fav"
                        data-clickable="true"
                      >
                        <X size={10} />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        <div className="yazi-column parent-column">
          <div className="yazi-column-title">
            <span>{parentDirName || '..'}</span>
          </div>
          <div className="yazi-list">
            {parentItems.length === 0 ? (
              <div className="yazi-empty-notice">..</div>
            ) : (
              parentItems.slice(0, 40).map((it, idx) => {
                const isCurrent = currentPath.toLowerCase().endsWith(it.name.toLowerCase());
                return (
                  <div
                    key={idx}
                    className={`yazi-item parent-item ${isCurrent ? 'active-parent' : ''}`}
                    onClick={() => {
                      console.log("LOG_EXPLORER_PARENT_CLICK");
                      if (it.is_dir) setCurrentPath(it.path);
                    }}
                    data-clickable="true"
                  >
                    {renderIcon(it)}
                    <span className="yazi-item-name">{it.name}</span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className={`yazi-column current-column ${!sidebarFocused ? 'is-focused' : ''}`}>
          <div className="yazi-column-title">
            <span>{currentDirName}</span>
            <span className="yazi-preview-ext">{filteredItems.length}</span>
          </div>
          <div className="yazi-list">
            {loading ? (
              <div className="yazi-empty-notice">...</div>
            ) : filteredItems.length === 0 ? (
              <div className="yazi-empty-notice">empty</div>
            ) : (
              filteredItems.map((it, idx) => {
                const isSelected = idx === selectedIndex;
                const ext = it.extension?.toLowerCase() || '';
                const isImg = IMAGE_EXTENSIONS.has(ext);

                return (
                  <div
                    key={idx}
                    className={`yazi-item current-item ${isSelected ? 'selected' : ''}`}
                    onClick={() => {
                      setSelectedIndex(idx);
                      if (it.is_dir) {
                        setCurrentPath(it.path);
                      }
                    }}
                    onDoubleClick={() => {
                      setSelectedIndex(idx);
                      handleEnterOrSelect();
                    }}
                    data-clickable="true"
                  >
                    <div className="yazi-item-left">
                      {isSelected && <span className="yazi-cursor-marker">❯</span>}
                      {renderIcon(it)}
                      <span className="yazi-item-name">{it.name}</span>
                    </div>

                    <div className="yazi-item-right">
                      <span className="yazi-item-size">{it.is_dir ? 'DIR' : formatSize(it.size)}</span>
                      {it.is_dir ? (
                        <ChevronRight size={12} style={{ color: 'var(--nvim-comment)' }} />
                      ) : isImg ? (
                        <span className="yazi-badge" style={{ background: 'rgba(158, 206, 106, 0.15)', color: 'var(--nvim-green)' }}>IMG</span>
                      ) : ext === 'md' ? (
                        <span className="yazi-badge md">MD</span>
                      ) : ext === 'pdf' ? (
                        <span className="yazi-badge pdf">PDF</span>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="yazi-column preview-column">
          <div className="yazi-column-title">
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {selectedItem ? selectedItem.name : ''}
            </span>
            {selectedItem && (
              <span className="yazi-preview-ext">
                {selectedItem.extension ? selectedItem.extension.toUpperCase() : (selectedItem.is_dir ? 'DIR' : 'BIN')}
              </span>
            )}
          </div>

          <div className="yazi-preview-body">
            {!selectedItem ? (
              <div className="yazi-empty-notice" />
            ) : selectedItem.is_dir ? (
              <div className="yazi-dir-preview">
                <div className="yazi-dir-meta">
                  <FolderOpen size={24} style={{ color: 'var(--accent-blue)' }} />
                  <span className="yazi-meta-name">{selectedItem.name}</span>
                  <span className="yazi-meta-count">{previewItems.length} items</span>
                </div>
                <div className="yazi-preview-sublist">
                  {previewItems.slice(0, 30).map((child, cIdx) => (
                    <div key={cIdx} className="yazi-subitem">
                      {renderIcon(child)}
                      <span>{child.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : IMAGE_EXTENSIONS.has(selectedItem.extension?.toLowerCase() || '') ? (
              <div className="yazi-image-preview">
                <div className="yazi-img-wrapper">
                  {imageLoading ? (
                    <div style={{ color: 'var(--nvim-comment)', fontSize: '11px' }}>...</div>
                  ) : imageError || !imageDataUrl ? (
                    <div style={{ color: 'var(--nvim-comment)', fontSize: '11px' }}>error</div>
                  ) : (
                    <img
                      src={imageDataUrl}
                      alt={selectedItem.name}
                      className="yazi-img-tag"
                      style={{ transform: `scale(${imgZoom / 100})` }}
                      onLoad={(e) => {
                        const img = e.currentTarget;
                        setImgNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
                      }}
                      onError={() => {
                        console.log("LOG_IMAGE_ELEMENT_ERROR");
                        setImageError(true);
                      }}
                    />
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 4px' }}>
                  <span style={{ fontSize: '10px', color: 'var(--nvim-comment)' }}>
                    {imgNaturalSize ? `${imgNaturalSize.w}x${imgNaturalSize.h}` : ''}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button
                      onClick={() => setImgZoom((z) => Math.max(25, z - 25))}
                      className="btn-icon-nvim"
                      data-clickable="true"
                    >
                      <ZoomOut size={12} />
                    </button>
                    <span style={{ fontSize: '10px', color: 'var(--nvim-comment)' }}>{imgZoom}%</span>
                    <button
                      onClick={() => setImgZoom((z) => Math.min(300, z + 25))}
                      className="btn-icon-nvim"
                      data-clickable="true"
                    >
                      <ZoomIn size={12} />
                    </button>
                    <button
                      onClick={() => setImgZoom(100)}
                      className="btn-icon-nvim"
                      data-clickable="true"
                    >
                      <Maximize2 size={12} />
                    </button>
                  </div>
                </div>
              </div>
            ) : selectedItem.extension === 'pdf' ? (
              <div className="yazi-pdf-card">
                <FileSpreadsheet size={32} style={{ color: 'var(--nvim-orange)' }} />
                <span style={{ marginTop: '8px', fontSize: '12px', color: 'var(--nvim-fg)' }}>{selectedItem.name}</span>
                <span style={{ fontSize: '11px', color: 'var(--nvim-comment)' }}>{formatSize(selectedItem.size)}</span>
                <button
                  onClick={() => onOpenPdf && onOpenPdf(selectedItem.path)}
                  className="doc-mode-btn active"
                  style={{ marginTop: '12px' }}
                  data-clickable="true"
                >
                  <Eye size={12} />
                  <span>Open</span>
                </button>
              </div>
            ) : selectedItem.extension === 'md' ? (
              <div className="yazi-md-preview-wrapper">
                <div className="yazi-preview-actions-bar">
                  <span style={{ fontSize: '11px', color: 'var(--nvim-comment)' }}>{formatSize(selectedItem.size)}</span>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    {onOpenFile && (
                      <button
                        onClick={() => onOpenFile(selectedItem.path)}
                        className="doc-mode-btn"
                        data-clickable="true"
                      >
                        <FileCode size={12} />
                        <span>Edit</span>
                      </button>
                    )}
                    <button
                      onClick={() => onOpenMarkdown && onOpenMarkdown(selectedItem.path)}
                      className="doc-mode-btn active"
                      data-clickable="true"
                    >
                      <ExternalLink size={12} />
                      <span>Open</span>
                    </button>
                  </div>
                </div>
                <div className="yazi-code-preview">
                  <pre>{previewContent}</pre>
                </div>
              </div>
            ) : previewHexLines.length > 0 ? (
              <div className="yazi-hex-viewer-wrapper">
                <div className="yazi-hex-header">
                  <span>HEX</span>
                  <span>{formatSize(selectedItem.size)}</span>
                </div>
                <div className="yazi-hex-container">
                  {previewHexLines.map((line, lIdx) => (
                    <div key={lIdx} className="yazi-hex-line">
                      <span className="yazi-hex-offset">{line.offset}</span>
                      <span className="yazi-hex-bytes">{line.hex}</span>
                      <span className="yazi-hex-ascii">{line.ascii}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="yazi-md-preview-wrapper">
                {onOpenFile && CODE_EXTENSIONS.has(selectedItem.extension?.toLowerCase() || '') && (
                  <div className="yazi-preview-actions-bar">
                    <span style={{ fontSize: '11px', color: 'var(--nvim-comment)' }}>{formatSize(selectedItem.size)}</span>
                    <button
                      onClick={() => onOpenFile(selectedItem.path)}
                      className="doc-mode-btn active"
                      data-clickable="true"
                    >
                      <FileCode size={12} />
                      <span>Edit (Nvim)</span>
                    </button>
                  </div>
                )}
                <div className="yazi-code-preview">
                  <pre>{previewContent || formatSize(selectedItem.size)}</pre>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <footer className="yazi-footer">
        <div className="yazi-footer-left">
          <span className="yazi-mode-tag">{sidebarFocused ? 'SIDEBAR' : 'NORMAL'}</span>
          <span className="yazi-footer-path">
            {sidebarFocused
              ? (sidebarEntries[selectedSidebarIndex]?.path || currentPath)
              : (selectedItem?.path || currentPath)}
          </span>
        </div>

        <div className="yazi-footer-right">
          <span>
            {sidebarFocused
              ? `${selectedSidebarIndex + 1} / ${sidebarEntries.length}`
              : `${selectedIndex + 1} / ${filteredItems.length}`}
          </span>
          <span className="yazi-footer-sep">|</span>
          <span>{sidebarFocused ? 'NAV' : (selectedItem ? formatSize(selectedItem.size) : '-')}</span>
        </div>
      </footer>
    </div>
  );
};
export default FileExplorer;
