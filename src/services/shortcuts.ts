import defaultKeybindings from '../config/keybindings.json';
import { Keybind } from '../types';

type CommandCallback = () => void;

export interface ShortcutContextState {
  cloudActive: boolean;
  cloudExplorerFocused: boolean;
}

class ShortcutManager {
  private listeners = new Map<string, Set<CommandCallback>>();
  private context: ShortcutContextState = {
    cloudActive: false,
    cloudExplorerFocused: false,
  };

  subscribe(commandId: string, callback: CommandCallback): () => void {
    if (!this.listeners.has(commandId)) {
      this.listeners.set(commandId, new Set());
    }
    this.listeners.get(commandId)!.add(callback);

    return () => {
      this.listeners.get(commandId)?.delete(callback);
    };
  }

  trigger(commandId: string): void {
    const callbacks = this.listeners.get(commandId);
    if (callbacks) {
      callbacks.forEach((cb) => cb());
    }
  }

  setContext(patch: Partial<ShortcutContextState>): void {
    this.context = {
      ...this.context,
      ...patch,
    };
  }

  getContext(): ShortcutContextState {
    return this.context;
  }
}

export const shortcutManager = new ShortcutManager();

export function getKeybindingDisplay(commandId: string): string {
  const bindings = defaultKeybindings as Keybind[];
  const found = bindings.find((b) => b.command === commandId);
  if (!found) return '';

  const keys = Array.isArray(found.key) ? found.key : [found.key];
  return keys
    .filter(Boolean)
    .map((k) => k.replace(/<leader>/gi, 'Space '))
    .join(' ou ');
}

export function getKeybindingName(commandId: string, fallback: string = ''): string {
  const bindings = defaultKeybindings as Keybind[];
  const found = bindings.find((b) => b.command === commandId);
  return found?.name || fallback;
}
