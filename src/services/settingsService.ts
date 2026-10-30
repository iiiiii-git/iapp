import { AppSettings, ThemeId } from '../types';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'tokyo-night',
  isTransparent: true,
  opacity: 0.88,
};

const SETTINGS_STORAGE_KEY = 'vim_template_app_settings';

export function loadAppSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveAppSettings(patch: Partial<AppSettings>): void {
  try {
    const current = loadAppSettings();
    const updated = { ...current, ...patch };
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    console.log("LOG_SETTINGS_STORAGE_ERROR");
  }
}
