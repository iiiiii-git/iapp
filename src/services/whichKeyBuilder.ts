import defaultKeybindings from '../config/keybindings.json';
import { Keybind, WhichKeyItem } from '../types';

const DEFAULT_GROUP_LABELS: Record<string, string> = {
  f: '+find / Recherche & Picker',
  t: '+tabs / Gestion des Onglets & Themes',
  w: '+windows / Fenetres & Split',
  b: '+buffers / Buffers',
};

export function buildWhichKeyTree(
  keybindings: Keybind[] = defaultKeybindings as Keybind[]
): Record<string, WhichKeyItem> {
  const rootMap: Record<string, WhichKeyItem> = {};

  for (const entry of keybindings) {
    const keys = Array.isArray(entry.key) ? entry.key : [entry.key];

    for (const keyStr of keys) {
      if (!keyStr.startsWith('<leader>')) continue;

      const sequence = keyStr.replace(/^<leader>/, '').trim();
      if (!sequence) continue;
      if (sequence.toLowerCase().startsWith('shift+')) continue;

      if (sequence.length === 1) {
        rootMap[sequence] = {
          key: sequence,
          label: entry.name || entry.command,
          command: entry.command,
        };
        continue;
      }

      const groupChar = sequence[0];
      const subChar = sequence.slice(1);

      if (!rootMap[groupChar]) {
        rootMap[groupChar] = {
          key: groupChar,
          label: DEFAULT_GROUP_LABELS[groupChar] || `+${groupChar}`,
          children: {},
        };
      }

      if (!rootMap[groupChar].children) {
        rootMap[groupChar].children = {};
      }

      rootMap[groupChar].children![subChar] = {
        key: subChar,
        label: entry.name || entry.command,
        command: entry.command,
      };
    }
  }

  return rootMap;
}
