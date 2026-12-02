mod cloud_storage;

use base64::prelude::*;
use std::fs;

#[derive(serde::Serialize, serde::Deserialize, Clone, Debug)]
pub struct FileItem {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub size: u64,
    pub extension: Option<String>,
}

#[derive(serde::Serialize, serde::Deserialize, Clone, Debug)]
pub struct QuickLocation {
    pub name: String,
    pub path: String,
    pub icon: String,
}

#[derive(serde::Serialize, serde::Deserialize, Clone, Debug)]
pub struct HexLine {
    pub offset: String,
    pub hex: String,
    pub ascii: String,
}

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust Tauri!", name)
}

#[tauri::command]
fn read_file_content(path: String) -> Result<String, String> {
    fs::read_to_string(&path)
        .map_err(|e| format!("Impossible de lire le fichier '{}': {}", path, e))
}

#[tauri::command]
fn write_file_content(path: String, content: String) -> Result<(), String> {
    fs::write(&path, &content)
        .map_err(|e| format!("Impossible d'ecrire le fichier '{}': {}", path, e))
}

#[tauri::command]
fn get_system_drives() -> Vec<String> {
    #[cfg(target_os = "windows")]
    {
        let mut drives = Vec::new();
        for letter in b'A'..=b'Z' {
            let drive = format!("{}:\\", letter as char);
            if std::path::Path::new(&drive).exists() {
                drives.push(drive);
            }
        }
        drives
    }

    #[cfg(not(target_os = "windows"))]
    {
        let mut roots = vec!["/".to_string()];
        #[cfg(target_os = "macos")]
        {
            if std::path::Path::new("/Volumes").exists() {
                if let Ok(entries) = std::fs::read_dir("/Volumes") {
                    for entry in entries.flatten() {
                        roots.push(entry.path().to_string_lossy().to_string());
                    }
                }
            }
        }
        #[cfg(target_os = "linux")]
        {
            for mnt in &["/media", "/mnt"] {
                if std::path::Path::new(mnt).exists() {
                    if let Ok(entries) = std::fs::read_dir(mnt) {
                        for entry in entries.flatten() {
                            roots.push(entry.path().to_string_lossy().to_string());
                        }
                    }
                }
            }
        }
        roots
    }
}

#[tauri::command]
fn get_quick_locations() -> Vec<QuickLocation> {
    let mut list = Vec::new();

    #[cfg(target_os = "windows")]
    {
        for letter in b'A'..=b'Z' {
            let drive = format!("{}:\\", letter as char);
            if std::path::Path::new(&drive).exists() {
                list.push(QuickLocation {
                    name: format!("Disque ({}:)", letter as char),
                    path: drive,
                    icon: "drive".to_string(),
                });
            }
        }
    }

    #[cfg(not(target_os = "windows"))]
    {
        list.push(QuickLocation {
            name: "Racine (/)".to_string(),
            path: "/".to_string(),
            icon: "drive".to_string(),
        });
    }

    if let Some(home) = dirs::home_dir() {
        list.push(QuickLocation {
            name: "Dossier Personnel (~)".to_string(),
            path: home.to_string_lossy().to_string(),
            icon: "home".to_string(),
        });
    }

    if let Some(desktop) = dirs::desktop_dir() {
        list.push(QuickLocation {
            name: "Bureau".to_string(),
            path: desktop.to_string_lossy().to_string(),
            icon: "desktop".to_string(),
        });
    }

    if let Some(documents) = dirs::document_dir() {
        list.push(QuickLocation {
            name: "Documents".to_string(),
            path: documents.to_string_lossy().to_string(),
            icon: "documents".to_string(),
        });
    }

    if let Some(downloads) = dirs::download_dir() {
        list.push(QuickLocation {
            name: "Téléchargements".to_string(),
            path: downloads.to_string_lossy().to_string(),
            icon: "downloads".to_string(),
        });
    }

    if let Ok(current_dir) = std::env::current_dir() {
        list.push(QuickLocation {
            name: "Projet Actuel".to_string(),
            path: current_dir.to_string_lossy().to_string(),
            icon: "folder".to_string(),
        });
    }

    list
}

