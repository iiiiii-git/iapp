import { ThemeConfig } from './types';
import defaultThemes from './config/themes.json';

export const THEMES_LIST: ThemeConfig[] = defaultThemes as ThemeConfig[];

export const THEME_PRESETS: Record<string, ThemeConfig> = THEMES_LIST.reduce(
  (acc, theme) => {
    acc[theme.id] = theme;
    return acc;
  },
  {} as Record<string, ThemeConfig>
);

export const DEFAULT_THEME_ID = 'tokyo-night';
