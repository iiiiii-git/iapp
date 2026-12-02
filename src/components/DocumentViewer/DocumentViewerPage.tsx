import React, { useState, useMemo, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  FileText,
  FileCode,
  FileSpreadsheet,
  Download,
  Copy,
  Check,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Search,
  BookOpen,
  ListTree,
  Eye,
  Columns,
  Share2,
  Printer,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Upload,
  FolderOpen,
  X,
  FileUp,
} from 'lucide-react';
import { useShortcut } from '../../hooks/useShortcut';
import { convertFileSrc } from '@tauri-apps/api/core';
import { NvimCodeEditor } from '../NvimEditor/NvimCodeEditor';

const SAMPLE_MARKDOWN = `# Architecture Frontend Vim-Like & Spécifications

Ce document illustre la mise en page soignée de données textuelles et tabulaires au format **Markdown** et **PDF**.

> **Note importante** : L'interface est conçue selon le paradigme *clavier-first*. Chaque action est associable à un raccourci Vim ou accessible via les hints.

## Tableau Comparatif des Modes de Saisie

| Mode | Déclencheur | Rôle | Sortie |
| :--- | :--- | :--- | :--- |
| **NORMAL** | Par défaut | Déplacement et déclenchement rapide | \`Escape\` |
| **INSERT** | \`a\` ou \`i\` | Saisie de texte dans les champs | \`Escape\` |
| **COMMAND** | \`:\` | Exécution des commandes Neovim | \`Enter\` ou \`Esc\` |
| **HINTS** | \`f\` | Clics au clavier sur les boutons | Caractère hint ou \`Esc\` |

## Structure et Flux de Données

Les données transitent par un gestionnaire centralisé garantissant l'invariance de l'état :

\`\`\`typescript
import { shortcutManager } from '../services/shortcuts';

// Souscription déclarative à une commande sans couplage DOM
export function useShortcut(commandId: string, callback: () => void) {
  useEffect(() => {
    return shortcutManager.subscribe(commandId, callback);
  }, [commandId, callback]);
}
\`\`\`

## Liste de Contrôle des Fonctionnalités

- [x] Shell complet avec Bufferline et Statusline réactive
- [x] Menu Which-Key généré dynamiquement depuis \`keybindings.json\`
- [x] Palette Telescope / Snacks avec prévisualisation
- [x] Prise en charge des thèmes sombres (Tokyo Night, Nord, Gruvbox, OLED)
- [ ] Exportation automatique des rapports en PDF haute résolution

## Blocs d'Alerte et Directives

> **Avertissement de compatibilité**
> Ne jamais injecter d'écouteurs d'événements clavier directs dans les composants. Utiliser systématiquement la configuration JSON unifiée.

> **Astuce de productivité**
> Utilisez la touche \`f\` pour faire apparaître les balises de saut direct sur n'importe quel élément cliquable de la page.
`;