#[tauri::command]
fn read_binary_preview(path: String, max_bytes: usize) -> Result<Vec<HexLine>, String> {
    use std::io::Read;
    let file = fs::File::open(&path)
        .map_err(|e| format!("Impossible d'ouvrir le fichier '{}': {}", path, e))?;

    let limit = if max_bytes == 0 || max_bytes > 4096 {
        512
    } else {
        max_bytes
    };
    let mut buffer = Vec::new();
    file.take(limit as u64)
        .read_to_end(&mut buffer)
        .map_err(|e| format!("Erreur de lecture: {}", e))?;

    let mut lines = Vec::new();
    for (chunk_idx, chunk) in buffer.chunks(16).enumerate() {
        let offset = format!("{:08x}", chunk_idx * 16);
        let mut hex_parts = Vec::new();
        let mut ascii_parts = String::new();

        for b in chunk {
            hex_parts.push(format!("{:02x}", b));
            if b.is_ascii_graphic() || *b == b' ' {
                ascii_parts.push(*b as char);
            } else {
                ascii_parts.push('.');
            }
        }

        while hex_parts.len() < 16 {
            hex_parts.push("  ".to_string());
        }

        let hex = format!("{}  {}", hex_parts[..8].join(" "), hex_parts[8..].join(" "));

        lines.push(HexLine {
            offset,
            hex,
            ascii: ascii_parts,
        });
    }

    Ok(lines)
}

#[tauri::command]
fn read_directory(path: String) -> Result<Vec<FileItem>, String> {
    let entries = fs::read_dir(&path)
        .map_err(|e| format!("Impossible de lire le dossier '{}': {}", path, e))?;

    let mut items = Vec::new();
    for entry in entries {
        if let Ok(entry) = entry {
            let metadata = entry.metadata().ok();
            let is_dir = metadata.as_ref().map(|m| m.is_dir()).unwrap_or(false);
            let size = metadata.as_ref().map(|m| m.len()).unwrap_or(0);
            let name = entry.file_name().to_string_lossy().to_string();
            let path_buf = entry.path();
            let file_path = path_buf.to_string_lossy().to_string();
            let extension = path_buf
                .extension()
                .map(|ext| ext.to_string_lossy().to_string());

            items.push(FileItem {
                name,
                path: file_path,
                is_dir,
                size,
                extension,
            });
        }
    }

    items.sort_by(|a, b| match (a.is_dir, b.is_dir) {
        (true, false) => std::cmp::Ordering::Less,
        (false, true) => std::cmp::Ordering::Greater,
        _ => a.name.to_lowercase().cmp(&b.name.to_lowercase()),
    });

    Ok(items)
}

#[tauri::command]
fn read_image_data(path: String) -> Result<String, String> {
    let bytes =
        fs::read(&path).map_err(|e| format!("Impossible de lire l'image '{}': {}", path, e))?;

    let ext = std::path::Path::new(&path)
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_lowercase();

    let mime = match ext.as_str() {
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "svg" => "image/svg+xml",
        "ico" => "image/x-icon",
        "bmp" => "image/bmp",
        _ => "image/png",
    };

    let b64 = BASE64_STANDARD.encode(&bytes);
    Ok(format!("data:{};base64,{}", mime, b64))
}

pub fn run() {
    tauri::Builder::default()
        .manage(cloud_storage::CloudHttpState::new())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_sql::Builder::default().build())
        .invoke_handler(tauri::generate_handler![
            greet,
            read_file_content,
            write_file_content,
            read_directory,
            get_system_drives,
            get_quick_locations,
            read_binary_preview,
            read_image_data,
            cloud_storage::cloud_health_check,
            cloud_storage::cloud_list_notes,
            cloud_storage::fetch_note,
            cloud_storage::cloud_save_note,
            cloud_storage::cloud_delete_note,
            cloud_storage::cloud_search_notes,
            cloud_storage::cloud_list_assets,
            cloud_storage::cloud_fetch_asset,
            cloud_storage::cloud_upload_asset_bytes,
            cloud_storage::cloud_delete_asset,
            cloud_storage::cloud_sync_vault,
            cloud_storage::cloud_get_cache_info
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
