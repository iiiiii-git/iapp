import React, { useEffect, useRef, useState, useCallback } from 'react';
import { EditorState, Compartment } from '@codemirror/state';
import {
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  drawSelection,
  highlightSpecialChars,
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import {
  defaultHighlightStyle,
  syntaxHighlighting,
  indentOnInput,
  bracketMatching,
  foldGutter,
  foldKeymap,
} from '@codemirror/language';
import { highlightSelectionMatches } from '@codemirror/search';
import { vim, getCM } from '@replit/codemirror-vim';
import { invoke } from '@tauri-apps/api/core';
import { FileCode2, FolderOpen } from 'lucide-react';
import { EditorCursorPosition } from '../../types';
import { useShortcut } from '../../hooks/useShortcut';
import { initVimSystemClipboard, syncSystemClipboardToVim } from '../../services/vimClipboard';
import editorConfig from '../../config/editorConfig.json';
import {
  buildLineNumberExtension,
  editorRegistry,
  getLanguageExtension,
  nvimEditorTheme,
  registerVimExCommands,
} from './nvimShared';

export interface NvimEditorProps {
  filePath?: string;
  isActive?: boolean;
  onFilePathChange?: (newPath: string) => void;
  onModeChange?: (mode: 'NORMAL' | 'INSERT' | 'VISUAL') => void;
  onCursorChange?: (pos: EditorCursorPosition) => void;
  onDirtyChange?: (isDirty: boolean) => void;
  onRequestClose?: (force?: boolean) => void;
}

export const NvimEditor: React.FC<NvimEditorProps> = ({
  filePath,
  isActive = true,
  onFilePathChange,
  onModeChange,
  onCursorChange,
  onDirtyChange,
  onRequestClose,
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const languageCompartmentRef = useRef(new Compartment());
  const lineNumberCompartmentRef = useRef(new Compartment());
  const wrapCompartmentRef = useRef(new Compartment());

  const savedContentRef = useRef<string>('');
  const currentPathRef = useRef<string | undefined>(filePath);
  const isDirtyRef = useRef<boolean>(false);

  const [currentPath, setCurrentPath] = useState<string | undefined>(filePath);
  const [pathDraft, setPathDraft] = useState<string>(filePath || '');
  const [isEditingPath, setIsEditingPath] = useState<boolean>(false);
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [isFocused, setIsFocused] = useState<boolean>(false);
  const [relativeNumbers, setRelativeNumbers] = useState<boolean>(
    Boolean(editorConfig.relativeLineNumbers)
  );
  const [lineWrapping, setLineWrapping] = useState<boolean>(
    Boolean(editorConfig.lineWrapping)
  );
  const [statusMessage, setStatusMessage] = useState<string>('Pret');

  const onModeChangeRef = useRef(onModeChange);
  const onCursorChangeRef = useRef(onCursorChange);
  const onDirtyChangeRef = useRef(onDirtyChange);
  const onRequestCloseRef = useRef(onRequestClose);
  const onFilePathChangeRef = useRef(onFilePathChange);

  onModeChangeRef.current = onModeChange;
  onCursorChangeRef.current = onCursorChange;
  onDirtyChangeRef.current = onDirtyChange;
  onRequestCloseRef.current = onRequestClose;
  onFilePathChangeRef.current = onFilePathChange;

  const updateDirtyState = useCallback((dirty: boolean) => {
    isDirtyRef.current = dirty;
    setIsDirty(dirty);
    onDirtyChangeRef.current?.(dirty);
  }, []);

  const handleSave = useCallback(
    async (overridePath?: string): Promise<boolean> => {
      const view = viewRef.current;
      if (!view) return false;

      const targetPath = (overridePath || currentPathRef.current || '').trim();
      if (!targetPath) {
        console.log('LOG_EDITOR_SAVE_MISSING_PATH');
        setStatusMessage('E32: Aucun chemin — saisissez un fichier ou :w <chemin>');
        setIsEditingPath(true);
        return false;
      }

      const content = view.state.doc.toString();
      try {
        console.log(`LOG_EDITOR_WRITE_FILE: ${targetPath}`);
        await invoke('write_file_content', { path: targetPath, content });
        savedContentRef.current = content;
        currentPathRef.current = targetPath;
        setCurrentPath(targetPath);
        setPathDraft(targetPath);
        onFilePathChangeRef.current?.(targetPath);
        updateDirtyState(false);

        const lineCount = view.state.doc.lines;
        const shortName = targetPath.split(/[\\/]/).pop() || targetPath;
        setStatusMessage(`"${shortName}" ${lineCount}L ecrite(s)`);
        return true;
      } catch (err) {
        console.log(`LOG_EDITOR_WRITE_ERROR: ${err}`);
        setStatusMessage(`Erreur ecriture: ${String(err)}`);
        return false;
      }
    },
    [updateDirtyState]
  );

  const handleCloseRequest = useCallback((force = false) => {
    if (!force && isDirtyRef.current) {
      console.log('LOG_EDITOR_CLOSE_BLOCKED_DIRTY');
      setStatusMessage('E37: Modifications non enregistrees (utilisez :w, :wq ou :q!)');
      return;
    }
    console.log('LOG_EDITOR_CLOSE_REQUESTED');
    onRequestCloseRef.current?.(force);
  }, []);

  useShortcut('editor.save', () => {
    if (!isActive) return;
    console.log('LOG_EDITOR_SHORTCUT_SAVE');
    void handleSave();
  });

  useEffect(() => {
    if (!hostRef.current) return;
    registerVimExCommands();
    initVimSystemClipboard();
    void syncSystemClipboardToVim();

    const startState = EditorState.create({
      doc: '',
      extensions: [
        vim(),
        lineNumberCompartmentRef.current.of(
          buildLineNumberExtension(Boolean(editorConfig.relativeLineNumbers))
        ),
        highlightActiveLineGutter(),
        highlightSpecialChars(),
        history(),
        foldGutter(),
        drawSelection(),
        EditorState.allowMultipleSelections.of(true),
        EditorState.tabSize.of(editorConfig.tabSize || 2),
        indentOnInput(),
        syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
        bracketMatching(),
        highlightActiveLine(),
        highlightSelectionMatches(),
        wrapCompartmentRef.current.of(
          editorConfig.lineWrapping ? EditorView.lineWrapping : []
        ),
        languageCompartmentRef.current.of(getLanguageExtension(filePath)),
        keymap.of([...defaultKeymap, ...historyKeymap, ...foldKeymap, indentWithTab]),
        nvimEditorTheme,
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            const dirty = update.state.doc.toString() !== savedContentRef.current;
            updateDirtyState(dirty);
          }
          if (update.selectionSet || update.docChanged) {
            const head = update.state.selection.main.head;
            const line = update.state.doc.lineAt(head);
            onCursorChangeRef.current?.({
              line: line.number,
              col: head - line.from + 1,
            });
          }
        }),
      ],
    });

    const view = new EditorView({
      state: startState,
      parent: hostRef.current,
    });

    viewRef.current = view;

    editorRegistry.set(view, {
      save: handleSave,
      close: handleCloseRequest,
      setRelativeNumbers: (enabled: boolean) => {
        console.log(`LOG_EDITOR_SET_RELATIVENUMBER: ${enabled}`);
        setRelativeNumbers(enabled);
      },
      setLineWrapping: (enabled: boolean) => {
        console.log(`LOG_EDITOR_SET_WRAP: ${enabled}`);
        setLineWrapping(enabled);
      },
    });

    const cm = getCM(view);
    const handleVimModeChange = (evt: { mode?: string }) => {
      const raw = (evt?.mode || 'normal').toLowerCase();
      if (raw === 'insert') {
        onModeChangeRef.current?.('INSERT');
      } else if (raw === 'visual') {
        onModeChangeRef.current?.('VISUAL');
      } else {
        onModeChangeRef.current?.('NORMAL');
      }
    };

    if (cm) {
      cm.on('vim-mode-change', handleVimModeChange);
    }

    onModeChangeRef.current?.('NORMAL');
    onCursorChangeRef.current?.({ line: 1, col: 1 });

    return () => {
      if (cm) {
        cm.off('vim-mode-change', handleVimModeChange);
      }
      editorRegistry.delete(view);
      view.destroy();
      viewRef.current = null;
    };
  }, [handleSave, handleCloseRequest, updateDirtyState]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: lineNumberCompartmentRef.current.reconfigure(
        buildLineNumberExtension(relativeNumbers)
      ),
    });
  }, [relativeNumbers]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: wrapCompartmentRef.current.reconfigure(
        lineWrapping ? EditorView.lineWrapping : []
      ),
    });
  }, [lineWrapping]);

  useEffect(() => {
    currentPathRef.current = filePath;
    setCurrentPath(filePath);
    setPathDraft(filePath || '');

    const view = viewRef.current;
    if (!view) return;

    view.dispatch({
      effects: languageCompartmentRef.current.reconfigure(getLanguageExtension(filePath)),
    });

    if (!filePath) {
      savedContentRef.current = '';
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: '' },
      });
      updateDirtyState(false);
      setStatusMessage(editorConfig.defaultFileTitle);
      return;
    }

    invoke<string>('read_file_content', { path: filePath })
      .then((text) => {
        console.log(`LOG_EDITOR_FILE_LOADED: ${filePath}`);
        savedContentRef.current = text;
        view.dispatch({
          changes: { from: 0, to: view.state.doc.length, insert: text },
          selection: { anchor: 0 },
        });
        updateDirtyState(false);
        const shortName = filePath.split(/[\\/]/).pop() || filePath;
        setStatusMessage(`"${shortName}" charge`);
      })
      .catch((err) => {
        console.log(`LOG_EDITOR_READ_ERROR: ${err}`);
        setStatusMessage(`Erreur lecture: ${String(err)}`);
      });
  }, [filePath, updateDirtyState]);

  useEffect(() => {
    if (isActive && viewRef.current) {
      void syncSystemClipboardToVim();
      const timer = setTimeout(() => {
        viewRef.current?.focus();
      }, 20);
      return () => clearTimeout(timer);
    }
  }, [isActive]);

  const handlePathSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = pathDraft.trim();
    setIsEditingPath(false);
    if (!clean) return;
    currentPathRef.current = clean;
    setCurrentPath(clean);
    onFilePathChangeRef.current?.(clean);
    viewRef.current?.dispatch({
      effects: languageCompartmentRef.current.reconfigure(getLanguageExtension(clean)),
    });
    viewRef.current?.focus();
  };

  const extLabel = currentPath
    ? (currentPath.split('.').pop() || 'TXT').toUpperCase()
    : 'TXT';

  return (
    <div className="nvim-editor-root">
      <header className="nvim-editor-toolbar">
        <div className="nvim-editor-toolbar-left">
          <FileCode2 size={14} style={{ color: 'var(--accent-blue)', flexShrink: 0 }} />
          {isEditingPath ? (
            <form onSubmit={handlePathSubmit} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <input
                type="text"
                value={pathDraft}
                onChange={(e) => setPathDraft(e.target.value)}
                onBlur={() => setIsEditingPath(false)}
                placeholder="C:/chemin/vers/fichier.txt"
                autoFocus
                className="nvim-editor-path-input"
              />
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                console.log('LOG_EDITOR_EDIT_PATH');
                setIsEditingPath(true);
              }}
              className="nvim-editor-path-btn"
              title="Definir ou modifier le chemin du fichier"
              data-clickable="true"
            >
              <FolderOpen size={12} style={{ color: 'var(--nvim-comment)' }} />
              <span>{currentPath || editorConfig.defaultFileTitle}</span>
              {isDirty && <span className="nvim-editor-dirty-badge">[+]</span>}
            </button>
          )}
          <span className="nvim-editor-ext-badge">{extLabel}</span>
        </div>

        <div className="nvim-editor-toolbar-right">
          <span className="nvim-editor-status-msg" title={statusMessage}>
            {statusMessage}
          </span>
        </div>
      </header>

      <div
        className={`nvim-editor-panel panel ${isFocused ? 'is-focused' : ''}`}
        data-nvim-editor="true"
        onFocusCapture={() => {
          setIsFocused(true);
          void syncSystemClipboardToVim();
        }}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setIsFocused(false);
          }
        }}
      >
        <div ref={hostRef} className="nvim-editor-host" />
      </div>
    </div>
  );
};

export default NvimEditor;
