import { EditorState, Extension } from '@codemirror/state';
import { EditorView, lineNumbers } from '@codemirror/view';
import { javascript } from '@codemirror/lang-javascript';
import { rust } from '@codemirror/lang-rust';
import { markdown } from '@codemirror/lang-markdown';
import { json } from '@codemirror/lang-json';
import { css } from '@codemirror/lang-css';
import { html } from '@codemirror/lang-html';
import { python } from '@codemirror/lang-python';
import { sql } from '@codemirror/lang-sql';
import { Vim, CodeMirrorV, ExParams } from '@replit/codemirror-vim';

export interface EditorCallbacks {
  save: (targetPath?: string) => Promise<boolean>;
  close: (force?: boolean) => void;
  setRelativeNumbers: (enabled: boolean) => void;
  setLineWrapping: (enabled: boolean) => void;
}

export const editorRegistry = new WeakMap<EditorView, EditorCallbacks>();
let exCommandsRegistered = false;

export function registerVimExCommands(): void {
  if (exCommandsRegistered) return;
  exCommandsRegistered = true;

  Vim.defineEx('write', 'w', (cm: CodeMirrorV, params: ExParams) => {
    const view = cm.cm6 as EditorView | undefined;
    const callbacks = view ? editorRegistry.get(view) : undefined;
    const argPath =
      params.args && params.args.length > 0 ? params.args.join(' ').trim() : undefined;
    if (callbacks) {
      void callbacks.save(argPath);
    }
  });

  Vim.defineEx('quit', 'q', (cm: CodeMirrorV, params: ExParams) => {
    const view = cm.cm6 as EditorView | undefined;
    const callbacks = view ? editorRegistry.get(view) : undefined;
    const force = Boolean(params.input?.includes('!') || params.argString?.trim() === '!');
    if (callbacks) {
      callbacks.close(force);
    }
  });

  Vim.defineEx('wq', 'wq', async (cm: CodeMirrorV, params: ExParams) => {
    const view = cm.cm6 as EditorView | undefined;
    const callbacks = view ? editorRegistry.get(view) : undefined;
    const argPath =
      params.args && params.args.length > 0 ? params.args.join(' ').trim() : undefined;
    if (callbacks) {
      const saved = await callbacks.save(argPath);
      if (saved) {
        callbacks.close(true);
      }
    }
  });

  Vim.defineEx('x', 'x', async (cm: CodeMirrorV, params: ExParams) => {
    const view = cm.cm6 as EditorView | undefined;
    const callbacks = view ? editorRegistry.get(view) : undefined;
    const argPath =
      params.args && params.args.length > 0 ? params.args.join(' ').trim() : undefined;
    if (callbacks) {
      const saved = await callbacks.save(argPath);
      if (saved) {
        callbacks.close(true);
      }
    }
  });

  Vim.defineEx('set', 'se', (cm: CodeMirrorV, params: ExParams) => {
    const view = cm.cm6 as EditorView | undefined;
    const callbacks = view ? editorRegistry.get(view) : undefined;
    if (!callbacks) return;

    const option = (params.argString || '').trim().toLowerCase();
    if (option === 'relativenumber' || option === 'rnu') {
      callbacks.setRelativeNumbers(true);
    } else if (option === 'norelativenumber' || option === 'nornu') {
      callbacks.setRelativeNumbers(false);
    } else if (option === 'wrap') {
      callbacks.setLineWrapping(true);
    } else if (option === 'nowrap') {
      callbacks.setLineWrapping(false);
    }
  });
}

export function getLanguageExtension(path?: string): Extension {
  if (!path) return [];
  const ext = path.split('.').pop()?.toLowerCase() || '';
  switch (ext) {
    case 'ts':
    case 'tsx':
      return javascript({ jsx: ext === 'tsx', typescript: true });
    case 'js':
    case 'jsx':
    case 'mjs':
    case 'cjs':
      return javascript({ jsx: ext === 'jsx', typescript: false });
    case 'rs':
      return rust();
    case 'md':
    case 'markdown':
      return markdown();
    case 'json':
      return json();
    case 'css':
    case 'scss':
      return css();
    case 'html':
    case 'htm':
    case 'xml':
    case 'svg':
      return html();
    case 'py':
      return python();
    case 'sql':
      return sql();
    default:
      return [];
  }
}

export function buildLineNumberExtension(relative: boolean): Extension {
  if (!relative) {
    return lineNumbers();
  }
  return lineNumbers({
    formatNumber: (lineNo: number, state: EditorState) => {
      const activeLine = state.doc.lineAt(state.selection.main.head).number;
      if (lineNo === activeLine) {
        return String(lineNo);
      }
      return String(Math.abs(lineNo - activeLine));
    },
  });
}

export const nvimEditorTheme = EditorView.theme(
  {
    '&': {
      height: '100%',
      backgroundColor: 'transparent',
      color: 'var(--nvim-fg)',
      fontFamily: "'JetBrains Mono', monospace",
      fontSize: '13px',
    },
    '.cm-scroller': {
      overflow: 'auto',
      fontFamily: "'JetBrains Mono', monospace",
      lineHeight: '1.6',
    },
    '.cm-content': {
      caretColor: 'var(--accent-blue)',
      padding: '10px 0',
    },
    '.cm-cursor, .cm-dropCursor': {
      borderLeftColor: 'var(--accent-blue)',
      borderLeftWidth: '2px',
    },
    '.cm-fat-cursor': {
      backgroundColor: 'var(--accent-blue) !important',
      color: '#15161e !important',
    },
    '&:not(.cm-focused) .cm-fat-cursor': {
      backgroundColor: 'transparent !important',
      outline: '1px solid var(--accent-blue)',
    },
    '.cm-gutters': {
      backgroundColor: 'var(--nvim-bg-dark)',
      color: 'var(--nvim-comment)',
      borderRight: '1px solid var(--nvim-border)',
      minWidth: '48px',
      userSelect: 'none',
    },
    '.cm-lineNumbers .cm-gutterElement': {
      padding: '0 10px 0 8px',
      minWidth: '38px',
      textAlign: 'right',
    },
    '.cm-activeLine': {
      backgroundColor: 'rgba(122, 162, 247, 0.08)',
    },
    '.cm-activeLineGutter': {
      backgroundColor: 'var(--nvim-bg-highlight)',
      color: 'var(--accent-blue)',
      fontWeight: '700',
    },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
      backgroundColor: 'rgba(122, 162, 247, 0.25)',
    },
    '.cm-panels': {
      backgroundColor: 'var(--nvim-bg-dark)',
      color: 'var(--nvim-fg)',
      borderTop: '1px solid var(--nvim-border)',
    },
    '.cm-vim-panel': {
      padding: '4px 10px',
      fontFamily: "'JetBrains Mono', monospace",
      fontSize: '12px',
    },
    '.cm-vim-panel input': {
      backgroundColor: 'transparent',
      color: 'var(--nvim-fg)',
      border: 'none',
      outline: 'none',
      fontFamily: "'JetBrains Mono', monospace",
      fontSize: '12px',
      width: 'calc(100% - 24px)',
    },
  },
  { dark: true }
);
