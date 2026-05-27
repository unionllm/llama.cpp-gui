use scraper::{Html, Selector};
use serde::{Deserialize, Serialize};

// ── Data Structures ──────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SearchResult {
    pub title: String,
    pub url: String,
    pub snippet: String,
}

// ── Web Search ──────────────────────────────────────────────────────────────

#[tauri::command]
pub async fn web_search(query: String, max_results: u32) -> Result<Vec<SearchResult>, String> {
    let url = format!(
        "https://html.duckduckgo.com/html/?q={}",
        query.replace(' ', "+")
    );

    let client = reqwest::Client::new();
    let response = client
        .get(&url)
        .header(
            "User-Agent",
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 \
             (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        )
        .send()
        .await
        .map_err(|e| format!("搜索请求失败: {}", e))?;

    if !response.status().is_success() {
        return Err(format!("搜索引擎返回错误状态: {}", response.status()));
    }

    let html = response
        .text()
        .await
        .map_err(|e| format!("读取搜索结果失败: {}", e))?;

    parse_duckduckgo_html(&html, max_results)
}

fn parse_duckduckgo_html(html: &str, max_results: u32) -> Result<Vec<SearchResult>, String> {
    let document = Html::parse_document(html);

    let result_selector =
        Selector::parse(".result").map_err(|_| "解析 .result 选择器失败")?;
    let title_selector =
        Selector::parse(".result__a").map_err(|_| "解析 .result__a 选择器失败")?;
    let snippet_selector =
        Selector::parse(".result__snippet").map_err(|_| "解析 .result__snippet 选择器失败")?;

    let mut results = Vec::new();

    for result_el in document.select(&result_selector) {
        if results.len() >= max_results as usize {
            break;
        }

        // Extract title
        let title = result_el
            .select(&title_selector)
            .next()
            .map(|el| el.text().collect::<String>().trim().to_string())
            .unwrap_or_default();

        // Extract URL from href attribute (decode uddg parameter)
        let url = result_el
            .select(&title_selector)
            .next()
            .and_then(|el| el.value().attr("href"))
            .map(|href| extract_real_url(href))
            .unwrap_or_default();

        // Extract snippet
        let snippet = result_el
            .select(&snippet_selector)
            .next()
            .map(|el| el.text().collect::<String>().trim().to_string())
            .unwrap_or_default();

        if !title.is_empty() {
            results.push(SearchResult {
                title,
                url,
                snippet,
            });
        }
    }

    Ok(results)
}

/// Extract the real URL from a DuckDuckGo redirect link.
/// The href typically looks like: //duckduckgo.com/l/?uddg=https%3A%2F%2Fexample.com&rld=...
fn extract_real_url(href: &str) -> String {
    // Try to extract uddg parameter
    if let Some(uddg_start) = href.find("uddg=") {
        let encoded = &href[uddg_start + 5..];
        let encoded = encoded.split('&').next().unwrap_or("");
        if let Ok(decoded) = urlencoding::decode(encoded) {
            return decoded.to_string();
        }
        // Fallback: return encoded URL as-is
        return encoded.to_string();
    }

    // Fallback: try to use href directly
    if href.starts_with("//") {
        format!("https:{}", href)
    } else if href.starts_with("http") {
        href.to_string()
    } else {
        href.to_string()
    }
}

// ── Format Search Context ────────────────────────────────────────────────────

#[tauri::command]
pub fn format_search_context(results: Vec<SearchResult>) -> String {
    let mut context = String::from("[网络搜索结果]\n");
    for (i, result) in results.iter().enumerate() {
        context.push_str(&format!(
            "{}. {} ({})\n   {}\n",
            i + 1,
            result.title,
            result.url,
            result.snippet
        ));
    }
    context
}
