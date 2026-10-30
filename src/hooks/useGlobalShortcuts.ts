import { useEffect, useState } from 'react';
import { shortcutManager } from '../services/shortcuts';
import { Keybind } from '../types';
import defaultKeybindings from '../config/keybindings.json';

export function useGlobalShortcuts(
  leaderKey: string = 'space',
  vimMode: 'NORMAL' | 'INSERT' = 'NORMAL',
  onExitInsertMode?: () => void,
  onKeyPress?: (keystroke: string) => void
) {
  const [keybindings] = useState<Keybind[]>(defaultKeybindings as Keybind[]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isPlainInput =
        target &&
        (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
          target.isContentEditable);

      const inInsertMode = isPlainInput;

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

      const isModifierShortcut = e.ctrlKey || e.altKey || e.metaKey;

      if (inInsertMode && !isModifierShortcut) {
        return;
      }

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
      if (e.code) {
        pressedKeys.push(e.code.toLowerCase());
        if (e.shiftKey) pressedKeys.push(`shift+${e.code.toLowerCase()}`);
        if (e.altKey) pressedKeys.push(`alt+${e.code.toLowerCase()}`);
        if (e.ctrlKey) pressedKeys.push(`ctrl+${e.code.toLowerCase()}`);
      }

      const match = keybindings.find((b) => {
        const keysToCheck = Array.isArray(b.key) ? b.key : [b.key];

        return keysToCheck.some((k) => {
          let targetKey = k.toLowerCase();
          targetKey = targetKey.replace(/<leader>/g, leaderKey.toLowerCase());
          targetKey = targetKey.replace(/^<c-([^>]+)>$/, 'ctrl+$1');
          const normalizedTarget = targetKey.replace('cmdorctrl', e.metaKey ? 'cmd' : 'ctrl');

          if (k.length === 1 && k >= 'A' && k <= 'Z' && pressedKeys.includes(`shift+${k.toLowerCase()}`)) {
            return true;
          }

          return pressedKeys.includes(normalizedTarget);
        });
      });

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

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [keybindings, leaderKey, vimMode, onExitInsertMode, onKeyPress]);
}
