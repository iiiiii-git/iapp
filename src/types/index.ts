export type VimMode = 'NORMAL' | 'INSERT' | 'VISUAL' | 'COMMAND' | 'HINT';

export type ThemeId = string;

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  bg: string;
  bgDark: string;
  bgHighlight: string;
  border: string;
  fg: string;
  accent: string;
}

export interface TabItem {
  id: string;
  title: string;
  url: string;
  icon?: string;
  closable?: boolean;
  filePath?: string;
  isDirty?: boolean;
}

export interface EditorCursorPosition {
  line: number;
  col: number;
}

export interface PickerItem {
  id: string;
  title: string;
  subtitle?: string;
  category?: 'buffer' | 'command' | 'file' | 'setting' | 'action';
  icon?: string;
  actionCommand?: string;
  preview?: {
    type: 'text' | 'code' | 'url';
    content: string;
    metadata?: Record<string, string>;
  };
}

export interface WorkspaceInfo {
  path: string;
  name: string;
  gitBranch: string;
}

export interface Keybind {
  key: string | string[];
  command: string;
  name?: string;
  when?: string;
}

export interface WhichKeyItem {
  key: string;
  label: string;
  command?: string;
  children?: Record<string, WhichKeyItem>;
}

export interface AppSettings {
  theme: ThemeId;
  isTransparent: boolean;
  opacity: number;
}
