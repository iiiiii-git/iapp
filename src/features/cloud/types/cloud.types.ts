export interface CloudSettings {
  apiUrl: string;
  token: string;
  autoSyncOnOpen: boolean;
}

export interface CloudNoteMetadata {
  path: string;
  size: number;
  version: string;
  updated_at: string;
}

export interface NoteData {
  path: string;
  content: string;
  version: string;
  updated_at: string;
  from_cache: boolean;
}

export interface CloudAssetMetadata {
  path: string;
  size: number;
  content_type: string;
  version: string;
  updated_at: string;
}

export interface CloudSearchHit {
  path: string;
  version: string;
  updated_at: string;
  snippet: string;
}

export interface CloudListNotesResponse {
  notes: CloudNoteMetadata[];
  offline: boolean;
}

export interface CloudListAssetsResponse {
  assets: CloudAssetMetadata[];
  offline: boolean;
}

export interface CloudUploadAssetResult {
  path: string;
  size: number;
  content_type: string;
  version: string;
  updated_at: string;
  url: string;
  markdown: string;
}

export interface CloudHealthStatus {
  status: string;
  service: string;
  storage_backend: string;
  auth_configured: boolean;
  token_valid: boolean;
  online: boolean;
  cache_dir: string;
}

export interface CloudSyncResult {
  synced_notes: number;
  synced_assets: number;
  total_notes: number;
  total_assets: number;
  errors: string[];
}

export interface CloudCacheInfo {
  cache_dir: string;
  cached_notes_count: number;
  cached_assets_count: number;
}
