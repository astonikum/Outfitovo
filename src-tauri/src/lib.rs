mod product;
use serde_json::{Value, json};
#[tauri::command]
async fn style(input: Value, search: bool) -> Result<String, ()> {
    let key = std::env::var("VIBECODE_KEY").map_err(|_| ())?;
    let tools = if search {
        json!([{"type":"web_search"}])
    } else {
        json!([])
    };
    let data: Value = reqwest::Client::new()
        .post("https://vibecode.moe/v1/responses")
        .timeout(std::time::Duration::from_secs(90))
        .bearer_auth(key)
        .json(&json!({"input":input,"model":"gpt-5.6-sol","store":false,"tools":tools}))
        .send()
        .await
        .map_err(|_| ())?
        .json()
        .await
        .map_err(|_| ())?;
    data["output"]
        .as_array()
        .ok_or(())?
        .iter()
        .rev()
        .find(|o| o["type"] == "message")
        .and_then(|o| o["content"][0]["text"].as_str())
        .map(String::from)
        .ok_or(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![style, product::product])
        .run(tauri::generate_context!())
        .expect("Не удалось запустить Аутфитово");
}
