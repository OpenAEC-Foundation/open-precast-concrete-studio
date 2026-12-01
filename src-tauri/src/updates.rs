use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::path::PathBuf;
use tauri::Manager;

const RELEASE_API: &str = "https://api.github.com/repos/OpenAEC-Foundation/open-precast-concrete-studio/releases/latest";
const DOWNLOAD_ROOT: &str = "https://github.com/OpenAEC-Foundation/open-precast-concrete-studio/releases/download/";

#[derive(Deserialize)]
struct Release {
    tag_name: String,
    html_url: String,
    assets: Vec<Asset>,
}

#[derive(Deserialize)]
struct Asset {
    name: String,
    browser_download_url: String,
    digest: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInfo {
    current_version: String,
    latest_version: String,
    available: bool,
    release_url: String,
}

fn version_parts(value: &str) -> Option<[u32; 3]> {
    let mut parts = value.trim_start_matches('v').split('.');
    let values = [parts.next()?.parse().ok()?, parts.next()?.parse().ok()?, parts.next()?.parse().ok()?];
    parts.next().is_none().then_some(values)
}

fn newer(latest: &str, current: &str) -> Result<bool, String> {
    Ok(version_parts(latest).ok_or("Ongeldige releaseversie.")?
        > version_parts(current).ok_or("Ongeldige appversie.")?)
}

async fn release() -> Result<Release, String> {
    let client = reqwest::Client::builder()
        .user_agent("Open-Precast-Concrete-Studio-Updater")
        .timeout(std::time::Duration::from_secs(30))
        .build().map_err(|e| e.to_string())?;
    client.get(RELEASE_API).send().await.map_err(|e| e.to_string())?
        .error_for_status().map_err(|e| e.to_string())?
        .json().await.map_err(|e| e.to_string())
}

fn installer<'a>(release: &'a Release) -> Result<&'a Asset, String> {
    let version = release.tag_name.strip_prefix('v').ok_or("Ongeldige releasetag.")?;
    version_parts(version).ok_or("Ongeldige releaseversie.")?;
    let name = format!("Open-Precast-Concrete-Studio-{version}-windows-x64-setup.exe");
    let asset = release.assets.iter().find(|asset| asset.name == name)
        .ok_or("Deze release bevat geen Windows-installer.")?;
    let expected = format!("{DOWNLOAD_ROOT}{}/{}", release.tag_name, name);
    if asset.browser_download_url != expected {
        return Err("De installer verwijst naar een onbekende locatie.".into());
    }
    let digest = asset.digest.as_deref().and_then(|value| value.strip_prefix("sha256:"));
    if !digest.is_some_and(|value| value.len() == 64 && value.bytes().all(|c| c.is_ascii_hexdigit())) {
        return Err("De release bevat geen geldige SHA-256-controlesom.".into());
    }
    Ok(asset)
}

#[tauri::command]
pub async fn check_for_updates(app: tauri::AppHandle) -> Result<UpdateInfo, String> {
    let latest = release().await?;
    installer(&latest)?;
    let current_version = app.package_info().version.to_string();
    Ok(UpdateInfo {
        available: newer(&latest.tag_name, &current_version)?,
        latest_version: latest.tag_name.trim_start_matches('v').to_string(),
        current_version,
        release_url: latest.html_url,
    })
}

#[tauri::command]
pub async fn install_update(app: tauri::AppHandle, version: String) -> Result<(), String> {
    let latest = release().await?;
    if latest.tag_name != format!("v{version}") || !newer(&version, &app.package_info().version.to_string())? {
        return Err("De beschikbare release is veranderd. Controleer opnieuw op updates.".into());
    }
    let asset = installer(&latest)?;
    let expected = asset.digest.as_deref().unwrap().trim_start_matches("sha256:");
    let bytes = reqwest::Client::builder()
        .user_agent("Open-Precast-Concrete-Studio-Updater")
        .timeout(std::time::Duration::from_secs(180))
        .build().map_err(|e| e.to_string())?
        .get(&asset.browser_download_url).send().await.map_err(|e| e.to_string())?
        .error_for_status().map_err(|e| e.to_string())?
        .bytes().await.map_err(|e| e.to_string())?;
    let actual = format!("{:x}", Sha256::digest(&bytes));
    if !actual.eq_ignore_ascii_case(expected) {
        return Err("De SHA-256 van de installer komt niet overeen met de GitHub-release.".into());
    }
    let directory: PathBuf = app.path().app_cache_dir().map_err(|e| e.to_string())?.join("updates");
    std::fs::create_dir_all(&directory).map_err(|e| e.to_string())?;
    let path = directory.join(&asset.name);
    let mut temporary = tempfile::NamedTempFile::new_in(&directory).map_err(|e| e.to_string())?;
    use std::io::Write;
    temporary.write_all(&bytes).and_then(|()| temporary.as_file().sync_all()).map_err(|e| e.to_string())?;
    temporary.persist(&path).map_err(|e| e.error.to_string())?;
    open::that_detached(&path).map_err(|e| e.to_string())?;
    app.exit(0);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn compares_three_numeric_parts() {
        assert!(newer("v0.11.0", "0.10.0").unwrap());
        assert!(!newer("v0.9.9", "0.10.0").unwrap());
        assert!(!newer("v0.10.0", "0.10.0").unwrap());
        assert!(newer("v1.0.0", "0.99.0").unwrap());
        assert!(newer("v0.11.0-beta", "0.10.0").is_err());
    }

    #[test]
    fn accepts_only_official_installer_with_digest() {
        let name = "Open-Precast-Concrete-Studio-0.11.0-windows-x64-setup.exe";
        let mut release = Release {
            tag_name: "v0.11.0".into(),
            html_url: "https://github.com/OpenAEC-Foundation/open-precast-concrete-studio/releases/tag/v0.11.0".into(),
            assets: vec![Asset {
                name: name.into(),
                browser_download_url: format!("{DOWNLOAD_ROOT}v0.11.0/{name}"),
                digest: Some(format!("sha256:{}", "a".repeat(64))),
            }],
        };
        assert!(installer(&release).is_ok());
        release.assets[0].browser_download_url = "https://example.com/installer.exe".into();
        assert!(installer(&release).is_err());
        release.assets[0].browser_download_url = format!("{DOWNLOAD_ROOT}v0.11.0/{name}");
        release.assets[0].digest = None;
        assert!(installer(&release).is_err());
    }
}
