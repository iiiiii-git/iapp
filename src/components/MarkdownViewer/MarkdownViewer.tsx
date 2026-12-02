import React, { useState, useMemo, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  FileText,
  FileCode,
  Download,
  Copy,
  Check,
  BookOpen,
  ListTree,
  Columns,
  Printer,
  FolderOpen,
  Eye,
} from 'lucide-react';
import { invoke } from '@tauri-apps/api/core';
import { useShortcut } from '../../hooks/useShortcut';
import { NvimCodeEditor } from '../NvimEditor/NvimCodeEditor';

export interface MarkdownViewerProps {
  initialContent?: string;
  filePath?: string;
  onClose?: () => void;
  isActive?: boolean;
}

const DEFAULT_DOC_SAMPLE = `# Documentation Projet & Architecture

Ce visualiseur offre une restitution dynamique et soignee de vos documents **Markdown**.

> **Paradigme Clavier-First**
> Utilisez les raccourcis configurés pour naviguer entre buffers ou affichez les hints avec la touche \`f\`.

## Fonctionnalités Disponibles

- Rendu vectoriel du code et citations
- Table des matieres interactive
- Statistiques de lecture en temps reel
- Synchronisation bi-directionnelle avec l'Explorateur de Fichiers

## Comparatif Technique

| Moteur | Usage | Latence |
| :--- | :--- | :--- |
| **react-markdown** | Parsing AST | < 5 ms |
| **remark-gfm** | Extensions GitHub | Instantanee |
| **Tauri Core** | Lecture FS | Native |
`;

