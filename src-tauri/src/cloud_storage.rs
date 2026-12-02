use base64::prelude::*;
use reqwest::multipart::{Form, Part};
use reqwest::{Client, StatusCode};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager, State};

pub struct CloudHttpState {
    pub client: Client,
}

impl CloudHttpState {
    pub fn new() -> Self {
        let client = Client::builder()
            .timeout(std::time::Duration::from_secs(20))
            .build()
            .unwrap_or_else(|_| Client::new());
        Self { client }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct CloudNoteMetadata {
    pub path: String,
    pub size: u64,
    pub version: String,
    pub updated_at: String,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct NoteData {
    pub path: String,
    pub content: String,
    pub version: String,
    pub updated_at: String,
    #[serde(default)]
    pub from_cache: bool,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct CloudAssetMetadata {
    pub path: String,
    pub size: u64,
    pub content_type: String,
    pub version: String,
    pub updated_at: String,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct CloudSearchHit {
    pub path: String,
    pub version: String,
    pub updated_at: String,
    pub snippet: String,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct CloudListNotesResponse {
    pub notes: Vec<CloudNoteMetadata>,
    pub offline: bool,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct CloudListAssetsResponse {
    pub assets: Vec<CloudAssetMetadata>,
    pub offline: bool,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct CloudUploadAssetResult {
    pub path: String,
    pub size: u64,
    pub content_type: String,
    pub version: String,
    pub updated_at: String,
    pub url: String,
    pub markdown: String,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct CloudHealthStatus {
    pub status: String,
    pub service: String,
    pub storage_backend: String,
    pub auth_configured: bool,
    pub token_valid: bool,
    pub online: bool,
    pub cache_dir: String,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct CloudSyncResult {
    pub synced_notes: usize,
    pub synced_assets: usize,
    pub total_notes: usize,
    pub total_assets: usize,
    pub errors: Vec<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct CloudCacheInfo {
    pub cache_dir: String,
    pub cached_notes_count: usize,
    pub cached_assets_count: usize,
}

#[derive(Serialize, Deserialize, Default)]
struct ApiListNotesPayload {
    count: usize,
    notes: Vec<CloudNoteMetadata>,
}

#[derive(Serialize, Deserialize, Default)]
struct ApiListAssetsPayload {
    count: usize,
    assets: Vec<CloudAssetMetadata>,
}

#[derive(Serialize, Deserialize, Default)]
struct ApiSearchPayload {
    query: String,
    count: usize,
    results: Vec<CloudSearchHit>,
}

#[derive(Serialize)]
struct NoteWriteBody {
    content: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    expected_version: Option<String>,
}

#[derive(Serialize, Deserialize, Default)]
struct LocalVaultIndex {
    notes: HashMap<String, CloudNoteMetadata>,
    assets: HashMap<String, CloudAssetMetadata>,
    #[serde(default)]
    synced_note_versions: HashMap<String, String>,
    #[serde(default)]
    synced_asset_versions: HashMap<String, String>,
}

fn sanitize_rel_path(raw: &str, require_md: bool) -> Result<String, String> {
    let cleaned = raw
        .replace('\\', "/")
        .trim()
        .trim_start_matches('/')
        .to_string();
    if cleaned.is_empty() || cleaned.contains('\0') {
        return Err("Chemin de fichier vide ou invalide.".to_string());
    }

    let mut parts: Vec<&str> = Vec::new();
    for seg in cleaned.split('/') {
        if seg.is_empty() {
            continue;
        }
        if seg == "." || seg == ".." {
            return Err(format!("Chemin non autorise : {}", raw));
        }
        parts.push(seg);
    }

    if parts.is_empty() {
        return Err("Chemin de fichier vide.".to_string());
    }

    let mut normalized = parts.join("/");
    if require_md && !normalized.to_lowercase().ends_with(".md") {
        normalized.push_str(".md");
    }
    Ok(normalized)
}

fn encode_url_path(rel: &str) -> String {
    rel.split('/')
        .map(|seg| {
            seg.replace('%', "%25")
                .replace(' ', "%20")
                .replace('#', "%23")
                .replace('?', "%3F")
        })
        .collect::<Vec<_>>()
        .join("/")
}

fn get_vault_dirs(app: &AppHandle) -> Result<(PathBuf, PathBuf, PathBuf, PathBuf), String> {
    let base = app
        .path()
        .app_local_data_dir()
        .or_else(|_| {
            dirs::data_local_dir()
                .map(|d| d.join("VimTemplate"))
                .ok_or_else(|| tauri::Error::Io(std::io::Error::new(
                    std::io::ErrorKind::NotFound,
                    "Dossier local introuvable",
                )))
        })
        .map_err(|e| format!("Impossible de resoudre le dossier de cache: {}", e))?;

    let vault_root = base.join("cloud_vault");
    let notes_dir = vault_root.join("notes");
    let assets_dir = vault_root.join("assets");
    let index_path = vault_root.join("index.json");

    fs::create_dir_all(&notes_dir)
        .map_err(|e| format!("Erreur creation cache notes: {}", e))?;
    fs::create_dir_all(&assets_dir)
        .map_err(|e| format!("Erreur creation cache assets: {}", e))?;

    Ok((vault_root, notes_dir, assets_dir, index_path))
}

fn resolve_cache_file(base_dir: &Path, rel_path: &str) -> Result<PathBuf, String> {
    let mut target = base_dir.to_path_buf();
    for seg in rel_path.split('/') {
        target.push(seg);
    }
    Ok(target)
}

fn load_local_index(index_path: &Path) -> LocalVaultIndex {
    if let Ok(raw) = fs::read_to_string(index_path) {
        if let Ok(parsed) = serde_json::from_str::<LocalVaultIndex>(&raw) {
            return parsed;
        }
    }
    LocalVaultIndex::default()
}

fn save_local_index(index_path: &Path, index: &LocalVaultIndex) {
    if let Ok(serialized) = serde_json::to_string_pretty(index) {
        let _ = fs::write(index_path, serialized);
    }
}

fn write_cached_note(
    notes_dir: &Path,
    index_path: &Path,
    note: &NoteData,
) -> Result<(), String> {
    let file_path = resolve_cache_file(notes_dir, &note.path)?;
    if let Some(parent) = file_path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Erreur creation dossier cache: {}", e))?;
    }
    fs::write(&file_path, note.content.as_bytes())
        .map_err(|e| format!("Erreur ecriture cache note: {}", e))?;

    let mut index = load_local_index(index_path);
    index.notes.insert(
        note.path.clone(),
        CloudNoteMetadata {
            path: note.path.clone(),
            size: note.content.len() as u64,
            version: note.version.clone(),
            updated_at: note.updated_at.clone(),
        },
    );
    index
        .synced_note_versions
        .insert(note.path.clone(), note.version.clone());
    save_local_index(index_path, &index);
    Ok(())
}

fn read_cached_note(notes_dir: &Path, index_path: &Path, rel_path: &str) -> Option<NoteData> {
    let file_path = resolve_cache_file(notes_dir, rel_path).ok()?;
    let content = fs::read_to_string(&file_path).ok()?;
    let index = load_local_index(index_path);
    let meta = index.notes.get(rel_path);
    Some(NoteData {
        path: rel_path.to_string(),
        content,
        version: meta.map(|m| m.version.clone()).unwrap_or_else(|| "offline".to_string()),
        updated_at: meta.map(|m| m.updated_at.clone()).unwrap_or_default(),
        from_cache: true,
    })
}

fn guess_mime_from_path(rel_path: &str) -> &'static str {
    let ext = Path::new(rel_path)
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_lowercase();
    match ext.as_str() {
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "svg" => "image/svg+xml",
        "ico" => "image/x-icon",
        "bmp" => "image/bmp",
        "pdf" => "application/pdf",
        "mp3" => "audio/mpeg",
        "wav" => "audio/wav",
        _ => "application/octet-stream",
    }
}

fn format_http_error(status: StatusCode, body: String) -> String {
    if status == StatusCode::CONFLICT {
        return format!("CONFLICT: {}", body);
    }
    if status == StatusCode::UNAUTHORIZED {
        return "UNAUTHORIZED: Token Bearer invalide ou manquant.".to_string();
    }
    if status == StatusCode::NOT_FOUND {
        return format!("NOT_FOUND: {}", body);
    }
    format!("Erreur API ({}): {}", status, body)
}

#[tauri::command]
pub async fn cloud_health_check(
    app: AppHandle,
    state: State<'_, CloudHttpState>,
    api_url: String,
    token: String,
) -> Result<CloudHealthStatus, String> {
    let (vault_root, _, _, _) = get_vault_dirs(&app)?;
    let base = api_url.trim().trim_end_matches('/');
    if base.is_empty() {
        return Err("URL de l'API manquante.".to_string());
    }

    let root_res = state.client.get(format!("{}/", base)).send().await;
    let Ok(res) = root_res else {
        return Ok(CloudHealthStatus {
            status: "offline".to_string(),
            service: "notes-cloud".to_string(),
            storage_backend: "local-cache".to_string(),
            auth_configured: false,
            token_valid: false,
            online: false,
            cache_dir: vault_root.to_string_lossy().to_string(),
        });
    };

    if !res.status().is_success() {
        return Ok(CloudHealthStatus {
            status: format!("error-{}", res.status().as_u16()),
            service: "notes-cloud".to_string(),
            storage_backend: "unknown".to_string(),
            auth_configured: false,
            token_valid: false,
            online: false,
            cache_dir: vault_root.to_string_lossy().to_string(),
        });
    }

    let info = res
        .json::<serde_json::Value>()
        .await
        .unwrap_or_else(|_| serde_json::json!({}));

    let mut token_valid = false;
    if !token.trim().is_empty() {
        if let Ok(auth_res) = state
            .client
            .get(format!("{}/notes?prefix=__auth_ping__", base))
            .bearer_auth(token.trim())
            .send()
            .await
        {
            token_valid = auth_res.status().is_success();
        }
    }

    Ok(CloudHealthStatus {
        status: info
            .get("status")
            .and_then(|v| v.as_str())
            .unwrap_or("online")
            .to_string(),
        service: info
            .get("service")
            .and_then(|v| v.as_str())
            .unwrap_or("notes-cloud")
            .to_string(),
        storage_backend: info
            .get("storage_backend")
            .and_then(|v| v.as_str())
            .unwrap_or("unknown")
            .to_string(),
        auth_configured: info
            .get("auth_configured")
            .and_then(|v| v.as_bool())
            .unwrap_or(false),
        token_valid,
        online: true,
        cache_dir: vault_root.to_string_lossy().to_string(),
    })
}

#[tauri::command]
pub async fn cloud_list_notes(
    app: AppHandle,
    state: State<'_, CloudHttpState>,
    api_url: String,
    token: String,
    prefix: Option<String>,
) -> Result<CloudListNotesResponse, String> {
    let (_, _, _, index_path) = get_vault_dirs(&app)?;
    let base = api_url.trim().trim_end_matches('/');
    let prefix_val = prefix.unwrap_or_default();

    let url = if prefix_val.is_empty() {
        format!("{}/notes", base)
    } else {
        format!("{}/notes?prefix={}", base, encode_url_path(&prefix_val))
    };

    if !base.is_empty() && !token.trim().is_empty() {
        if let Ok(res) = state.client.get(&url).bearer_auth(token.trim()).send().await {
            if res.status().is_success() {
                let payload = res
                    .json::<ApiListNotesPayload>()
                    .await
                    .map_err(|e| format!("Erreur decodage liste notes: {}", e))?;

                let mut index = load_local_index(&index_path);
                if prefix_val.is_empty() {
                    index.notes.clear();
                }
                for item in &payload.notes {
                    index.notes.insert(item.path.clone(), item.clone());
                }
                save_local_index(&index_path, &index);

                return Ok(CloudListNotesResponse {
                    notes: payload.notes,
                    offline: false,
                });
            } else {
                let status = res.status();
                let body = res.text().await.unwrap_or_default();
                return Err(format_http_error(status, body));
            }
        }
    }

    let index = load_local_index(&index_path);
    let mut cached: Vec<CloudNoteMetadata> = index
        .notes
        .into_values()
        .filter(|n| prefix_val.is_empty() || n.path.starts_with(&prefix_val))
        .collect();
    cached.sort_by(|a, b| a.path.cmp(&b.path));

    Ok(CloudListNotesResponse {
        notes: cached,
        offline: true,
    })
}

#[tauri::command]
pub async fn fetch_note(
    app: AppHandle,
    state: State<'_, CloudHttpState>,
    api_url: String,
    token: String,
    path: String,
) -> Result<NoteData, String> {
    let (_, notes_dir, _, index_path) = get_vault_dirs(&app)?;
    let rel = sanitize_rel_path(&path, true)?;
    let base = api_url.trim().trim_end_matches('/');

    if !base.is_empty() && !token.trim().is_empty() {
        let url = format!("{}/notes/{}", base, encode_url_path(&rel));
        match state.client.get(&url).bearer_auth(token.trim()).send().await {
            Ok(res) => {
                if res.status().is_success() {
                    let mut note = res
                        .json::<NoteData>()
                        .await
                        .map_err(|e| format!("Erreur decodage note: {}", e))?;
                    note.from_cache = false;
                    let _ = write_cached_note(&notes_dir, &index_path, &note);
                    return Ok(note);
                } else {
                    let status = res.status();
                    let body = res.text().await.unwrap_or_default();
                    return Err(format_http_error(status, body));
                }
            }
            Err(net_err) => {
                if let Some(cached) = read_cached_note(&notes_dir, &index_path, &rel) {
                    return Ok(cached);
                }
                return Err(format!("Reseau indisponible et aucun cache local: {}", net_err));
            }
        }
    }

    read_cached_note(&notes_dir, &index_path, &rel)
        .ok_or_else(|| "API non configuree et note absente du cache local.".to_string())
}

#[tauri::command]
pub async fn cloud_save_note(
    app: AppHandle,
    state: State<'_, CloudHttpState>,
    api_url: String,
    token: String,
    path: String,
    content: String,
    expected_version: Option<String>,
) -> Result<NoteData, String> {
    let (_, notes_dir, _, index_path) = get_vault_dirs(&app)?;
    let rel = sanitize_rel_path(&path, true)?;
    let base = api_url.trim().trim_end_matches('/');
    if base.is_empty() || token.trim().is_empty() {
        return Err("Configurez l'URL et le token de l'API avant d'enregistrer.".to_string());
    }

    let url = format!("{}/notes/{}", base, encode_url_path(&rel));
    let body = NoteWriteBody {
        content,
        expected_version,
    };

    let res = state
        .client
        .put(&url)
        .bearer_auth(token.trim())
        .json(&body)
        .send()
        .await
        .map_err(|e| format!("Echec requete sauvegarde: {}", e))?;

    if !res.status().is_success() {
        let status = res.status();
        let err_body = res.text().await.unwrap_or_default();
        return Err(format_http_error(status, err_body));
    }

    let mut saved = res
        .json::<NoteData>()
        .await
        .map_err(|e| format!("Erreur decodage reponse sauvegarde: {}", e))?;
    saved.from_cache = false;
    let _ = write_cached_note(&notes_dir, &index_path, &saved);
    Ok(saved)
}

#[tauri::command]
pub async fn cloud_delete_note(
    app: AppHandle,
    state: State<'_, CloudHttpState>,
    api_url: String,
    token: String,
    path: String,
    expected_version: Option<String>,
) -> Result<(), String> {
    let (_, notes_dir, _, index_path) = get_vault_dirs(&app)?;
    let rel = sanitize_rel_path(&path, true)?;
    let base = api_url.trim().trim_end_matches('/');
    if base.is_empty() || token.trim().is_empty() {
        return Err("Configurez l'URL et le token de l'API avant de supprimer.".to_string());
    }

    let mut url = format!("{}/notes/{}", base, encode_url_path(&rel));
    if let Some(ver) = expected_version {
        if !ver.is_empty() && ver != "offline" {
            url.push_str(&format!("?expected_version={}", encode_url_path(&ver)));
        }
    }

    let res = state
        .client
        .delete(&url)
        .bearer_auth(token.trim())
        .send()
        .await
        .map_err(|e| format!("Echec suppression note: {}", e))?;

    if !res.status().is_success() {
        let status = res.status();
        let err_body = res.text().await.unwrap_or_default();
        return Err(format_http_error(status, err_body));
    }

    if let Ok(cache_file) = resolve_cache_file(&notes_dir, &rel) {
        let _ = fs::remove_file(cache_file);
    }
    let mut index = load_local_index(&index_path);
    index.notes.remove(&rel);
    index.synced_note_versions.remove(&rel);
    save_local_index(&index_path, &index);
    Ok(())
}

#[tauri::command]
pub async fn cloud_search_notes(
    app: AppHandle,
    state: State<'_, CloudHttpState>,
    api_url: String,
    token: String,
    query: String,
) -> Result<Vec<CloudSearchHit>, String> {
    let q = query.trim();
    if q.is_empty() {
        return Ok(Vec::new());
    }

    let (_, notes_dir, _, index_path) = get_vault_dirs(&app)?;
    let base = api_url.trim().trim_end_matches('/');

    if !base.is_empty() && !token.trim().is_empty() {
        let url = format!("{}/search?q={}", base, encode_url_path(q));
        if let Ok(res) = state.client.get(&url).bearer_auth(token.trim()).send().await {
            if res.status().is_success() {
                let payload = res
                    .json::<ApiSearchPayload>()
                    .await
                    .map_err(|e| format!("Erreur decodage recherche: {}", e))?;
                return Ok(payload.results);
            }
        }
    }

    /* Recherche locale hors-ligne dans le cache */
    let index = load_local_index(&index_path);
    let q_lower = q.to_lowercase();
    let mut hits = Vec::new();
    for (rel, meta) in &index.notes {
        if let Some(note) = read_cached_note(&notes_dir, &index_path, rel) {
            if rel.to_lowercase().contains(&q_lower)
                || note.content.to_lowercase().contains(&q_lower)
            {
                let snippet = note
                    .content
                    .lines()
                    .find(|l| l.to_lowercase().contains(&q_lower))
                    .unwrap_or_else(|| note.content.lines().next().unwrap_or(""))
                    .chars()
                    .take(140)
                    .collect();
                hits.push(CloudSearchHit {
                    path: rel.clone(),
                    version: meta.version.clone(),
                    updated_at: meta.updated_at.clone(),
                    snippet,
                });
            }
        }
    }
    Ok(hits)
}

#[tauri::command]
pub async fn cloud_list_assets(
    app: AppHandle,
    state: State<'_, CloudHttpState>,
    api_url: String,
    token: String,
    prefix: Option<String>,
) -> Result<CloudListAssetsResponse, String> {
    let (_, _, _, index_path) = get_vault_dirs(&app)?;
    let base = api_url.trim().trim_end_matches('/');
    let prefix_val = prefix.unwrap_or_default();

    let url = if prefix_val.is_empty() {
        format!("{}/assets", base)
    } else {
        format!("{}/assets?prefix={}", base, encode_url_path(&prefix_val))
    };

    if !base.is_empty() && !token.trim().is_empty() {
        if let Ok(res) = state.client.get(&url).bearer_auth(token.trim()).send().await {
            if res.status().is_success() {
                let payload = res
                    .json::<ApiListAssetsPayload>()
                    .await
                    .map_err(|e| format!("Erreur decodage liste assets: {}", e))?;

                let mut index = load_local_index(&index_path);
                if prefix_val.is_empty() {
                    index.assets.clear();
                }
                for item in &payload.assets {
                    index.assets.insert(item.path.clone(), item.clone());
                }
                save_local_index(&index_path, &index);

                return Ok(CloudListAssetsResponse {
                    assets: payload.assets,
                    offline: false,
                });
            } else {
                let status = res.status();
                let body = res.text().await.unwrap_or_default();
                return Err(format_http_error(status, body));
            }
        }
    }

    let index = load_local_index(&index_path);
    let mut cached: Vec<CloudAssetMetadata> = index
        .assets
        .into_values()
        .filter(|a| prefix_val.is_empty() || a.path.starts_with(&prefix_val))
        .collect();
    cached.sort_by(|a, b| a.path.cmp(&b.path));

    Ok(CloudListAssetsResponse {
        assets: cached,
        offline: true,
    })
}

#[tauri::command]
pub async fn cloud_fetch_asset(
    app: AppHandle,
    state: State<'_, CloudHttpState>,
    api_url: String,
    token: String,
    asset_path: String,
) -> Result<String, String> {
    let (_, _, assets_dir, index_path) = get_vault_dirs(&app)?;
    let cleaned = asset_path
        .trim()
        .trim_start_matches("/assets/")
        .trim_start_matches("assets/");
    let rel = sanitize_rel_path(cleaned, false)?;
    let cache_file = resolve_cache_file(&assets_dir, &rel)?;

    if cache_file.is_file() {
        if let Ok(bytes) = fs::read(&cache_file) {
            let mime = guess_mime_from_path(&rel);
            let b64 = BASE64_STANDARD.encode(&bytes);
            return Ok(format!("data:{};base64,{}", mime, b64));
        }
    }

    let base = api_url.trim().trim_end_matches('/');
    if base.is_empty() || token.trim().is_empty() {
        return Err("Asset absent du cache et API non configuree.".to_string());
    }

    let url = format!("{}/assets/{}", base, encode_url_path(&rel));
    let res = state
        .client
        .get(&url)
        .bearer_auth(token.trim())
        .send()
        .await
        .map_err(|e| format!("Echec telechargement asset: {}", e))?;

    if !res.status().is_success() {
        let status = res.status();
        let body = res.text().await.unwrap_or_default();
        return Err(format_http_error(status, body));
    }

    let content_type = res
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or_else(|| guess_mime_from_path(&rel))
        .to_string();

    let version = res
        .headers()
        .get(reqwest::header::ETAG)
        .and_then(|v| v.to_str().ok())
        .map(|s| s.trim_matches('"').to_string())
        .unwrap_or_default();

    let bytes = res
        .bytes()
        .await
        .map_err(|e| format!("Erreur lecture octets asset: {}", e))?;

    if let Some(parent) = cache_file.parent() {
        let _ = fs::create_dir_all(parent);
    }
    let _ = fs::write(&cache_file, &bytes);

    let mut index = load_local_index(&index_path);
    index.assets.insert(
        rel.clone(),
        CloudAssetMetadata {
            path: rel.clone(),
            size: bytes.len() as u64,
            content_type: content_type.clone(),
            version: version.clone(),
            updated_at: String::new(),
        },
    );
    index.synced_asset_versions.insert(rel.clone(), version);
    save_local_index(&index_path, &index);

    let b64 = BASE64_STANDARD.encode(&bytes);
    Ok(format!("data:{};base64,{}", content_type, b64))
}

#[tauri::command]
pub async fn cloud_upload_asset_bytes(
    app: AppHandle,
    state: State<'_, CloudHttpState>,
    api_url: String,
    token: String,
    filename: String,
    bytes: Vec<u8>,
    folder: Option<String>,
) -> Result<CloudUploadAssetResult, String> {
    let (_, _, assets_dir, index_path) = get_vault_dirs(&app)?;
    let base = api_url.trim().trim_end_matches('/');
    if base.is_empty() || token.trim().is_empty() {
        return Err("Configurez l'URL et le token de l'API avant d'uploader.".to_string());
    }

    let clean_name = Path::new(&filename)
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("image.png")
        .to_string();

    let mime = guess_mime_from_path(&clean_name);
    let file_part = Part::bytes(bytes.clone())
        .file_name(clean_name)
        .mime_str(mime)
        .map_err(|e| format!("Erreur preparation multipart: {}", e))?;

    let mut form = Form::new().part("file", file_part);
    if let Some(folder_val) = folder {
        let trimmed = folder_val.trim().trim_matches('/');
        if !trimmed.is_empty() {
            form = form.text("folder", trimmed.to_string());
        }
    }

    let url = format!("{}/assets", base);
    let res = state
        .client
        .post(&url)
        .bearer_auth(token.trim())
        .multipart(form)
        .send()
        .await
        .map_err(|e| format!("Echec upload image: {}", e))?;

    if !res.status().is_success() {
        let status = res.status();
        let body = res.text().await.unwrap_or_default();
        return Err(format_http_error(status, body));
    }

    let uploaded = res
        .json::<CloudUploadAssetResult>()
        .await
        .map_err(|e| format!("Erreur decodage reponse upload: {}", e))?;

    if let Ok(cache_file) = resolve_cache_file(&assets_dir, &uploaded.path) {
        if let Some(parent) = cache_file.parent() {
            let _ = fs::create_dir_all(parent);
        }
        let _ = fs::write(&cache_file, &bytes);
    }

    let mut index = load_local_index(&index_path);
    index.assets.insert(
        uploaded.path.clone(),
        CloudAssetMetadata {
            path: uploaded.path.clone(),
            size: uploaded.size,
            content_type: uploaded.content_type.clone(),
            version: uploaded.version.clone(),
            updated_at: uploaded.updated_at.clone(),
        },
    );
    index
        .synced_asset_versions
        .insert(uploaded.path.clone(), uploaded.version.clone());
    save_local_index(&index_path, &index);

    Ok(uploaded)
}

#[tauri::command]
pub async fn cloud_delete_asset(
    app: AppHandle,
    state: State<'_, CloudHttpState>,
    api_url: String,
    token: String,
    asset_path: String,
) -> Result<(), String> {
    let (_, _, assets_dir, index_path) = get_vault_dirs(&app)?;
    let rel = sanitize_rel_path(&asset_path, false)?;
    let base = api_url.trim().trim_end_matches('/');
    if base.is_empty() || token.trim().is_empty() {
        return Err("Configurez l'URL et le token de l'API avant de supprimer.".to_string());
    }

    let url = format!("{}/assets/{}", base, encode_url_path(&rel));
    let res = state
        .client
        .delete(&url)
        .bearer_auth(token.trim())
        .send()
        .await
        .map_err(|e| format!("Echec suppression asset: {}", e))?;

    if !res.status().is_success() {
        let status = res.status();
        let body = res.text().await.unwrap_or_default();
        return Err(format_http_error(status, body));
    }

    if let Ok(cache_file) = resolve_cache_file(&assets_dir, &rel) {
        let _ = fs::remove_file(cache_file);
    }
    let mut index = load_local_index(&index_path);
    index.assets.remove(&rel);
    index.synced_asset_versions.remove(&rel);
    save_local_index(&index_path, &index);
    Ok(())
}

#[tauri::command]
pub async fn cloud_sync_vault(
    app: AppHandle,
    state: State<'_, CloudHttpState>,
    api_url: String,
    token: String,
) -> Result<CloudSyncResult, String> {
    let (_, notes_dir, assets_dir, index_path) = get_vault_dirs(&app)?;
    let base = api_url.trim().trim_end_matches('/');
    if base.is_empty() || token.trim().is_empty() {
        return Err("Configurez l'URL et le token pour synchroniser.".to_string());
    }

    let mut errors = Vec::new();
    let mut synced_notes = 0;
    let mut synced_assets = 0;

    let remote_notes = cloud_list_notes(
        app.clone(),
        state.clone(),
        api_url.clone(),
        token.clone(),
        None,
    )
    .await?;

    let local_index = load_local_index(&index_path);
    for meta in &remote_notes.notes {
        let cache_file = resolve_cache_file(&notes_dir, &meta.path);
        let already_up_to_date = match (&cache_file, local_index.synced_note_versions.get(&meta.path)) {
            (Ok(p), Some(synced_ver)) => p.is_file() && synced_ver == &meta.version,
            _ => false,
        };

        if already_up_to_date {
            continue;
        }

        let url = format!("{}/notes/{}", base, encode_url_path(&meta.path));
        match state.client.get(&url).bearer_auth(token.trim()).send().await {
            Ok(res) if res.status().is_success() => {
                if let Ok(mut note) = res.json::<NoteData>().await {
                    note.from_cache = false;
                    if write_cached_note(&notes_dir, &index_path, &note).is_ok() {
                        synced_notes += 1;
                    }
                }
            }
            Ok(res) => errors.push(format!("Note {}: HTTP {}", meta.path, res.status())),
            Err(e) => errors.push(format!("Note {}: {}", meta.path, e)),
        }
    }

    let remote_assets = cloud_list_assets(
        app.clone(),
        state.clone(),
        api_url.clone(),
        token.clone(),
        None,
    )
    .await?;

    let mut updated_index = load_local_index(&index_path);
    for meta in &remote_assets.assets {
        let cache_file = resolve_cache_file(&assets_dir, &meta.path);
        let already_up_to_date = match (&cache_file, updated_index.synced_asset_versions.get(&meta.path)) {
            (Ok(p), Some(synced_ver)) => p.is_file() && synced_ver == &meta.version,
            _ => false,
        };

        if already_up_to_date {
            continue;
        }

        let url = format!("{}/assets/{}", base, encode_url_path(&meta.path));
        match state.client.get(&url).bearer_auth(token.trim()).send().await {
            Ok(res) if res.status().is_success() => {
                if let Ok(bytes) = res.bytes().await {
                    if let Ok(target) = &cache_file {
                        if let Some(parent) = target.parent() {
                            let _ = fs::create_dir_all(parent);
                        }
                        if fs::write(target, &bytes).is_ok() {
                            updated_index
                                .synced_asset_versions
                                .insert(meta.path.clone(), meta.version.clone());
                            synced_assets += 1;
                        }
                    }
                }
            }
            Ok(res) => errors.push(format!("Asset {}: HTTP {}", meta.path, res.status())),
            Err(e) => errors.push(format!("Asset {}: {}", meta.path, e)),
        }
    }
    save_local_index(&index_path, &updated_index);

    Ok(CloudSyncResult {
        synced_notes,
        synced_assets,
        total_notes: remote_notes.notes.len(),
        total_assets: remote_assets.assets.len(),
        errors,
    })
}

#[tauri::command]
pub fn cloud_get_cache_info(app: AppHandle) -> Result<CloudCacheInfo, String> {
    let (vault_root, _, _, index_path) = get_vault_dirs(&app)?;
    let index = load_local_index(&index_path);
    Ok(CloudCacheInfo {
        cache_dir: vault_root.to_string_lossy().to_string(),
        cached_notes_count: index.notes.len(),
        cached_assets_count: index.assets.len(),
    })
}
