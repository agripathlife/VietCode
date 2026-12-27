use portable_pty::{native_pty_system, Child, CommandBuilder, MasterPty, PtySize};
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::fs;
use std::io::{Read, Write};
use std::path::{Component, Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::UNIX_EPOCH;
use tauri::{AppHandle, Emitter, Manager, RunEvent, State};
use tauri_plugin_dialog::{DialogExt, FilePath};
use uuid::Uuid;

const GIOI_HAN_BYTE_TEP: u64 = 2 * 1024 * 1024; // 2 MB mỗi tệp văn bản
const GIOI_HAN_SO_TEP: usize = 500;

const THU_MUC_BO_QUA: &[&str] = &[
    "node_modules",
    ".git",
    "dist",
    "build",
    ".next",
    "target",
    "__pycache__",
    ".nuxt",
    ".svelte-kit",
    ".turbo",
    ".cache",
    "coverage",
    "__macosx",
];

const DUOI_NHI_PHAN_BO_QUA: &[&str] = &[
    ".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".ico", ".avif", ".tiff", ".psd",
    ".woff", ".woff2", ".ttf", ".otf", ".eot",
    ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx",
    ".mp3", ".wav", ".ogg", ".m4a", ".flac", ".mp4", ".mov", ".avi", ".mkv", ".webm",
    ".zip", ".gz", ".tgz", ".tar", ".7z", ".rar", ".bz2", ".xz",
    ".wasm", ".exe", ".dll", ".so", ".dylib", ".class", ".jar", ".pyc", ".pyo", ".o",
    ".a", ".obj", ".bin", ".db", ".sqlite", ".sqlite3",
];

struct PtySessionHandle {
    master: Box<dyn MasterPty + Send>,
    writer: Box<dyn Write + Send>,
    child: Box<dyn Child + Send + Sync>,
}

struct AppState {
    /// Chỉ cho phép thao tác đọc/ghi trong các thư mục gốc mà người dùng đã chọn qua hộp thoại hệ thống.
    allowed_roots: Mutex<HashSet<PathBuf>>,
    sessions: Arc<Mutex<HashMap<String, PtySessionHandle>>>,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            allowed_roots: Mutex::new(HashSet::new()),
            sessions: Arc::new(Mutex::new(HashMap::new())),
        }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct FsScanEntry {
    relative_path: String,
    content: String,
    lazy: bool,
    size_bytes: u64,
    last_modified: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct FsScanResult {
    root_path: String,
    folder_name: String,
    entries: Vec<FsScanEntry>,
    skipped_dirs: usize,
    skipped_binary: usize,
    skipped_too_large: usize,
    skipped_system: usize,
    truncated: bool,
    warnings: Vec<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct PtyOpenResult {
    session_id: String,
    cwd: String,
    shell: String,
}

#[derive(Clone, Serialize)]
struct PtyOutputPayload {
    session_id: String,
    data: String,
}

#[derive(Clone, Serialize)]
struct PtyExitPayload {
    session_id: String,
    exit_code: Option<u32>,
}

fn lay_ten_thu_muc(path: &Path) -> String {
    path.file_name()
        .map(|n| n.to_string_lossy().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| path.to_string_lossy().to_string())
}

fn nen_bo_qua_thu_muc(name: &str) -> bool {
    let lower = name.trim().to_lowercase();
    lower.is_empty() || THU_MUC_BO_QUA.contains(&lower.as_str())
}

fn lay_duoi_tep(name: &str) -> String {
    match name.rfind('.') {
        Some(idx) => name[idx..].to_lowercase(),
        None => String::new(),
    }
}

fn la_tep_he_thong(name: &str) -> bool {
    let lower = name.trim().to_lowercase();
    lower.is_empty() || lower == ".ds_store" || lower == "thumbs.db" || lower == "desktop.ini"
}

fn la_duoi_nhi_phan(name: &str) -> bool {
    let ext = lay_duoi_tep(name);
    DUOI_NHI_PHAN_BO_QUA.contains(&ext.as_str())
}

fn la_noi_dung_nhi_phan(bytes: &[u8]) -> bool {
    bytes.iter().take(4096).any(|&b| b == 0)
}

/// Xác thực đường dẫn tương đối không chứa '..', đường dẫn tuyệt đối hoặc ký tự null.
fn xac_thuc_duong_dan_con(raw: &str) -> Result<PathBuf, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.contains('\0') {
        return Err("Đường dẫn tệp không hợp lệ.".to_string());
    }
    if trimmed.starts_with('/') || trimmed.starts_with('\\') {
        return Err("Không chấp nhận đường dẫn tuyệt đối làm đường dẫn con.".to_string());
    }
    // Chặn tiền tố ổ đĩa Windows (ví dụ C:\...)
    let bytes = trimmed.as_bytes();
    if bytes.len() >= 2 && bytes[0].is_ascii_alphabetic() && bytes[1] == b':' {
        return Err("Không chấp nhận đường dẫn có ký tự ổ đĩa.".to_string());
    }

    let normalized = trimmed.replace('\\', "/");
    let mut clean = PathBuf::new();
    for comp in Path::new(&normalized).components() {
        match comp {
            Component::Normal(part) => clean.push(part),
            Component::CurDir => {}
            Component::ParentDir | Component::RootDir | Component::Prefix(_) => {
                return Err("Đường dẫn không được vượt ra ngoài thư mục dự án.".to_string());
            }
        }
    }

    if clean.as_os_str().is_empty() {
        return Err("Đường dẫn tệp rỗng.".to_string());
    }
    Ok(clean)
}

/// Kiểm tra thư mục gốc đã được người dùng cấp quyền thông qua hộp thoại hệ thống hay chưa.
fn kiem_tra_root_duoc_phep(state: &AppState, raw_root: &str) -> Result<PathBuf, String> {
    let canon = fs::canonicalize(raw_root)
        .map_err(|_| "Không tìm thấy thư mục dự án trên ổ đĩa.".to_string())?;
    if !canon.is_dir() {
        return Err("Đường dẫn đã chọn không phải là thư mục.".to_string());
    }
    let allowed = state
        .allowed_roots
        .lock()
        .map_err(|_| "Không thể truy cập trạng thái phân quyền thư mục.".to_string())?;
    if !allowed.iter().any(|root| canon.starts_with(root)) {
        return Err(
            "Thư mục này chưa được mở qua hộp thoại chọn thư mục của VNCODE.".to_string(),
        );
    }
    Ok(canon)
}

/// Xác thực đường dẫn tệp hiện có nằm chặt bên trong thư mục gốc đã cho phép.
fn xac_thuc_tep_doc(root_canon: &Path, relative_path: &str) -> Result<PathBuf, String> {
    let rel = xac_thuc_duong_dan_con(relative_path)?;
    let joined = root_canon.join(rel);
    let canon = fs::canonicalize(&joined)
        .map_err(|_| format!("Không tìm thấy tệp \"{relative_path}\" trên ổ đĩa."))?;
    if !canon.starts_with(root_canon) {
        return Err("Tệp nằm ngoài thư mục dự án đã cho phép.".to_string());
    }
    if !canon.is_file() {
        return Err("Đường dẫn đích không phải tệp văn bản hợp lệ.".to_string());
    }
    Ok(canon)
}

/// Kiểm tra và tạo thư mục cha an toàn trước khi ghi tệp mới (chặn symlink thoát khỏi root).
fn chuan_bi_tep_ghi(root_canon: &Path, relative_path: &str) -> Result<PathBuf, String> {
    let rel = xac_thuc_duong_dan_con(relative_path)?;
    let joined = root_canon.join(&rel);
    let parent = joined
        .parent()
        .ok_or_else(|| "Không xác định được thư mục cha của tệp.".to_string())?;

    // Tìm tổ tiên gần nhất đang tồn tại để kiểm tra symlink trước khi create_dir_all
    let mut existing = parent;
    while !existing.exists() {
        existing = existing
            .parent()
            .ok_or_else(|| "Không thể xác minh đường dẫn thư mục cha.".to_string())?;
    }
    let existing_canon = fs::canonicalize(existing)
        .map_err(|_| "Không thể xác minh thư mục cha trên ổ đĩa.".to_string())?;
    if !existing_canon.starts_with(root_canon) {
        return Err("Đường dẫn ghi nằm ngoài thư mục dự án đã cho phép.".to_string());
    }

    fs::create_dir_all(parent)
        .map_err(|e| format!("Không thể tạo thư mục con để lưu tệp: {e}"))?;
    let parent_canon = fs::canonicalize(parent)
        .map_err(|_| "Không thể xác minh thư mục cha sau khi tạo.".to_string())?;
    if !parent_canon.starts_with(root_canon) {
        return Err("Thư mục con trỏ ra ngoài phạm vi dự án.".to_string());
    }

    let file_name = joined
        .file_name()
        .ok_or_else(|| "Tên tệp không hợp lệ.".to_string())?;
    let target = parent_canon.join(file_name);

    // Nếu tệp đích đã tồn tại (kể cả symlink), kiểm tra đích thật cũng nằm trong root
    if target.exists() {
        let target_canon = fs::canonicalize(&target)
            .map_err(|_| "Không thể xác minh tệp đích hiện có.".to_string())?;
        if !target_canon.starts_with(root_canon) {
            return Err("Tệp đích trỏ ra ngoài thư mục dự án.".to_string());
        }
        return Ok(target_canon);
    }

    Ok(target)
}

struct QuyTacGitignore {
    negated: bool,
    dir_only: bool,
    rooted: bool,
    pattern: String,
}

fn khop_glob_don_gian(pattern: &str, text: &str) -> bool {
    let p: Vec<char> = pattern.chars().collect();
    let t: Vec<char> = text.chars().collect();
    let (mut pi, mut ti) = (0usize, 0usize);
    let mut star_idx: Option<usize> = None;
    let mut match_idx = 0usize;

    while ti < t.len() {
        if pi < p.len() && (p[pi] == '?' || p[pi] == t[ti]) {
            pi += 1;
            ti += 1;
        } else if pi < p.len() && p[pi] == '*' {
            // Hỗ trợ cả '*' và '**'
            while pi < p.len() && p[pi] == '*' {
                pi += 1;
            }
            star_idx = Some(pi);
            match_idx = ti;
        } else if let Some(si) = star_idx {
            pi = si;
            match_idx += 1;
            ti = match_idx;
        } else {
            return false;
        }
    }

    while pi < p.len() && p[pi] == '*' {
        pi += 1;
    }
    pi == p.len()
}

fn phan_tich_gitignore(raw: &str) -> Vec<QuyTacGitignore> {
    let mut rules = Vec::new();
    for raw_line in raw.lines() {
        let mut line = raw_line.trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        let negated = if let Some(rest) = line.strip_prefix('!') {
            line = rest.trim();
            true
        } else {
            false
        };
        if line.is_empty() {
            continue;
        }
        let dir_only = if let Some(rest) = line.strip_suffix('/') {
            line = rest;
            true
        } else {
            false
        };
        let rooted_prefix = if let Some(rest) = line.strip_prefix('/') {
            line = rest;
            true
        } else {
            false
        };
        if line.is_empty() {
            continue;
        }
        let rooted = rooted_prefix || line.contains('/');
        rules.push(QuyTacGitignore {
            negated,
            dir_only,
            rooted,
            pattern: line.to_string(),
        });
    }
    rules
}

fn khop_gitignore(rel_path: &str, is_dir: bool, rules: &[QuyTacGitignore]) -> bool {
    if rules.is_empty() || rel_path == ".gitignore" {
        return false;
    }
    let mut ignored = false;
    for rule in rules {
        let matched = if rule.rooted {
            khop_glob_don_gian(&rule.pattern, rel_path)
                || (rule.dir_only
                    && rel_path.starts_with(&format!("{}/", rule.pattern.trim_end_matches('/'))))
        } else if rule.dir_only {
            rel_path.split('/').enumerate().any(|(idx, seg)| {
                let is_last = idx == rel_path.split('/').count() - 1;
                (!is_last || is_dir) && khop_glob_don_gian(&rule.pattern, seg)
            })
        } else {
            rel_path
                .split('/')
                .any(|seg| khop_glob_don_gian(&rule.pattern, seg))
                || khop_glob_don_gian(&rule.pattern, rel_path)
        };
        if matched {
            ignored = !rule.negated;
        }
    }
    ignored
}

fn quet_de_quy(
    dir: &Path,
    prefix: &str,
    gitignore_rules: &[QuyTacGitignore],
    lazy: bool,
    result: &mut FsScanResult,
) {
    let read_dir = match fs::read_dir(dir) {
        Ok(rd) => rd,
        Err(err) => {
            result
                .warnings
                .push(format!("Không đọc được thư mục {prefix}: {err}"));
            return;
        }
    };

    for entry_res in read_dir {
        if result.entries.len() >= GIOI_HAN_SO_TEP {
            result.truncated = true;
            return;
        }

        let entry = match entry_res {
            Ok(e) => e,
            Err(err) => {
                result.warnings.push(format!("Bỏ qua một mục lỗi: {err}"));
                continue;
            }
        };

        let file_type = match entry.file_type() {
            Ok(ft) => ft,
            Err(_) => continue,
        };

        // Bỏ qua symlink để tránh vòng lặp vô hạn hoặc thoát khỏi thư mục dự án
        if file_type.is_symlink() {
            continue;
        }

        let name = entry.file_name().to_string_lossy().to_string();
        let rel_path = if prefix.is_empty() {
            name.clone()
        } else {
            format!("{prefix}/{name}")
        };

        if file_type.is_dir() {
            if nen_bo_qua_thu_muc(&name) || khop_gitignore(&rel_path, true, gitignore_rules) {
                result.skipped_dirs += 1;
                continue;
            }
            quet_de_quy(&entry.path(), &rel_path, gitignore_rules, lazy, result);
            if result.truncated {
                return;
            }
            continue;
        }

        if !file_type.is_file() {
            continue;
        }

        if khop_gitignore(&rel_path, false, gitignore_rules) {
            result.skipped_system += 1;
            continue;
        }

        if la_tep_he_thong(&name) {
            result.skipped_system += 1;
            continue;
        }
        if la_duoi_nhi_phan(&name) {
            result.skipped_binary += 1;
            continue;
        }

        let meta = match entry.metadata() {
            Ok(m) => m,
            Err(err) => {
                result
                    .warnings
                    .push(format!("Bỏ qua {rel_path}: {err}"));
                continue;
            }
        };

        let size_bytes = meta.len();
        if size_bytes > GIOI_HAN_BYTE_TEP {
            result.skipped_too_large += 1;
            continue;
        }

        let last_modified = meta
            .modified()
            .ok()
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0);

        if lazy {
            result.entries.push(FsScanEntry {
                relative_path: rel_path,
                content: String::new(),
                lazy: true,
                size_bytes,
                last_modified,
            });
            continue;
        }

        let bytes = match fs::read(entry.path()) {
            Ok(b) => b,
            Err(err) => {
                result
                    .warnings
                    .push(format!("Bỏ qua {rel_path}: {err}"));
                continue;
            }
        };

        if la_noi_dung_nhi_phan(&bytes) {
            result.skipped_binary += 1;
            continue;
        }

        result.entries.push(FsScanEntry {
            relative_path: rel_path,
            content: String::from_utf8_lossy(&bytes).to_string(),
            lazy: false,
            size_bytes,
            last_modified,
        });
    }
}

#[tauri::command]
async fn fs_open_directory(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<Option<String>, String> {
    let picked: Option<FilePath> = tauri::async_runtime::spawn_blocking(move || {
        app.dialog().file().blocking_pick_folder()
    })
    .await
    .map_err(|e| format!("Không thể mở hộp thoại chọn thư mục: {e}"))?;

    let Some(file_path) = picked else {
        return Ok(None);
    };

    let raw_path = file_path
        .into_path()
        .map_err(|e| format!("Đường dẫn thư mục không hợp lệ: {e}"))?;
    let canon = fs::canonicalize(&raw_path)
        .map_err(|e| format!("Không thể truy cập thư mục đã chọn: {e}"))?;

    let mut allowed = state
        .allowed_roots
        .lock()
        .map_err(|_| "Không thể lưu quyền truy cập thư mục.".to_string())?;
    allowed.insert(canon.clone());

    Ok(Some(canon.to_string_lossy().to_string()))
}

#[tauri::command]
fn fs_scan_directory(
    state: State<'_, AppState>,
    root_path: String,
    lazy: Option<bool>,
) -> Result<FsScanResult, String> {
    let root_canon = kiem_tra_root_duoc_phep(&state, &root_path)?;
    let mut result = FsScanResult {
        root_path: root_canon.to_string_lossy().to_string(),
        folder_name: lay_ten_thu_muc(&root_canon),
        entries: Vec::new(),
        skipped_dirs: 0,
        skipped_binary: 0,
        skipped_too_large: 0,
        skipped_system: 0,
        truncated: false,
        warnings: Vec::new(),
    };

    let gitignore_path = root_canon.join(".gitignore");
    let gitignore_rules = match fs::read(&gitignore_path) {
        Ok(bytes) if bytes.len() <= 256 * 1024 => {
            phan_tich_gitignore(&String::from_utf8_lossy(&bytes))
        }
        _ => Vec::new(),
    };

    quet_de_quy(
        &root_canon,
        "",
        &gitignore_rules,
        lazy.unwrap_or(false),
        &mut result,
    );

    if result.truncated {
        result.warnings.push(format!(
            "Thư mục có quá nhiều tệp nên tạm dừng ở {GIOI_HAN_SO_TEP} tệp đầu tiên để giữ ứng dụng mượt."
        ));
    }

    result
        .entries
        .sort_by(|a, b| a.relative_path.cmp(&b.relative_path));

    Ok(result)
}

#[tauri::command]
fn fs_read_file(
    state: State<'_, AppState>,
    root_path: String,
    relative_path: String,
) -> Result<String, String> {
    let root_canon = kiem_tra_root_duoc_phep(&state, &root_path)?;
    let target = xac_thuc_tep_doc(&root_canon, &relative_path)?;
    let bytes = fs::read(&target).map_err(|e| format!("Không đọc được tệp: {e}"))?;
    if la_noi_dung_nhi_phan(&bytes) {
        return Err("Không thể mở tệp nhị phân trong trình soạn thảo văn bản.".to_string());
    }
    Ok(String::from_utf8_lossy(&bytes).to_string())
}

#[tauri::command]
fn fs_write_file(
    state: State<'_, AppState>,
    root_path: String,
    relative_path: String,
    content: String,
) -> Result<(), String> {
    let root_canon = kiem_tra_root_duoc_phep(&state, &root_path)?;
    let target = chuan_bi_tep_ghi(&root_canon, &relative_path)?;
    fs::write(&target, content.as_bytes()).map_err(|e| format!("Không ghi được tệp ra đĩa: {e}"))?;
    Ok(())
}

#[tauri::command]
fn fs_delete_file(
    state: State<'_, AppState>,
    root_path: String,
    relative_path: String,
) -> Result<(), String> {
    let root_canon = kiem_tra_root_duoc_phep(&state, &root_path)?;
    let target = xac_thuc_tep_doc(&root_canon, &relative_path)?;
    fs::remove_file(&target).map_err(|e| format!("Không xóa được tệp trên đĩa: {e}"))?;
    Ok(())
}

#[tauri::command]
fn fs_rename_file(
    state: State<'_, AppState>,
    root_path: String,
    old_relative_path: String,
    new_relative_path: String,
) -> Result<(), String> {
    let root_canon = kiem_tra_root_duoc_phep(&state, &root_path)?;
    let old_target = xac_thuc_tep_doc(&root_canon, &old_relative_path)?;
    let new_target = chuan_bi_tep_ghi(&root_canon, &new_relative_path)?;
    if old_target == new_target {
        return Ok(());
    }
    fs::rename(&old_target, &new_target)
        .map_err(|e| format!("Không đổi tên được tệp trên đĩa: {e}"))?;
    Ok(())
}

fn chon_shell_mac_dinh() -> (String, Vec<String>) {
    #[cfg(target_os = "windows")]
    {
        if let Ok(comspec) = std::env::var("COMSPEC") {
            let trimmed = comspec.trim();
            if !trimmed.is_empty() && !trimmed.to_lowercase().ends_with("cmd.exe") {
                return (trimmed.to_string(), vec![]);
            }
        }
        return ("powershell.exe".to_string(), vec![]);
    }

    #[cfg(not(target_os = "windows"))]
    {
        if let Ok(shell) = std::env::var("SHELL") {
            let trimmed = shell.trim();
            if !trimmed.is_empty() && Path::new(trimmed).exists() {
                return (trimmed.to_string(), vec!["-l".to_string()]);
            }
        }
        if Path::new("/bin/bash").exists() {
            return ("/bin/bash".to_string(), vec!["-l".to_string()]);
        }
        ("/bin/sh".to_string(), vec![])
    }
}

fn xac_dinh_cwd_pty(state: &AppState, requested_cwd: Option<String>) -> Result<PathBuf, String> {
    if let Some(raw) = requested_cwd {
        let trimmed = raw.trim();
        if !trimmed.is_empty() {
            return kiem_tra_root_duoc_phep(state, trimmed);
        }
    }

    if let Ok(allowed) = state.allowed_roots.lock() {
        if let Some(first) = allowed.iter().next() {
            if first.is_dir() {
                return Ok(first.clone());
            }
        }
    }

    if let Ok(home) = std::env::var("HOME").or_else(|_| std::env::var("USERPROFILE")) {
        let p = PathBuf::from(home);
        if p.is_dir() {
            return Ok(p);
        }
    }

    std::env::current_dir().map_err(|e| format!("Không xác định được thư mục làm việc: {e}"))
}

/// Giải mã mảng byte UTF-8 có giữ lại phần đuôi chưa hoàn chỉnh giữa hai chunk PTY
/// để ký tự tiếng Việt có dấu không bao giờ bị vỡ thành ký tự lỗi.
fn giai_ma_utf8_stream(pending: &mut Vec<u8>, chunk: &[u8]) -> String {
    pending.extend_from_slice(chunk);
    let mut output = String::new();

    loop {
        match std::str::from_utf8(pending) {
            Ok(valid) => {
                output.push_str(valid);
                pending.clear();
                break;
            }
            Err(err) => {
                let valid_up_to = err.valid_up_to();
                if valid_up_to > 0 {
                    if let Ok(prefix) = std::str::from_utf8(&pending[..valid_up_to]) {
                        output.push_str(prefix);
                    }
                    pending.drain(..valid_up_to);
                }

                match err.error_len() {
                    Some(invalid_len) => {
                        output.push('\u{FFFD}');
                        pending.drain(..invalid_len);
                    }
                    None => {
                        // Đuôi byte thuộc ký tự UTF-8 nhiều byte đang chờ chunk tiếp theo
                        break;
                    }
                }
            }
        }
    }

    output
}

#[tauri::command]
fn pty_open(
    app: AppHandle,
    state: State<'_, AppState>,
    cwd: Option<String>,
    cols: u16,
    rows: u16,
) -> Result<PtyOpenResult, String> {
    let resolved_cwd = xac_dinh_cwd_pty(&state, cwd)?;
    let safe_cols = cols.max(20);
    let safe_rows = rows.max(5);

    let pty_system = native_pty_system();
    let pair = pty_system
        .openpty(PtySize {
            rows: safe_rows,
            cols: safe_cols,
            pixel_width: 0,
            pixel_height: 0,
        })
        .map_err(|e| format!("Không mở được PTY hệ thống: {e}"))?;

    let (shell_program, shell_args) = chon_shell_mac_dinh();
    let mut cmd = CommandBuilder::new(&shell_program);
    for arg in &shell_args {
        cmd.arg(arg);
    }
    cmd.cwd(&resolved_cwd);
    cmd.env("TERM", "xterm-256color");
    cmd.env("COLORTERM", "truecolor");

    let child = pair
        .slave
        .spawn_command(cmd)
        .map_err(|e| format!("Không khởi chạy được shell ({shell_program}): {e}"))?;
    drop(pair.slave);

    let mut reader = pair
        .master
        .try_clone_reader()
        .map_err(|e| format!("Không tạo được luồng đọc PTY: {e}"))?;
    let writer = pair
        .master
        .take_writer()
        .map_err(|e| format!("Không tạo được luồng ghi PTY: {e}"))?;

    let session_id = Uuid::new_v4().to_string();
    let sessions_map = Arc::clone(&state.sessions);
    {
        let mut guard = sessions_map
            .lock()
            .map_err(|_| "Không thể lưu phiên PTY mới.".to_string())?;
        guard.insert(
            session_id.clone(),
            PtySessionHandle {
                master: pair.master,
                writer,
                child,
            },
        );
    }

    let thread_session_id = session_id.clone();
    let thread_app = app.clone();
    let thread_sessions = Arc::clone(&state.sessions);

    thread::spawn(move || {
        let mut buf = [0u8; 4096];
        let mut pending = Vec::new();

        loop {
            match reader.read(&mut buf) {
                Ok(0) => break,
                Ok(n) => {
                    let data = giai_ma_utf8_stream(&mut pending, &buf[..n]);
                    if !data.is_empty() {
                        let _ = thread_app.emit(
                            "pty-output",
                            PtyOutputPayload {
                                session_id: thread_session_id.clone(),
                                data,
                            },
                        );
                    }
                }
                Err(_) => break,
            }
        }

        if !pending.is_empty() {
            let tail = String::from_utf8_lossy(&pending).to_string();
            let _ = thread_app.emit(
                "pty-output",
                PtyOutputPayload {
                    session_id: thread_session_id.clone(),
                    data: tail,
                },
            );
        }

        let exit_code = thread_sessions
            .lock()
            .ok()
            .and_then(|mut map| map.remove(&thread_session_id))
            .and_then(|mut handle| handle.child.wait().ok())
            .map(|status| status.exit_code());

        let _ = thread_app.emit(
            "pty-exit",
            PtyExitPayload {
                session_id: thread_session_id,
                exit_code,
            },
        );
    });

    Ok(PtyOpenResult {
        session_id,
        cwd: resolved_cwd.to_string_lossy().to_string(),
        shell: shell_program,
    })
}

#[tauri::command]
fn pty_write(
    state: State<'_, AppState>,
    session_id: String,
    data: String,
) -> Result<(), String> {
    let mut guard = state
        .sessions
        .lock()
        .map_err(|_| "Không thể truy cập phiên PTY.".to_string())?;
    let session = guard
        .get_mut(&session_id)
        .ok_or_else(|| "Phiên Terminal đã đóng.".to_string())?;
    session
        .writer
        .write_all(data.as_bytes())
        .map_err(|e| format!("Không gửi được dữ liệu vào PTY: {e}"))?;
    session
        .writer
        .flush()
        .map_err(|e| format!("Không đồng bộ được dữ liệu vào PTY: {e}"))?;
    Ok(())
}

#[tauri::command]
fn pty_resize(
    state: State<'_, AppState>,
    session_id: String,
    cols: u16,
    rows: u16,
) -> Result<(), String> {
    let guard = state
        .sessions
        .lock()
        .map_err(|_| "Không thể truy cập phiên PTY.".to_string())?;
    let session = guard
        .get(&session_id)
        .ok_or_else(|| "Phiên Terminal đã đóng.".to_string())?;
    session
        .master
        .resize(PtySize {
            rows: rows.max(5),
            cols: cols.max(20),
            pixel_width: 0,
            pixel_height: 0,
        })
        .map_err(|e| format!("Không đổi được kích thước PTY: {e}"))?;
    Ok(())
}

#[tauri::command]
fn pty_close(state: State<'_, AppState>, session_id: String) -> Result<(), String> {
    let removed = state
        .sessions
        .lock()
        .map_err(|_| "Không thể truy cập phiên PTY.".to_string())?
        .remove(&session_id);

    if let Some(mut handle) = removed {
        let _ = handle.child.kill();
        let _ = handle.child.wait();
    }
    Ok(())
}

fn dong_tat_ca_pty(state: &AppState) {
    if let Ok(mut guard) = state.sessions.lock() {
        for (_, mut handle) in guard.drain() {
            let _ = handle.child.kill();
            let _ = handle.child.wait();
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(AppState::default())
        .invoke_handler(tauri::generate_handler![
            fs_open_directory,
            fs_scan_directory,
            fs_read_file,
            fs_write_file,
            fs_delete_file,
            fs_rename_file,
            pty_open,
            pty_write,
            pty_resize,
            pty_close,
        ])
        .build(tauri::generate_context!())
        .expect("Không thể khởi tạo ứng dụng VNCODE Desktop");

    app.run(|app_handle, event| {
        if matches!(event, RunEvent::ExitRequested { .. } | RunEvent::Exit) {
            let state = app_handle.state::<AppState>();
            dong_tat_ca_pty(&state);
        }
    });
}
