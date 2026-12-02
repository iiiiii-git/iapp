import React, { useEffect, useRef, useState } from 'react';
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
import { EditorCursorPosition } from '../../types';
import { initVimSystemClipboard, syncSystemClipboardToVim } from '../../services/vimClipboard';
import { editorBridge, NvimEditorMode } from '../../services/editorBridge';
import editorConfig from '../../config/editorConfig.json';
import {
  buildLineNumberExtension,
  editorRegistry,
  getLanguageExtension,
  nvimEditorTheme,
  registerVimExCommands,
} from './nvimShared';

export interface NvimCodeEditorProps {
  value: string;
  onChange: (nextValue: string) => void;
  filePath?: string;
  isActive?: boolean;
  autoFocus?: boolean;
  onModeChange?: (mode: NvimEditorMode) => void;
  onCursorChange?: (pos: EditorCursorPosition) => void;
  onExSave?: () => void | Promise<unknown>;
  onPasteFiles?: (files: FileList) => void;
  className?: string;
}

export const NvimCodeEditor: React.FC<NvimCodeEditorProps> = ({
  value,
  onChange,
  filePath = 'document.md',
  isActive = true,
  autoFocus = false,
  onModeChange,
  onCursorChange,
  onExSave,
  onPasteFiles,
  className = '',
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const languageCompartmentRef = useRef(new Compartment());
  const lineNumberCompartmentRef = useRef(new Compartment());
  const wrapCompartmentRef = useRef(new Compartment());

  const [relativeNumbers, setRelativeNumbers] = useState<boolean>(
    Boolean(editorConfig.relativeLineNumbers)
  );
  const [lineWrapping, setLineWrapping] = useState<boolean>(
    Boolean(editorConfig.lineWrapping)
  );

  const initialValueRef = useRef(value);
  const prevFilePathRef = useRef(filePath);
  const modeRef = useRef<NvimEditorMode>('NORMAL');
  const cursorRef = useRef<EditorCursorPosition>({ line: 1, col: 1 });
  const isFocusedRef = useRef<boolean>(false);

  const onChangeRef = useRef(onChange);
  const onModeChangeRef = useRef(onModeChange);
  const onCursorChangeRef = useRef(onCursorChange);
  const onExSaveRef = useRef(onExSave);
  const onPasteFilesRef = useRef(onPasteFiles);

  onChangeRef.current = onChange;
  onModeChangeRef.current = onModeChange;
  onCursorChangeRef.current = onCursorChange;
  onExSaveRef.current = onExSave;
  onPasteFilesRef.current = onPasteFiles;

  useEffect(() => {
    if (!hostRef.current) return;
    registerVimExCommands();
    initVimSystemClipboard();
    void syncSystemClipboardToVim();

    const startState = EditorState.create({
      doc: initialValueRef.current,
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
        EditorView.domEventHandlers({
          paste: (event) => {
            const files = event.clipboardData?.files;
            if (files && files.length > 0 && onPasteFilesRef.current) {
              event.preventDefault();
              onPasteFilesRef.current(files);
              return true;
            }
            return false;
          },
        }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString());
          }
          if (update.selectionSet || update.docChanged) {
            const head = update.state.selection.main.head;
            const line = update.state.doc.lineAt(head);
            const pos: EditorCursorPosition = {
              line: line.number,
              col: head - line.from + 1,
            };
            cursorRef.current = pos;
            if (isFocusedRef.current) {
              editorBridge.reportCursor(pos);
            }
            onCursorChangeRef.current?.(pos);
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
      save: async () => {
        if (onExSaveRef.current) {
          await onExSaveRef.current();
          return true;
        }
        return false;
      },
      close: () => {},
      setRelativeNumbers: (enabled: boolean) => {
        console.log(`LOG_NVIM_EMBED_SET_RNU: ${enabled}`);
        setRelativeNumbers(enabled);
      },
      setLineWrapping: (enabled: boolean) => {
        console.log(`LOG_NVIM_EMBED_SET_WRAP: ${enabled}`);
        setLineWrapping(enabled);
      },
    });

    const cm = getCM(view);
    const handleVimModeChange = (evt: { mode?: string }) => {
      const raw = (evt?.mode || 'normal').toLowerCase();
      const mapped: NvimEditorMode =
        raw === 'insert' ? 'INSERT' : raw === 'visual' ? 'VISUAL' : 'NORMAL';
      modeRef.current = mapped;
      if (isFocusedRef.current) {
        editorBridge.reportMode(mapped);
      }
      onModeChangeRef.current?.(mapped);
    };

    if (cm) {
      cm.on('vim-mode-change', handleVimModeChange);
    }

    return () => {
      if (isFocusedRef.current) {
        editorBridge.reportFocus(false, 'NORMAL');
      }
      if (cm) {
        cm.off('vim-mode-change', handleVimModeChange);
      }
      editorRegistry.delete(view);
      view.destroy();
      viewRef.current = null;
    };
  }, []);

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
    const view = viewRef.current;
    if (!view) return;

    const pathChanged = filePath !== prevFilePathRef.current;
    if (pathChanged) {
      prevFilePathRef.current = filePath;
      view.dispatch({
        effects: languageCompartmentRef.current.reconfigure(getLanguageExtension(filePath)),
      });
    }

    const currentDoc = view.state.doc.toString();
    if (value !== currentDoc) {
      view.dispatch({
        changes: { from: 0, to: currentDoc.length, insert: value },
        ...(pathChanged ? { selection: { anchor: 0 } } : {}),
      });
    }
  }, [value, filePath]);

  useEffect(() => {
    if (isActive && autoFocus && viewRef.current) {
      void syncSystemClipboardToVim();
      const timer = setTimeout(() => {
        viewRef.current?.focus();
      }, 20);
      return () => clearTimeout(timer);
    }
  }, [isActive, autoFocus]);

  return (
    <div
      className={className ? `nvim-code-embed ${className}` : 'nvim-code-embed'}
      data-nvim-editor="true"
      onFocusCapture={() => {
        isFocusedRef.current = true;
        editorBridge.reportFocus(true, modeRef.current, cursorRef.current);
        void syncSystemClipboardToVim();
      }}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          isFocusedRef.current = false;
          editorBridge.reportFocus(false, 'NORMAL');
        }
      }}
    >
      <div ref={hostRef} className="nvim-editor-host" />
    </div>
  );
};

export default NvimCodeEditor;
