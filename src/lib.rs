//! Data types, loading and validation for the sysadmin-toolkit page builder.
//!
//! Everything the page shows comes from `data/tools.toml`,
//! `data/http-status.toml` and the markup files in `templates/tools/`. This
//! module reads them and refuses anything that would build a broken page.

use serde::Deserialize;
use std::collections::BTreeSet;

#[derive(Debug, Deserialize, Clone)]
#[serde(deny_unknown_fields)]
pub struct Category {
    pub id: String,
    pub name: String,
}

#[derive(Debug, Deserialize, Clone)]
#[serde(deny_unknown_fields)]
pub struct Tool {
    pub id: String,
    pub name: String,
    pub cmd: String,
    pub category: String,
    pub blurb: String,
    #[serde(default)]
    pub keywords: Vec<String>,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ToolsFile {
    #[serde(rename = "category")]
    pub categories: Vec<Category>,
    #[serde(rename = "tool")]
    pub tools: Vec<Tool>,
}

#[derive(Debug, Deserialize, Clone)]
#[serde(deny_unknown_fields)]
pub struct Status {
    pub code: u16,
    pub name: String,
    pub means: String,
    #[serde(default)]
    pub check: Option<String>,
    #[serde(default)]
    pub common: bool,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct StatusFile {
    #[serde(rename = "status")]
    pub statuses: Vec<Status>,
}

/// A lowercase slug: letters, digits and single hyphens, not at either end.
pub fn is_slug(s: &str) -> bool {
    !s.is_empty()
        && !s.starts_with('-')
        && !s.ends_with('-')
        && !s.contains("--")
        && s.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-')
}

/// Escape text for HTML element content and double-quoted attributes.
pub fn esc(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for c in s.chars() {
        match c {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&#39;"),
            _ => out.push(c),
        }
    }
    out
}

pub fn parse_tools(src: &str) -> Result<ToolsFile, String> {
    let f: ToolsFile = toml::from_str(src).map_err(|e| format!("data/tools.toml: {e}"))?;
    validate_tools(&f)?;
    Ok(f)
}

pub fn validate_tools(f: &ToolsFile) -> Result<(), String> {
    let mut cats = BTreeSet::new();
    for c in &f.categories {
        if !is_slug(&c.id) {
            return Err(format!("category id \"{}\" must be a lowercase slug", c.id));
        }
        if c.name.trim().is_empty() {
            return Err(format!("category \"{}\" has an empty name", c.id));
        }
        if !cats.insert(c.id.as_str()) {
            return Err(format!("category id \"{}\" is listed twice", c.id));
        }
    }
    if f.tools.is_empty() {
        return Err("data/tools.toml has no [[tool]] entries".into());
    }
    let mut ids = BTreeSet::new();
    let mut used = BTreeSet::new();
    for t in &f.tools {
        if !is_slug(&t.id) {
            return Err(format!("tool id \"{}\" must be a lowercase slug (a-z, 0-9, -)", t.id));
        }
        if !ids.insert(t.id.as_str()) {
            return Err(format!("tool id \"{}\" is listed twice", t.id));
        }
        for (field, v) in [("name", &t.name), ("cmd", &t.cmd), ("blurb", &t.blurb)] {
            if v.trim().is_empty() {
                return Err(format!("tool \"{}\" has an empty {field}", t.id));
            }
        }
        if !cats.contains(t.category.as_str()) {
            return Err(format!(
                "tool \"{}\" is in category \"{}\", which isn't a [[category]]",
                t.id, t.category
            ));
        }
        used.insert(t.category.as_str());
    }
    if let Some(c) = cats.difference(&used).next() {
        return Err(format!("category \"{c}\" has no tools; remove it or add one"));
    }
    Ok(())
}

pub fn parse_statuses(src: &str) -> Result<Vec<Status>, String> {
    let f: StatusFile = toml::from_str(src).map_err(|e| format!("data/http-status.toml: {e}"))?;
    validate_statuses(&f.statuses)?;
    Ok(f.statuses)
}

pub fn validate_statuses(s: &[Status]) -> Result<(), String> {
    if s.is_empty() {
        return Err("data/http-status.toml has no [[status]] entries".into());
    }
    let mut prev = 0u16;
    for st in s {
        if !(100..=599).contains(&st.code) {
            return Err(format!("status code {} is outside 100–599", st.code));
        }
        if st.code <= prev {
            return Err(format!(
                "status codes must be unique and ascending: {} comes after {prev}",
                st.code
            ));
        }
        prev = st.code;
        if st.name.trim().is_empty() || st.means.trim().is_empty() {
            return Err(format!("status {} needs a name and a meaning", st.code));
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    const GOOD: &str = r#"
        [[category]]
        id = "net"
        name = "Network"
        [[tool]]
        id = "subnet"
        name = "Subnet"
        cmd = "ipcalc"
        category = "net"
        blurb = "x"
    "#;

    #[test]
    fn slugs() {
        assert!(is_slug("subnet"));
        assert!(is_slug("http-2"));
        assert!(!is_slug("Subnet"));
        assert!(!is_slug("-a"));
        assert!(!is_slug("a--b"));
        assert!(!is_slug(""));
    }

    #[test]
    fn escapes() {
        assert_eq!(esc(r#"<a href="x">'&'</a>"#), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
    }

    #[test]
    fn accepts_good_tools() {
        assert_eq!(parse_tools(GOOD).unwrap().tools.len(), 1);
    }

    #[test]
    fn rejects_unknown_category() {
        let bad = GOOD.replace("category = \"net\"", "category = \"nope\"");
        assert!(parse_tools(&bad).unwrap_err().contains("isn't a [[category]]"));
    }

    #[test]
    fn rejects_duplicate_tool() {
        let tool = &GOOD[GOOD.find("[[tool]]").unwrap()..];
        let bad = format!("{GOOD}\n{tool}");
        assert!(parse_tools(&bad).unwrap_err().contains("listed twice"));
    }

    #[test]
    fn rejects_empty_category() {
        let bad = format!("{GOOD}\n[[category]]\nid = \"time\"\nname = \"Time\"\n");
        assert!(parse_tools(&bad).unwrap_err().contains("has no tools"));
    }

    #[test]
    fn rejects_unknown_field() {
        let bad = GOOD.replace("blurb = \"x\"", "blurb = \"x\"\nicon = \"y\"");
        assert!(parse_tools(&bad).is_err());
    }

    #[test]
    fn statuses_must_ascend() {
        let s = |code| Status { code, name: "n".into(), means: "m".into(), check: None, common: false };
        assert!(validate_statuses(&[s(200), s(404)]).is_ok());
        assert!(validate_statuses(&[s(404), s(200)]).is_err());
        assert!(validate_statuses(&[s(200), s(200)]).is_err());
        assert!(validate_statuses(&[s(99)]).is_err());
        assert!(validate_statuses(&[s(600)]).is_err());
    }

    #[test]
    fn real_data_is_valid() {
        let t = parse_tools(include_str!("../data/tools.toml")).unwrap();
        assert!(t.tools.len() >= 10);
        let s = parse_statuses(include_str!("../data/http-status.toml")).unwrap();
        assert!(s.iter().any(|x| x.code == 404));
    }
}
