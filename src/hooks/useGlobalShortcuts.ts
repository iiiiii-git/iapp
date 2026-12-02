import { useEffect, useState } from 'react';
import { shortcutManager } from '../services/shortcuts';
import { Keybind } from '../types';
import defaultKeybindings from '../config/keybindings.json';

const EDITOR_NORMAL_NAVIGATION_COMMANDS = new Set(['tab.next', 'tab.prev']);

function buildPressedKeys(e: KeyboardEvent): { pressedKey: string; pressedKeys: string[] } {
  const parts: string[] = [];
  if (e.ctrlKey) parts.push('Ctrl');
  if (e.metaKey) parts.push('Cmd');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');

  if (!['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) {
    let keyName = e.key;
    if (keyName === ' ' || e.code === 'Space') {
      keyName = 'space';
    } else if (keyName.length === 1) {
      keyName = keyName.toLowerCase();
    }
    parts.push(keyName);
  }

  const pressedKey = parts.join('+');
  const pressedKeys = [pressedKey.toLowerCase()];

  /* Support des symboles accessibles via Shift (ex: ? ou /) */
  if (!e.ctrlKey && !e.altKey && !e.metaKey && e.shiftKey && e.key.length === 1) {
    const isAsciiLetter = (e.key >= 'a' && e.key <= 'z') || (e.key >= 'A' && e.key <= 'Z');
    if (!isAsciiLetter) {
      pressedKeys.push(e.key.toLowerCase());
    }
  }

  if (e.code) {
    pressedKeys.push(e.code.toLowerCase());
    if (e.shiftKey) pressedKeys.push(`shift+${e.code.toLowerCase()}`);
    if (e.altKey) pressedKeys.push(`alt+${e.code.toLowerCase()}`);
    if (e.ctrlKey) pressedKeys.push(`ctrl+${e.code.toLowerCase()}`);
  }

  return { pressedKey, pressedKeys };
}

function findMatchingKeybind(
  keybindings: Keybind[],
  leaderKey: string,
  pressedKeys: string[],
  isMeta: boolean
): Keybind | undefined {
  const ctx = shortcutManager.getContext();
  const eligibleBindings = keybindings.filter((b) => {
    if (b.when === 'cloudExplorer') {
      return ctx.cloudActive && ctx.cloudExplorerFocused;
    }
    if (b.when === 'cloudActive') {
      return ctx.cloudActive;
    }
    return true;
  });

  const orderedBindings = [...eligibleBindings].sort((a, b) => {
    const rank = (kb: Keybind) => {
      if (kb.when === 'cloudExplorer') return 0;
      if (kb.when === 'cloudActive') return 1;
      return 2;
    };
    return rank(a) - rank(b);
  });

  return orderedBindings.find((b) => {
    const keysToCheck = Array.isArray(b.key) ? b.key : [b.key];

    return keysToCheck.some((k) => {
      let targetKey = k.toLowerCase();
      targetKey = targetKey.replace(/<leader>/g, leaderKey.toLowerCase());
      targetKey = targetKey.replace(/^<c-([^>]+)>$/, 'ctrl+$1');
      const normalizedTarget = targetKey.replace('cmdorctrl', isMeta ? 'cmd' : 'ctrl');

      if (k.length === 1 && k >= 'A' && k <= 'Z' && pressedKeys.includes(`shift+${k.toLowerCase()}`)) {
        return true;
      }

      return pressedKeys.includes(normalizedTarget);
    });
  });
}

export function useGlobalShortcuts(
  leaderKey: string = 'space',
  vimMode: 'NORMAL' | 'INSERT' | 'VISUAL' = 'NORMAL',
  onExitInsertMode?: () => void,
  onKeyPress?: (keystroke: string) => void
) {
  const [keybindings] = useState<Keybind[]>(defaultKeybindings as Keybind[]);

  useEffect(() => {
    const handleEditorCaptureKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInsideNvimEditor = Boolean(target?.closest('[data-nvim-editor="true"]'));
      if (!isInsideNvimEditor) return;

      const isPanelInput = Boolean(
        target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
      );
      if (isPanelInput) return;

      const isModifierShortcut = e.ctrlKey || e.altKey || e.metaKey;
      const { pressedKey, pressedKeys } = buildPressedKeys(e);
      const match = findMatchingKeybind(keybindings, leaderKey, pressedKeys, e.metaKey);

      if (!match) return;

      const allowInNormal =
        !isModifierShortcut &&
        vimMode === 'NORMAL' &&
        EDITOR_NORMAL_NAVIGATION_COMMANDS.has(match.command);

      if (!isModifierShortcut && !allowInNormal) {
        return;
      }

      const displayKey =
        pressedKey === 'space' ? '<Space>' : pressedKey === 'Escape' ? '<Esc>' : pressedKey;
      if (onKeyPress && displayKey) {
        onKeyPress(displayKey);
      }

      e.preventDefault();
      e.stopPropagation();
      shortcutManager.trigger(match.command);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInsideNvimEditor = Boolean(target?.closest('[data-nvim-editor="true"]'));
      if (isInsideNvimEditor) {
        return;
      }

      const isPlainInput = Boolean(
        target &&
          (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
            target.isContentEditable)
      );

      const inInsertMode = isPlainInput;
      const isModifierShortcut = e.ctrlKey || e.altKey || e.metaKey;

      if (e.key === 'Escape') {
        if (isPlainInput && target) {
          target.blur();
        }
        if (onExitInsertMode) {
          onExitInsertMode();
        }
        shortcutManager.trigger('ui.handleEscape');
        return;
      }

      if (inInsertMode && !isModifierShortcut) {
        return;
      }

      const { pressedKey, pressedKeys } = buildPressedKeys(e);
      const match = findMatchingKeybind(keybindings, leaderKey, pressedKeys, e.metaKey);

      const displayKey = pressedKey === 'space' ? '<Space>' : pressedKey === 'Escape' ? '<Esc>' : pressedKey;
      if (onKeyPress && displayKey) {
        onKeyPress(displayKey);
      }

      if (match) {
        e.preventDefault();
        e.stopPropagation();
        shortcutManager.trigger(match.command);
      }
    };

    window.addEventListener('keydown', handleEditorCaptureKeyDown, true);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleEditorCaptureKeyDown, true);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [keybindings, leaderKey, vimMode, onExitInsertMode, onKeyPress]);
}