export const MarkdownViewer: React.FC<MarkdownViewerProps> = ({
  initialContent,
  filePath,
  onClose,
  isActive = true,
}) => {
  const contentAreaRef = useRef<HTMLElement>(null);
  const [content, setContent] = useState<string>(initialContent || DEFAULT_DOC_SAMPLE);
  const [viewMode, setViewMode] = useState<'render' | 'source' | 'split'>('render');
  const [showOutline, setShowOutline] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);
  const [currentPath, setCurrentPath] = useState<string | undefined>(filePath);

  useShortcut('nav.down', () => {
    if (!isActive) return;
    contentAreaRef.current?.scrollBy({ top: 120, behavior: 'smooth' });
  });

  useShortcut('nav.up', () => {
    if (!isActive) return;
    contentAreaRef.current?.scrollBy({ top: -120, behavior: 'smooth' });
  });

  useEffect(() => {
    if (initialContent) {
      setContent(initialContent);
    }
  }, [initialContent]);

  useEffect(() => {
    if (filePath) {
      setCurrentPath(filePath);
      invoke<string>('read_file_content', { path: filePath })
        .then((fileText) => {
          console.log("LOG_MARKDOWN_FILE_LOADED");
          setContent(fileText);
        })
        .catch((err) => {
          console.log(`LOG_MARKDOWN_READ_ERROR: ${err}`);
        });
    }
  }, [filePath]);

  const stats = useMemo(() => {
    const words = content.trim().split(/\s+/).filter(Boolean).length;
    const chars = content.length;
    const readingTime = Math.max(1, Math.ceil(words / 200));
    return { words, chars, readingTime };
  }, [content]);

  const headings = useMemo(() => {
    const lines = content.split('\n');
    const list: { level: number; text: string; id: string }[] = [];
    lines.forEach((line) => {
      const match = line.match(/^(#{1,3})\s+(.+)$/);
      if (match) {
        const level = match[1].length;
        const text = match[2].trim();
        const id = text.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        list.push({ level, text, id });
      }
    });
    return list;
  }, [content]);

  const handleCopy = () => {
    console.log("LOG_MARKDOWN_COPY");
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    console.log("LOG_MARKDOWN_DOWNLOAD");
    const blob = new Blob([content], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = currentPath ? currentPath.split(/[\\/]/).pop() || 'document.md' : 'document.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    console.log("LOG_MARKDOWN_PRINT");
    window.print();
  };

  const handleSaveMarkdown = async () => {
    if (!currentPath) {
      console.log("LOG_MARKDOWN_SAVE_NO_PATH");
      return;
    }
    try {
      console.log(`LOG_MARKDOWN_SAVE_FILE: ${currentPath}`);
      await invoke('write_file_content', { path: currentPath, content });
    } catch (err) {
      console.log(`LOG_MARKDOWN_SAVE_ERROR: ${err}`);
    }
  };

  return (
    <div className="doc-viewer-container">
      <header className="doc-toolbar">
        <div className="doc-toolbar-left">
          <div className="doc-mode-selector">
            <button
              onClick={() => {
                console.log("LOG_MARKDOWN_MODE_RENDER");
                setViewMode('render');
              }}
              className={`doc-mode-btn ${viewMode === 'render' ? 'active' : ''}`}
              data-clickable="true"
            >
              <Eye size={13} />
              <span>Preview</span>
            </button>

            <button
              onClick={() => {
                console.log("LOG_MARKDOWN_MODE_SOURCE");
                setViewMode('source');
              }}
              className={`doc-mode-btn ${viewMode === 'source' ? 'active' : ''}`}
              data-clickable="true"
            >
              <FileCode size={13} />
              <span>Source</span>
            </button>

            <button
              onClick={() => {
                console.log("LOG_MARKDOWN_MODE_SPLIT");
                setViewMode('split');
              }}
              className={`doc-mode-btn ${viewMode === 'split' ? 'active' : ''}`}
              data-clickable="true"
            >
              <Columns size={13} />
              <span>Split</span>
            </button>
          </div>

          <button
            onClick={() => {
              console.log("LOG_MARKDOWN_TOGGLE_OUTLINE");
              setShowOutline((prev) => !prev);
            }}
            className={`btn-icon-nvim ${showOutline ? 'active' : ''}`}
            title="Afficher/Masquer le sommaire"
            data-clickable="true"
          >
            <ListTree size={14} />
          </button>
        </div>

        <div className="doc-toolbar-center">
          {currentPath && (
            <span className="pdf-page-indicator" style={{ maxWidth: '400px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {currentPath}
            </span>
          )}
        </div>

        <div className="doc-toolbar-right">
          <button
            onClick={handleCopy}
            className="btn-icon-nvim"
            title="Copier le Markdown"
            data-clickable="true"
          >
            {copied ? <Check size={14} style={{ color: 'var(--nvim-green)' }} /> : <Copy size={14} />}
          </button>

          <button
            onClick={handleDownload}
            className="btn-icon-nvim"
            title="Télécharger le fichier"
            data-clickable="true"
          >
            <Download size={14} />
          </button>

          <button
            onClick={handlePrint}
            className="btn-icon-nvim"
            title="Imprimer"
            data-clickable="true"
          >
            <Printer size={14} />
          </button>
        </div>
      </header>

      <div className="doc-main-body">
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
                      console.log("LOG_MARKDOWN_OUTLINE_JUMP");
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
                <strong style={{ color: 'var(--nvim-cyan)' }}>~{stats.readingTime} min</strong>
              </div>
            </div>
          </aside>
        )}

        <main className="doc-content-area" ref={contentAreaRef}>
          {viewMode === 'render' && (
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
                  }}
                >
                  {content}
                </ReactMarkdown>
              </article>
            </div>
          )}

          {viewMode === 'source' && (
            <div className="markdown-source-wrapper">
              <NvimCodeEditor
                value={content}
                onChange={setContent}
                filePath={currentPath || 'document.md'}
                isActive={isActive}
                autoFocus={true}
                onExSave={handleSaveMarkdown}
              />
            </div>
          )}

          {viewMode === 'split' && (
            <div className="markdown-split-container">
              <div className="split-pane-half">
                <div className="split-pane-label">Editeur Markdown (Neovim)</div>
                <NvimCodeEditor
                  value={content}
                  onChange={setContent}
                  filePath={currentPath || 'document.md'}
                  isActive={isActive}
                  autoFocus={true}
                  onExSave={handleSaveMarkdown}
                />
              </div>

              <div className="split-pane-half">
                <div className="split-pane-label">Rendu Visuel</div>
                <article className="markdown-rendered-content" style={{ padding: '16px', overflowY: 'auto' }}>
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {content}
                  </ReactMarkdown>
                </article>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
export default MarkdownViewer;
