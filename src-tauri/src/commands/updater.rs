use serde::{Deserialize, Serialize};

// ── GitHub API 响应结构 ──────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VersionInfo {
    pub current_version: String,
    pub latest_version: String,
    pub has_update: bool,
    pub release_notes: String,
    pub download_url: String,
    pub published_at: String,
}

#[derive(Debug, Deserialize)]
struct GithubRelease {
    tag_name: String,
    body: Option<String>,
    html_url: String,
    published_at: String,
}

// ── 常量 ──────────────────────────────────────────────────────────

/// GitHub 仓库地址（owner/repo 格式）
/// TODO: 替换为实际的 GitHub 仓库地址
const GITHUB_REPO: &str = "uniollm/uniollm";

// ── check_for_updates ─────────────────────────────────────────────

#[tauri::command]
pub async fn check_for_updates() -> Result<VersionInfo, String> {
    let current_version = env!("CARGO_PKG_VERSION").to_string();

    let url = format!(
        "https://api.github.com/repos/{}/releases/latest",
        GITHUB_REPO
    );

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(10))
        .build()
        .map_err(|e| format!("创建 HTTP 客户端失败: {}", e))?;

    let resp = client
        .get(&url)
        .header("User-Agent", "UnioLLM-Updater")
        .send()
        .await
        .map_err(|e| format!("请求 GitHub API 失败: {}", e))?;

    if !resp.status().is_success() {
        // GitHub 仓库不存在或无 release 时，返回无更新
        return Ok(VersionInfo {
            current_version: current_version.clone(),
            latest_version: current_version.clone(),
            has_update: false,
            release_notes: String::new(),
            download_url: String::new(),
            published_at: String::new(),
        });
    }

    let release: GithubRelease = resp
        .json()
        .await
        .map_err(|e| format!("解析 GitHub API 响应失败: {}", e))?;

    let latest_version = release.tag_name.clone();
    let has_update = compare_versions(&current_version, &latest_version);

    // 截取 release notes 前 2000 字符，避免数据过大
    let release_notes = release
        .body
        .unwrap_or_default()
        .chars()
        .take(2000)
        .collect();

    Ok(VersionInfo {
        current_version,
        latest_version,
        has_update,
        release_notes,
        download_url: release.html_url,
        published_at: release.published_at,
    })
}

// ── 版本比较 ──────────────────────────────────────────────────────

/// 比较版本号：latest > current 时返回 true
fn compare_versions(current: &str, latest: &str) -> bool {
    let clean = |s: &str| s.trim_start_matches('v').to_string();
    let parse = |s: &str| -> Vec<u32> { s.split('.').filter_map(|x| x.parse().ok()).collect() };

    let cur = parse(&clean(current));
    let lat = parse(&clean(latest));

    // 逐段比较
    let max_len = cur.len().max(lat.len());
    for i in 0..max_len {
        let c = cur.get(i).copied().unwrap_or(0);
        let l = lat.get(i).copied().unwrap_or(0);
        if l > c {
            return true;
        }
        if l < c {
            return false;
        }
    }
    false // 完全相等
}

// ── 测试 ──────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_compare_versions() {
        assert!(compare_versions("0.1.0", "0.2.0"));
        assert!(compare_versions("0.1.0", "0.1.1"));
        assert!(compare_versions("1.0.0", "2.0.0"));
        assert!(compare_versions("0.1.0", "v0.2.0"));
        assert!(!compare_versions("0.2.0", "0.1.0"));
        assert!(!compare_versions("0.1.0", "0.1.0"));
        assert!(!compare_versions("1.0.0", "1.0.0"));
        assert!(compare_versions("1.0.0", "1.0.1"));
        assert!(!compare_versions("2.0.0", "1.9.9"));
    }
}