export const DocumentViewerPage: React.FC = () => {
  const [activeViewMode, setActiveViewMode] = useState<'markdown' | 'pdf' | 'source' | 'split'>('markdown');
  const [markdownContent, setMarkdownContent] = useState<string>(SAMPLE_MARKDOWN);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [pdfZoom, setPdfZoom] = useState<number>(100);
  const [pdfPage, setPdfPage] = useState<number>(1);
  const [pdfRotation, setPdfRotation] = useState<number>(0);
  const [showOutline, setShowOutline] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [userPdf, setUserPdf] = useState<{
    name: string;
    size: number;
    url: string;
  } | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [pathInput, setPathInput] = useState<string>('');
  const [showDemoPdf, setShowDemoPdf] = useState<boolean>(false);

  const handleOpenPdfPicker = () => {
    console.log("LOG_DOC_OPEN_PDF_PICKER");
    fileInputRef.current?.click();
  };

  useShortcut('doc.openPdf', handleOpenPdfPicker);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    console.log("LOG_DOC_PDF_FILE_SELECTED");
    const file = e.target.files?.[0];
    if (file) {
      loadSelectedFile(file);
    }
  };

  const loadSelectedFile = (file: File) => {
    console.log("LOG_DOC_LOAD_SELECTED_FILE");
    if (userPdf?.url && userPdf.url.startsWith('blob:')) {
      URL.revokeObjectURL(userPdf.url);
    }
    const blobUrl = URL.createObjectURL(file);
    setUserPdf({
      name: file.name,
      size: file.size,
      url: blobUrl,
    });
    setShowDemoPdf(false);
    setActiveViewMode('pdf');
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    console.log("LOG_DOC_DROP_FILE");
    const file = e.dataTransfer.files?.[0];
    if (file && (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf'))) {
      loadSelectedFile(file);
    }
  };

  const handleLoadPath = (e: React.FormEvent) => {
    e.preventDefault();
    console.log("LOG_DOC_LOAD_PATH");
    const cleanPath = pathInput.trim();
    if (!cleanPath) return;

    let targetUrl = cleanPath;
    if (!cleanPath.startsWith('http://') && !cleanPath.startsWith('https://')) {
      targetUrl = convertFileSrc(cleanPath);
    }

    const fileName = cleanPath.split(/[\\/]/).pop() || 'document.pdf';
    setUserPdf({
      name: fileName,
      size: 0,
      url: targetUrl,
    });
    setShowDemoPdf(false);
    setActiveViewMode('pdf');
    setPathInput('');
  };

  const handleClearUserPdf = () => {
    console.log("LOG_DOC_CLEAR_PDF");
    if (userPdf?.url && userPdf.url.startsWith('blob:')) {
      URL.revokeObjectURL(userPdf.url);
    }
    setUserPdf(null);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '';
    if (bytes < 1024) return `${bytes} o`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;
  };

  const stats = useMemo(() => {
    const words = markdownContent.trim().split(/\s+/).filter(Boolean).length;
    const chars = markdownContent.length;
    const readingTimeMinutes = Math.max(1, Math.ceil(words / 200));
    return { words, chars, readingTimeMinutes };
  }, [markdownContent]);

  const headings = useMemo(() => {
    const lines = markdownContent.split('\n');
    const items: { level: number; text: string; id: string }[] = [];
    lines.forEach((line) => {
      const match = line.match(/^(#{1,3})\s+(.+)$/);
      if (match) {
        const level = match[1].length;
        const text = match[2].trim();
        const id = text.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        items.push({ level, text, id });
      }
    });
    return items;
  }, [markdownContent]);

  const handleCopySource = () => {
    console.log("LOG_DOC_COPY_SOURCE");
    navigator.clipboard.writeText(markdownContent);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handlePrint = () => {
    console.log("LOG_DOC_PRINT");
    window.print();
  };

  const handleDownload = () => {
    console.log("LOG_DOC_DOWNLOAD");
    const blob = new Blob([markdownContent], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'document-export.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="doc-viewer-container">
      <input
        id="pdf-file-input"
        type="file"
        ref={fileInputRef}
        accept="application/pdf,.pdf"
        style={{
          position: 'fixed',
          top: '-1000px',
          left: '-1000px',
          width: '1px',
          height: '1px',
          opacity: 0,
          pointerEvents: 'none',
        }}
        onChange={handleFileChange}
      />
      {/* Barre d'outils supérieure */}
      <header className="doc-toolbar">
        <div className="doc-toolbar-left">
          <div className="doc-mode-selector">
            <button
              onClick={() => {
                console.log("LOG_DOC_MODE_MARKDOWN");
                setActiveViewMode('markdown');
              }}
              className={`doc-mode-btn ${activeViewMode === 'markdown' ? 'active' : ''}`}
              data-clickable="true"
            >
              <FileText size={13} />
              <span>Markdown</span>
            </button>

            <button
              onClick={() => {
                console.log("LOG_DOC_MODE_PDF");
                setActiveViewMode('pdf');
              }}
              className={`doc-mode-btn ${activeViewMode === 'pdf' ? 'active' : ''}`}
              data-clickable="true"
            >
              <FileSpreadsheet size={13} />
              <span>PDF</span>
            </button>

            <button
              onClick={() => {
                console.log("LOG_DOC_MODE_SOURCE");
                setActiveViewMode('source');
              }}
              className={`doc-mode-btn ${activeViewMode === 'source' ? 'active' : ''}`}
              data-clickable="true"
            >
              <FileCode size={13} />
              <span>Source</span>
            </button>

            <button
              onClick={() => {
                console.log("LOG_DOC_MODE_SPLIT");
                setActiveViewMode('split');
              }}
              className={`doc-mode-btn ${activeViewMode === 'split' ? 'active' : ''}`}
              data-clickable="true"
            >
              <Columns size={13} />
              <span>Split</span>
            </button>

            <button
              onClick={handleOpenPdfPicker}
              className="doc-mode-btn"
              data-clickable="true"
              title="Ouvrir un fichier PDF local (<leader>do)"
            >
              <FolderOpen size={13} style={{ color: 'var(--accent-blue)' }} />
              <span>Ouvrir PDF</span>
            </button>
          </div>

          <button
            onClick={() => {
              console.log("LOG_DOC_TOGGLE_OUTLINE");
              setShowOutline((prev) => !prev);
            }}
            className={`btn-icon-nvim ${showOutline ? 'active' : ''}`}
            title="Afficher/Masquer le sommaire"
            data-clickable="true"
          >
            <ListTree size={14} />
          </button>
        </div>

        {/* Outils specifiques au PDF de demonstration */}
        {activeViewMode === 'pdf' && showDemoPdf && !userPdf && (
          <div className="doc-toolbar-center">
            <button
              onClick={() => {
                console.log("LOG_PDF_PREV_PAGE");
                setPdfPage((p) => Math.max(1, p - 1));
              }}
              disabled={pdfPage <= 1}
              className="btn-icon-nvim"
              title="Page precedente"
              data-clickable="true"
            >
              <ChevronLeft size={14} />
            </button>

            <span className="pdf-page-indicator">Page {pdfPage} / 3</span>

            <button
              onClick={() => {
                console.log("LOG_PDF_NEXT_PAGE");
                setPdfPage((p) => Math.min(3, p + 1));
              }}
              disabled={pdfPage >= 3}
              className="btn-icon-nvim"
              title="Page suivante"
              data-clickable="true"
            >
              <ChevronRight size={14} />
            </button>

            <div className="toolbar-separator" />

            <button
              onClick={() => {
                console.log("LOG_PDF_ZOOM_OUT");
                setPdfZoom((z) => Math.max(50, z - 15));
              }}
              className="btn-icon-nvim"
              title="Zoom arriere"
              data-clickable="true"
            >
              <ZoomOut size={13} />
            </button>

            <span className="pdf-zoom-text">{pdfZoom}%</span>

            <button
              onClick={() => {
                console.log("LOG_PDF_ZOOM_IN");
                setPdfZoom((z) => Math.min(200, z + 15));
              }}
              className="btn-icon-nvim"
              title="Zoom avant"
              data-clickable="true"
            >
              <ZoomIn size={13} />
            </button>

            <button
              onClick={() => {
                console.log("LOG_PDF_ROTATE");
                setPdfRotation((r) => (r + 90) % 360);
              }}
              className="btn-icon-nvim"
              title="Pivoter de 90 degres"
              data-clickable="true"
            >
              <RotateCw size={13} />
            </button>

            <div className="toolbar-separator" />

            <button
              onClick={() => setShowDemoPdf(false)}
              className="btn-icon-nvim"
              title="Quitter le rapport de demonstration"
              data-clickable="true"
              style={{ fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px', padding: '0 8px' }}
            >
              <X size={13} />
              <span>Fermer demo</span>
            </button>
          </div>
        )}

        {/* Actions d'exportation */}
        <div className="doc-toolbar-right">
          <button
            onClick={handleCopySource}
            className="btn-icon-nvim"
            title="Copier le contenu"
            data-clickable="true"
          >
            {copiedCode ? <Check size={14} style={{ color: 'var(--nvim-green)' }} /> : <Copy size={14} />}
          </button>

          <button
            onClick={handleDownload}
            className="btn-icon-nvim"
            title="Telecharger le document"
            data-clickable="true"
          >
            <Download size={14} />
          </button>

          <button
            onClick={handlePrint}
            className="btn-icon-nvim"
            title="Imprimer ou Exporter en PDF natif"
            data-clickable="true"
          >
            <Printer size={14} />
          </button>
        </div>
      </header>

      {/* Corps du document */}
      <div className="doc-main-body">
        {/* Volet Sommaire / Outline */}
        {showOutline && (
          <aside className="doc-outline-sidebar">
            <div className="doc-outline-header">
              <BookOpen size={12} style={{ color: 'var(--accent-blue)' }} />
              <span>Sommaire</span>
            </div>

            <div className="doc-outline-list">
              {headings.length === 0 ? (
                <div style={{ color: 'var(--nvim-comment)', fontSize: '11px', padding: '8px' }}>
                  Aucun titre detecte
                </div>
              ) : (
                headings.map((h, idx) => (
                  <a
                    key={idx}
                    href={`#${h.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      console.log("LOG_OUTLINE_HEADING_CLICK");
                      const el = document.getElementById(h.id);
                      if (el) el.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className={`outline-item level-${h.level}`}
                    data-clickable="true"
                  >
                    <span>{h.text}</span>
                  </a>
                ))
              )}
            </div>

            <div className="doc-metadata-box">
              <div className="metadata-row">
                <span>Mots</span>
                <strong style={{ color: 'var(--accent-blue)' }}>{stats.words}</strong>
              </div>
              <div className="metadata-row">
                <span>Caracteres</span>
                <strong>{stats.chars}</strong>
              </div>
              <div className="metadata-row">
                <span>Lecture</span>
                <strong style={{ color: 'var(--nvim-cyan)' }}>~{stats.readingTimeMinutes} min</strong>
              </div>
            </div>
          </aside>
        )}

        {/* Zone de contenu principale */}
        <main className="doc-content-area">
          {/* Mode Markdown Standard */}
          {activeViewMode === 'markdown' && (
            <div className="markdown-render-wrapper">
              <article className="markdown-rendered-content">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    h1: ({ children, ...props }) => {
                      const text = String(children);
                      const id = text.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                      return <h1 id={id} {...props}>{children}</h1>;
                    },
                    h2: ({ children, ...props }) => {
                      const text = String(children);
                      const id = text.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                      return <h2 id={id} {...props}>{children}</h2>;
                    },
                    h3: ({ children, ...props }) => {
                      const text = String(children);
                      const id = text.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                      return <h3 id={id} {...props}>{children}</h3>;
                    },
                    code({ className, children, ...props }) {
                      return (
                        <code className={className} {...props}>
                          {children}
                        </code>
                      );
                    },
                  }}
                >
                  {markdownContent}
                </ReactMarkdown>
              </article>
            </div>
          )}

          {/* Mode Source Brut (Neovim) */}
          {activeViewMode === 'source' && (
            <div className="markdown-source-wrapper">
              <NvimCodeEditor
                value={markdownContent}
                onChange={setMarkdownContent}
                filePath="README.md"
                isActive={true}
                autoFocus={true}
              />
            </div>
          )}

          {/* Mode Split : Source a gauche, Rendu a droite */}
          {activeViewMode === 'split' && (
            <div className="markdown-split-container">
              <div className="split-pane-half">
                <div className="split-pane-label">Editeur Markdown (Neovim)</div>
                <NvimCodeEditor
                  value={markdownContent}
                  onChange={setMarkdownContent}
                  filePath="README.md"
                  isActive={true}
                  autoFocus={true}
                />
              </div>

              <div className="split-pane-half">
                <div className="split-pane-label">Rendu Visuel</div>
                <article className="markdown-rendered-content" style={{ padding: '16px', overflowY: 'auto' }}>
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {markdownContent}
                  </ReactMarkdown>
                </article>
              </div>
            </div>
          )}

          {/* Mode Visionneuse PDF */}
          {activeViewMode === 'pdf' && (
            <>
              {userPdf ? (
                <div className="pdf-embed-container">
                  <div className="pdf-file-banner">
                    <div className="pdf-file-info">
                      <FileSpreadsheet size={15} style={{ color: 'var(--accent-blue)' }} />
                      <span className="pdf-file-name">{userPdf.name}</span>
                      {userPdf.size > 0 && (
                        <span className="pdf-file-size">{formatFileSize(userPdf.size)}</span>
                      )}
                    </div>
                    <div className="pdf-file-actions">
                      <button
                        onClick={handleOpenPdfPicker}
                        className="btn-icon-nvim"
                        title="Ouvrir un autre fichier PDF"
                        data-clickable="true"
                      >
                        <FolderOpen size={14} />
                      </button>
                      <button
                        onClick={handleClearUserPdf}
                        className="btn-icon-nvim"
                        title="Fermer ce fichier PDF"
                        data-clickable="true"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </div>
                  <object
                    data={userPdf.url}
                    type="application/pdf"
                    className="pdf-native-frame"
                  >
                    <iframe
                      src={userPdf.url}
                      className="pdf-native-frame"
                      title={userPdf.name}
                    />
                  </object>
                </div>
              ) : showDemoPdf ? (
                <div className="pdf-viewport-container">
                  <div
                    className="pdf-page-canvas"
                    style={{
                      transform: `scale(${pdfZoom / 100}) rotate(${pdfRotation}deg)`,
                      transformOrigin: 'top center',
                      transition: 'transform 0.15s ease',
                    }}
                  >
                    {/* Header de la page PDF */}
                    <div className="pdf-page-header">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#7aa2f7' }} />
                        <span style={{ fontWeight: 800, letterSpacing: '0.5px' }}>RAPPORT TECHNIQUE // VIAGENT TAURI</span>
                      </div>
                      <span style={{ color: '#565f89', fontSize: '10px' }}>REV-2026.10</span>
                    </div>

                    {/* Contenu simule selon la page */}
                    {pdfPage === 1 && (
                      <div className="pdf-page-content">
                        <div className="pdf-doc-badge">DOCUMENT OFFICIEL</div>
                        <h1 className="pdf-title">Spécification d'Architecture Desktop Clavier-First</h1>
                        <p className="pdf-subtitle">
                          Intégration d'une interface Neovim avec bufferline, lualine et hints interactifs.
                        </p>

                        <div className="pdf-meta-grid">
                          <div className="pdf-meta-card">
                            <span className="pdf-meta-label">AUTEUR</span>
                            <strong className="pdf-meta-val">Equipe Ingenierie</strong>
                          </div>
                          <div className="pdf-meta-card">
                            <span className="pdf-meta-label">STATUT</span>
                            <strong className="pdf-meta-val" style={{ color: '#9ece6a' }}>Valide & Stable</strong>
                          </div>
                          <div className="pdf-meta-card">
                            <span className="pdf-meta-label">FRAMEWORK</span>
                            <strong className="pdf-meta-val">Tauri 2.0 / React</strong>
                          </div>
                          <div className="pdf-meta-card">
                            <span className="pdf-meta-label">RESOLUTION</span>
                            <strong className="pdf-meta-val">Vectoriel 300 DPI</strong>
                          </div>
                        </div>

                        <div className="pdf-callout-box">
                          <strong>Synthese Executive</strong>
                          <p style={{ marginTop: '6px', lineHeight: '1.5' }}>
                            Le modele assure une navigation entierement deconnectee de la souris par le biais d'un graphe de raccourcis stricts. Aucun ecouteur d'evenement direct n'est tolere hors de la couche d'orchestration.
                          </p>
                        </div>
                      </div>
                    )}

                    {pdfPage === 2 && (
                      <div className="pdf-page-content">
                        <h2 style={{ fontSize: '16px', fontWeight: 700, borderBottom: '1px solid #292e42', paddingBottom: '8px' }}>
                          Metriques et Performances
                        </h2>
                        <p style={{ fontSize: '11px', color: '#a9b1d6', marginTop: '8px', lineHeight: '1.5' }}>
                          Performances relevees lors du build natif et empreinte memoire au demarrage a froid :
                        </p>

                        <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          <div className="pdf-bar-row">
                            <span style={{ width: '140px', fontSize: '10px' }}>Temps d'initialisation</span>
                            <div className="pdf-bar-track">
                              <div className="pdf-bar-fill" style={{ width: '35%', background: '#7aa2f7' }} />
                            </div>
                            <span style={{ fontSize: '10px', fontWeight: 700 }}>~120 ms</span>
                          </div>

                          <div className="pdf-bar-row">
                            <span style={{ width: '140px', fontSize: '10px' }}>Empreinte RAM</span>
                            <div className="pdf-bar-track">
                              <div className="pdf-bar-fill" style={{ width: '22%', background: '#9ece6a' }} />
                            </div>
                            <span style={{ fontSize: '10px', fontWeight: 700 }}>~48 Mo</span>
                          </div>

                          <div className="pdf-bar-row">
                            <span style={{ width: '140px', fontSize: '10px' }}>Taille du binaire</span>
                            <div className="pdf-bar-track">
                              <div className="pdf-bar-fill" style={{ width: '18%', background: '#bb9af7' }} />
                            </div>
                            <span style={{ fontSize: '10px', fontWeight: 700 }}>~4.2 Mo</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {pdfPage === 3 && (
                      <div className="pdf-page-content">
                        <h2 style={{ fontSize: '16px', fontWeight: 700, borderBottom: '1px solid #292e42', paddingBottom: '8px' }}>
                          Signatures et Validation
                        </h2>
                        <p style={{ fontSize: '11px', color: '#a9b1d6', marginTop: '8px', lineHeight: '1.5' }}>
                          Ce document tient lieu d'attestation de conformite technique.
                        </p>

                        <div style={{ marginTop: '32px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                          <div className="pdf-signature-box">
                            <span style={{ fontSize: '10px', color: '#565f89' }}>VERIFICATEUR TECHNIQUE</span>
                            <div style={{ height: '40px', borderBottom: '1px dashed #3b4261', marginTop: '10px' }} />
                            <span style={{ fontSize: '9px', color: '#7aa2f7', marginTop: '4px', display: 'block' }}>Approuve numériquement</span>
                          </div>

                          <div className="pdf-signature-box">
                            <span style={{ fontSize: '10px', color: '#565f89' }}>RESPONSABLE PRODUIT</span>
                            <div style={{ height: '40px', borderBottom: '1px dashed #3b4261', marginTop: '10px' }} />
                            <span style={{ fontSize: '9px', color: '#9ece6a', marginTop: '4px', display: 'block' }}>Conforme aux exigences</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Footer de la page PDF */}
                    <div className="pdf-page-footer">
                      <span>CONFIDENTIEL // PROPRIETE INTERNE</span>
                      <span>PAGE {pdfPage} SUR 3</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  className="pdf-dropzone-wrapper"
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                >
                  <div className={`pdf-dropzone ${isDragging ? 'dragging' : ''}`}>
                    <Upload size={36} style={{ color: 'var(--accent-blue)', opacity: 0.85 }} />
                    <div>
                      <h3 className="pdf-dropzone-title">Glissez-déposez votre fichier PDF ici</h3>
                      <p className="pdf-dropzone-desc">
                        ou utilisez le sélecteur pour charger un document depuis votre système
                      </p>
                    </div>

                    <div className="pdf-dropzone-buttons">
                      <button
                        onClick={handleOpenPdfPicker}
                        className="pdf-btn-primary"
                        data-clickable="true"
                      >
                        <FolderOpen size={14} />
                        <span>Parcourir les fichiers</span>
                      </button>

                      <button
                        onClick={() => {
                          console.log("LOG_DOC_SHOW_DEMO_PDF");
                          setShowDemoPdf(true);
                        }}
                        className="pdf-btn-secondary"
                        data-clickable="true"
                      >
                        <FileText size={14} />
                        <span>Rapport de démonstration</span>
                      </button>
                    </div>

                    <form onSubmit={handleLoadPath} className="pdf-path-form">
                      <input
                        type="text"
                        value={pathInput}
                        onChange={(e) => setPathInput(e.target.value)}
                        placeholder="Ou collez un chemin local (ex: C:/docs/rapport.pdf) ou URL..."
                        className="pdf-path-input"
                      />
                      <button
                        type="submit"
                        className="pdf-btn-secondary"
                        style={{ padding: '6px 12px' }}
                        data-clickable="true"
                      >
                        Charger
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
};
export default DocumentViewerPage;
