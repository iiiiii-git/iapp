import { useState, useEffect, useCallback, useMemo } from 'react';
import { buildWhichKeyTree } from '../services/whichKeyBuilder';
import { shortcutManager } from '../services/shortcuts';
import { WhichKeyItem } from '../types';
import defaultKeybindings from '../config/keybindings.json';

const AZERTY_FALLBACK_MAP: Record<string, string> = {
  '&': '1',
  '1': '&',
  'é': '2',
  '2': 'é',
  '"': '3',
  '3': '"',
  "'": '4',
  '4': "'",
  '(': '5',
  '5': '(',
  '-': '6',
  '6': '-',
  'è': '7',
  '7': 'è',
  '_': '8',
  '8': '_',
  'ç': '9',
  '9': 'ç',
  'à': '0',
  '0': 'à',
};

export function useWhichKey(
  vimMode: 'NORMAL' | 'INSERT' | 'VISUAL' = 'NORMAL'
) {
  const rootWhichKeyMap = useMemo(() => buildWhichKeyTree(defaultKeybindings as any), []);

  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [currentPath, setCurrentPath] = useState<string[]>(['<leader>']);
  const [currentMap, setCurrentMap] = useState<Record<string, WhichKeyItem>>(rootWhichKeyMap);

  const closeWhichKey = useCallback(() => {
    console.log("LOG_WHICH_KEY_CLOSED");
    setIsOpen(false);
    setCurrentPath(['<leader>']);
    setCurrentMap(rootWhichKeyMap);
  }, [rootWhichKeyMap]);

  const handleSelectKey = useCallback((pressedChar: string) => {
    console.log("LOG_WHICH_KEY_KEY_SELECTED");
    const lower = pressedChar.toLowerCase();
    const azertyAlt = AZERTY_FALLBACK_MAP[pressedChar] || AZERTY_FALLBACK_MAP[lower];

    const item =
      currentMap[pressedChar] ||
      currentMap[lower] ||
      (azertyAlt ? (currentMap[azertyAlt] || currentMap[azertyAlt.toLowerCase()]) : undefined);

    if (!item) {
      closeWhichKey();
      return;
    }

    if (item.children && Object.keys(item.children).length > 0) {
      setCurrentPath((prev) => [...prev, item.key]);
      setCurrentMap(item.children);
    } else if (item.command) {
      shortcutManager.trigger(item.command);
      closeWhichKey();
    }
  }, [currentMap, closeWhichKey]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInsideNvimEditor = Boolean(target?.closest('[data-nvim-editor="true"]'));
      const isEditorPanelInput =
        isInsideNvimEditor &&
        Boolean(target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

      const isPlainInput =
        isEditorPanelInput ||
        (!isInsideNvimEditor &&
          Boolean(
            target &&
              (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
                target.isContentEditable)
          ));

      const inInsertMode = isPlainInput || vimMode !== 'NORMAL';

      if (e.key === 'Escape') {
        if (isOpen) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          closeWhichKey();
          return;
        }
      }

      if (inInsertMode) {
        if (isOpen) closeWhichKey();
        return;
      }

      if (!isOpen) {
        if (e.key === ' ' || e.code === 'Space') {
          if (!e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            console.log("LOG_WHICH_KEY_LEADER_ACTIVATED");
            setIsOpen(true);
            setCurrentPath(['<leader>']);
            setCurrentMap(rootWhichKeyMap);
          }
        }
        return;
      }

      if (isOpen) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();

        if (e.key === ' ' || e.code === 'Space') {
          closeWhichKey();
          return;
        }

        // Ignorer les touches modificatrices pour ne pas fermer WhichKey lors d'un Shift
        if (['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) {
          return;
        }

        if (e.key.length === 1) {
          handleSelectKey(e.key);
        } else {
          closeWhichKey();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, vimMode, currentMap, rootWhichKeyMap, handleSelectKey, closeWhichKey]);

  // Dedupliquer les items ayant la meme commande pour un affichage net
  const currentItems = useMemo(() => {
    const seenCommands = new Set<string>();
    const items: WhichKeyItem[] = [];
    for (const item of Object.values(currentMap)) {
      if (item.command) {
        if (seenCommands.has(item.command)) continue;
        seenCommands.add(item.command);
      }
      items.push(item);
    }
    return items;
  }, [currentMap]);

  return {
    isOpen,
    currentPath,
    currentItems,
    handleSelectKey,
    closeWhichKey,
  };
}
