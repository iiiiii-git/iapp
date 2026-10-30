import React, { useState, useRef, useEffect } from 'react';
import {
  FileText,
  Upload,
  FolderOpen,
  X,
  ZoomIn,
  ZoomOut,
  RotateCw,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
} from 'lucide-react';
import { convertFileSrc } from '@tauri-apps/api/core';
import { useShortcut } from '../../hooks/useShortcut';

export interface PdfViewerProps {
  initialUrl?: string;
  initialPath?: string;
  onClose?: () => void;
}

export const PdfViewer: React.FC<PdfViewerProps> = ({
  initialUrl,
  initialPath,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [userPdf, setUserPdf] = useState<{
    name: string;
    path?: string;
    size: number;
    url: string;
  } | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [pathInput, setPathInput] = useState<string>('');
  const [showDemoPdf, setShowDemoPdf] = useState<boolean>(false);
  const [pdfZoom, setPdfZoom] = useState<number>(100);
  const [pdfPage, setPdfPage] = useState<number>(1);
  const [pdfRotation, setPdfRotation] = useState<number>(0);
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    if (initialPath) {
      console.log("LOG_PDF_LOAD_FROM_INITIAL_PATH");
      const targetUrl = convertFileSrc(initialPath);
      const fileName = initialPath.split(/[\\/]/).pop() || 'document.pdf';
      setUserPdf({
        name: fileName,
        path: initialPath,
        size: 0,
        url: targetUrl,
      });
      setShowDemoPdf(false);
    } else if (initialUrl) {
      console.log("LOG_PDF_LOAD_FROM_INITIAL_URL");
      setUserPdf({
        name: 'document.pdf',
        size: 0,
        url: initialUrl,
      });
      setShowDemoPdf(false);
    }
  }, [initialPath, initialUrl]);

  const handleOpenPdfPicker = () => {
    console.log("LOG_PDF_TRIGGER_PICKER");
    fileInputRef.current?.click();
  };

  useShortcut('doc.openPdf', handleOpenPdfPicker);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    console.log("LOG_PDF_FILE_INPUT_CHANGE");
    const file = e.target.files?.[0];
    if (file) {
      loadSelectedFile(file);
    }
  };

  const loadSelectedFile = (file: File) => {
    console.log("LOG_PDF_LOAD_BLOB");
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
    console.log("LOG_PDF_DROP");
    const file = e.dataTransfer.files?.[0];
    if (file && (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf'))) {
      loadSelectedFile(file);
    }
  };

  const handleLoadPath = (e: React.FormEvent) => {
    e.preventDefault();
    console.log("LOG_PDF_LOAD_PATH");
    const clean = pathInput.trim();
    if (!clean) return;

    let targetUrl = clean;
    if (!clean.startsWith('http://') && !clean.startsWith('https://')) {
      targetUrl = convertFileSrc(clean);
    }
    const fileName = clean.split(/[\\/]/).pop() || 'document.pdf';
    setUserPdf({
      name: fileName,
      path: clean,
      size: 0,
      url: targetUrl,
    });
    setShowDemoPdf(false);
    setPathInput('');
  };

  const handleClear = () => {
    console.log("LOG_PDF_CLEAR");
    if (userPdf?.url && userPdf.url.startsWith('blob:')) {
      URL.revokeObjectURL(userPdf.url);
    }
    setUserPdf(null);
  };

  const handleCopyPath = () => {
    if (userPdf?.path) {
      console.log("LOG_PDF_COPY_PATH");
      navigator.clipboard.writeText(userPdf.path);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleReload = () => {
    if (userPdf) {
      console.log("LOG_PDF_RELOAD");
      const base = userPdf.path ? convertFileSrc(userPdf.path) : userPdf.url.split('#')[0];
      setUserPdf({
        ...userPdf,
        url: `${base}${base.includes('?') ? '&' : '?'}reload=${Date.now()}`,
      });
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '';
    if (bytes < 1024) return `${bytes} o`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;
  };

  return (
    <div className="pdf-viewer-root">
      <input
        id="pdf-picker-input"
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

      <header className="pdf-unified-header">
        <div className="pdf-header-left">
          {userPdf ? (
            <>
              <span className="pdf-type-badge">PDF</span>
              <span className="pdf-doc-title" title={userPdf.path || userPdf.name}>
                {userPdf.name}
              </span>
              {userPdf.path && (
                <span className="pdf-path-tag" title={userPdf.path}>
                  {userPdf.path}
                </span>
              )}
              {userPdf.size > 0 && (
                <span className="pdf-size-tag">
                  {formatFileSize(userPdf.size)}
                </span>
              )}
            </>
          ) : showDemoPdf ? (
            <>
              <span className="pdf-type-badge">DEMO</span>
              <span className="pdf-doc-title">Rapport d'Architecture Desktop</span>
            </>
          ) : (
            <>
              <span className="pdf-type-badge">PDF</span>
              <span className="pdf-doc-title">Lecteur de Documents</span>
            </>
          )}
        </div>

        <div className="pdf-header-center">
          {userPdf && (
            <>
              {userPdf.path && (
                <button
                  onClick={handleCopyPath}
                  className="btn-icon-nvim"
                  title="Copier le chemin absolu"
                  data-clickable="true"
                >
                  {copied ? (
                    <Check size={13} style={{ color: '#9ece6a' }} />
                  ) : (
                    <Copy size={13} />
                  )}
                </button>
              )}
              <button
                onClick={handleReload}
                className="btn-icon-nvim"
                title="Recharger le document"
                data-clickable="true"
              >
                <RotateCw size={13} />
              </button>
            </>
          )}

          {showDemoPdf && !userPdf && (
            <>
              <button
                onClick={() => {
                  console.log("LOG_PDF_DEMO_PREV");
                  setPdfPage((p) => Math.max(1, p - 1));
                }}
                disabled={pdfPage <= 1}
                className="btn-icon-nvim"
                data-clickable="true"
              >
                <ChevronLeft size={14} />
              </button>

              <span className="pdf-page-indicator">Page {pdfPage} / 3</span>

              <button
                onClick={() => {
                  console.log("LOG_PDF_DEMO_NEXT");
                  setPdfPage((p) => Math.min(3, p + 1));
                }}
                disabled={pdfPage >= 3}
                className="btn-icon-nvim"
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
                data-clickable="true"
              >
                <RotateCw size={13} />
              </button>

              <button
                onClick={() => setShowDemoPdf(false)}
                className="btn-icon-nvim"
                data-clickable="true"
                style={{ fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px', padding: '0 8px' }}
              >
                <X size={13} />
                <span>Fermer démo</span>
              </button>
            </>
          )}
        </div>

        <div className="pdf-header-right">
          <button
            onClick={handleOpenPdfPicker}
            className="pdf-top-btn"
            data-clickable="true"
            title="Ouvrir un fichier PDF local (<leader>do)"
          >
            <FolderOpen size={13} style={{ color: 'var(--accent-blue)' }} />
            <span>Ouvrir</span>
          </button>

          {userPdf && (
            <button
              onClick={handleClear}
              className="btn-icon-nvim"
              title="Fermer ce document"
              data-clickable="true"
            >
              <X size={14} />
            </button>
          )}

          {onClose && (
            <button
              onClick={onClose}
              className="btn-icon-nvim"
              title="Fermer le visualiseur"
              data-clickable="true"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </header>

      <main style={{ flex: 1, width: '100%', height: 'calc(100% - 38px)', overflow: 'hidden' }}>
        {userPdf ? (
          <div className="pdf-embed-wrapper">
            <object
              key={userPdf.url}
              data={`${userPdf.url}#view=FitH&toolbar=1&navpanes=0`}
              type="application/pdf"
              className="pdf-viewport-frame"
            >
              <iframe
                src={`${userPdf.url}#view=FitH&toolbar=1&navpanes=0`}
                className="pdf-viewport-frame"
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
              <div className="pdf-page-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#7aa2f7' }} />
                  <span style={{ fontWeight: 800, letterSpacing: '0.5px' }}>RAPPORT TECHNIQUE // VIAGENT TAURI</span>
                </div>
                <span style={{ color: '#565f89', fontSize: '10px' }}>REV-2026.10</span>
              </div>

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
                      Le modele assure une navigation entierement deconnectee de la souris par le biais d'un graphe de raccourcis stricts.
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
                </div>
              )}

              <div className="pdf-page-footer">
                <span>CONFIDENTIEL // PROPRIETE INTERNE</span>
                <span>PAGE {pdfPage} SUR 3</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="pdf-empty-container">
            <div className="pdf-card">
              <div className="pdf-card-header">
                <div className="pdf-card-dots">
                  <span className="dot dot-red" />
                  <span className="dot dot-yellow" />
                  <span className="dot dot-green" />
                </div>
                <div className="pdf-card-title">
                  <FileText size={13} style={{ color: 'var(--accent-blue)' }} />
                  <span>lecteur_pdf.nvim</span>
                </div>
                <span className="pdf-mode-pill">NORMAL</span>
              </div>

              <div
                className={`pdf-drop-zone ${isDragging ? 'is-dragging' : ''}`}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
              >
                <div className="pdf-drop-icon">
                  <Upload size={24} />
                </div>
                <h3 className="pdf-drop-heading">Glisser un fichier PDF</h3>
                <p className="pdf-drop-hint">
                  Glissez-déposez un document ou utilisez le raccourci clavier
                </p>

                <div className="pdf-button-group">
                  <button
                    onClick={handleOpenPdfPicker}
                    className="pdf-btn-accent"
                    data-clickable="true"
                  >
                    <FolderOpen size={13} />
                    <span>Parcourir les fichiers</span>
                    <kbd className="pdf-kbd">Space d o</kbd>
                  </button>

                  <button
                    onClick={() => {
                      console.log("LOG_PDF_SHOW_DEMO");
                      setShowDemoPdf(true);
                    }}
                    className="pdf-btn-ghost"
                    data-clickable="true"
                  >
                    <FileText size={13} />
                    <span>Rapport démo</span>
                  </button>
                </div>
              </div>

              <form onSubmit={handleLoadPath} className="pdf-terminal-form">
                <span className="pdf-prompt-symbol">❯</span>
                <input
                  type="text"
                  value={pathInput}
                  onChange={(e) => setPathInput(e.target.value)}
                  placeholder="Chemin absolu ou URL (ex: C:/docs/rapport.pdf)..."
                  className="pdf-terminal-input"
                  spellCheck={false}
                />
                <button
                  type="submit"
                  className="pdf-submit-btn"
                  data-clickable="true"
                >
                  <span>Ouvrir</span>
                </button>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
export default PdfViewer;
