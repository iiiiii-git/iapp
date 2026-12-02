import { EditorCursorPosition } from '../types';

export type NvimEditorMode = 'NORMAL' | 'INSERT' | 'VISUAL';

interface EditorRuntimeState {
  mode: NvimEditorMode;
  cursorPos?: EditorCursorPosition;
  active: boolean;
}

type EditorStateListener = (state: EditorRuntimeState) => void;

class EditorBridge {
  private listeners = new Set<EditorStateListener>();
  private state: EditorRuntimeState = {
    mode: 'NORMAL',
    cursorPos: undefined,
    active: false,
  };

  subscribe(listener: EditorStateListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    this.listeners.forEach((l) => l(this.state));
  }

  reportFocus(active: boolean, mode?: NvimEditorMode, cursorPos?: EditorCursorPosition): void {
    this.state = {
      active,
      mode: mode ?? (active ? this.state.mode : 'NORMAL'),
      cursorPos: active ? cursorPos ?? this.state.cursorPos : undefined,
    };
    this.notify();
  }

  reportMode(mode: NvimEditorMode): void {
    if (!this.state.active && mode === this.state.mode) return;
    this.state = {
      ...this.state,
      active: true,
      mode,
    };
    this.notify();
  }

  reportCursor(cursorPos: EditorCursorPosition): void {
    this.state = {
      ...this.state,
      active: true,
      cursorPos,
    };
    this.notify();
  }

  getState(): EditorRuntimeState {
    return this.state;
  }
}

export const editorBridge = new EditorBridge();
