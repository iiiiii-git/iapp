import { invoke } from '@tauri-apps/api/core';
import cloudConfig from '../config/cloudConfig.json';
import {
  CloudCacheInfo,
  CloudHealthStatus,
  CloudListAssetsResponse,
  CloudListNotesResponse,
  CloudNoteMetadata,
  CloudSearchHit,
  CloudSettings,
  CloudSyncResult,
  CloudUploadAssetResult,
  NoteData,
} from '../types/cloud.types';

type CloudSettingsListener = () => void;
const settingsListeners = new Set<CloudSettingsListener>();

export function getDefaultCloudSettings(): CloudSettings {
  return {
    apiUrl: cloudConfig.defaultApiUrl,
    token: '',
    autoSyncOnOpen: true,
  };
}

export function loadCloudSettings(): CloudSettings {
  try {
    const raw = localStorage.getItem(cloudConfig.settingsStorageKey);
    if (!raw) return getDefaultCloudSettings();
    const parsed = JSON.parse(raw);
    return {
      ...getDefaultCloudSettings(),
      ...parsed,
    };
  } catch {
    return getDefaultCloudSettings();
  }
}

export function saveCloudSettings(patch: Partial<CloudSettings>): CloudSettings {
  const updated: CloudSettings = {
    ...loadCloudSettings(),
    ...patch,
  };
  try {
    localStorage.setItem(cloudConfig.settingsStorageKey, JSON.stringify(updated));
  } catch {
    console.log('LOG_CLOUD_SETTINGS_SAVE_ERROR');
  }
  settingsListeners.forEach((listener) => listener());
  return updated;
}

export function subscribeCloudSettings(listener: CloudSettingsListener): () => void {
  settingsListeners.add(listener);
  return () => {
    settingsListeners.delete(listener);
  };
}

export async function checkCloudHealth(
  apiUrl: string,
  token: string
): Promise<CloudHealthStatus> {
  return invoke<CloudHealthStatus>('cloud_health_check', { apiUrl, token });
}

export async function listCloudNotes(
  apiUrl: string,
  token: string,
  prefix?: string
): Promise<CloudListNotesResponse> {
  return invoke<CloudListNotesResponse>('cloud_list_notes', { apiUrl, token, prefix });
}

export async function fetchCloudNote(
  apiUrl: string,
  token: string,
  path: string
): Promise<NoteData> {
  return invoke<NoteData>('fetch_note', { apiUrl, token, path });
}

export async function saveCloudNote(
  apiUrl: string,
  token: string,
  path: string,
  content: string,
  expectedVersion?: string
): Promise<NoteData> {
  return invoke<NoteData>('cloud_save_note', {
    apiUrl,
    token,
    path,
    content,
    expectedVersion: expectedVersion ?? null,
  });
}

export async function deleteCloudNote(
  apiUrl: string,
  token: string,
  path: string,
  expectedVersion?: string
): Promise<void> {
  return invoke<void>('cloud_delete_note', {
    apiUrl,
    token,
    path,
    expectedVersion: expectedVersion ?? null,
  });
}

export async function searchCloudNotes(
  apiUrl: string,
  token: string,
  query: string
): Promise<CloudSearchHit[]> {
  return invoke<CloudSearchHit[]>('cloud_search_notes', { apiUrl, token, query });
}

export async function listCloudAssets(
  apiUrl: string,
  token: string,
  prefix?: string
): Promise<CloudListAssetsResponse> {
  return invoke<CloudListAssetsResponse>('cloud_list_assets', { apiUrl, token, prefix });
}

export async function fetchCloudAssetDataUrl(
  apiUrl: string,
  token: string,
  assetPath: string
): Promise<string> {
  return invoke<string>('cloud_fetch_asset', { apiUrl, token, assetPath });
}

export async function uploadCloudAssetFile(
  apiUrl: string,
  token: string,
  file: File,
  folder?: string
): Promise<CloudUploadAssetResult> {
  const arrayBuf = await file.arrayBuffer();
  const bytes = Array.from(new Uint8Array(arrayBuf));
  return invoke<CloudUploadAssetResult>('cloud_upload_asset_bytes', {
    apiUrl,
    token,
    filename: file.name,
    bytes,
    folder: folder ?? cloudConfig.defaultAssetsFolder,
  });
}

export async function deleteCloudAsset(
  apiUrl: string,
  token: string,
  assetPath: string
): Promise<void> {
  return invoke<void>('cloud_delete_asset', { apiUrl, token, assetPath });
}

export async function syncCloudVault(
  apiUrl: string,
  token: string
): Promise<CloudSyncResult> {
  return invoke<CloudSyncResult>('cloud_sync_vault', { apiUrl, token });
}

export async function getCloudCacheInfo(): Promise<CloudCacheInfo> {
  return invoke<CloudCacheInfo>('cloud_get_cache_info');
}

export async function moveCloudNote(
  apiUrl: string,
  token: string,
  fromPath: string,
  toPath: string
): Promise<NoteData> {
  const existing = await fetchCloudNote(apiUrl, token, fromPath);
  const created = await saveCloudNote(apiUrl, token, toPath, existing.content, '0');
  await deleteCloudNote(apiUrl, token, fromPath, existing.version);
  return created;
}

export async function copyCloudNote(
  apiUrl: string,
  token: string,
  fromPath: string,
  toPath: string
): Promise<NoteData> {
  const existing = await fetchCloudNote(apiUrl, token, fromPath);
  return saveCloudNote(apiUrl, token, toPath, existing.content, '0');
}

export async function moveCloudFolder(
  apiUrl: string,
  token: string,
  fromPrefix: string,
  toPrefix: string,
  notePaths: string[]
): Promise<void> {
  const cleanFrom = fromPrefix.replace(/^\/+|\/+$/g, '');
  const cleanTo = toPrefix.replace(/^\/+|\/+$/g, '');
  const matching = notePaths.filter(
    (p) => p === cleanFrom || p.startsWith(`${cleanFrom}/`)
  );
  for (const path of matching) {
    const suffix = path.slice(cleanFrom.length).replace(/^\/+/, '');
    const targetPath = cleanTo ? `${cleanTo}/${suffix}` : suffix;
    await moveCloudNote(apiUrl, token, path, targetPath);
  }
}

export async function deleteCloudFolder(
  apiUrl: string,
  token: string,
  folderPrefix: string,
  notes: CloudNoteMetadata[]
): Promise<void> {
  const cleanPrefix = folderPrefix.replace(/^\/+|\/+$/g, '');
  const matching = notes.filter((n) => n.path.startsWith(`${cleanPrefix}/`));
  for (const note of matching) {
    await deleteCloudNote(apiUrl, token, note.path, note.version);
  }
}
