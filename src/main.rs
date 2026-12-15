//! Builds `index.html` from `data/tools.toml`, `data/http-status.toml`,
//! `templates/page.html` and one markup file per tool in `templates/tools/`.
//!
//!     cargo run --release            # build index.html
//!     cargo run --release -- --check # fail if index.html is out of date (CI)
//!
//! The tools themselves run in the browser (TypeScript in `ts/`). The builder
//! lays out the page, fills in the HTTP status table and makes sure nothing is
//! missing, so a typo in the data stops the build instead of shipping.

use std::collections::BTreeSet;
use std::fmt::Write as _;
use std::path::Path;
use std::{env, fs, process};
use sysadmin_toolkit::*;

const TEMPLATE: &str = "templates/page.html";
const PARTIALS: &str = "templates/tools";
const OUTPUT: &str = "index.html";
const REPO: &str = "https://github.com/sujanchhetri/sysadmin-toolkit";

fn read(path: &str) -> Result<String, String> {
    fs::read_to_string(path).map_err(|e| format!("can't read {path}: {e}"))
}

/// Words the search box matches for a tool, lowercased and de-duplicated.
fn search_terms(t: &Tool) -> String {
    let mut seen = BTreeSet::new();
    let mut out = Vec::new();
    let text = format!("{} {} {} {} {}", t.id, t.name, t.cmd, t.blurb, t.keywords.join(" "));
    for w in text.to_lowercase().split(|c: char| c.is_whitespace() || c == ',' || c == '.') {
        let w = w.trim_matches(|c: char| "()\"'".contains(c));
        if !w.is_empty() && seen.insert(w.to_string()) {
            out.push(w.to_string());
        }
    }
    out.join(" ")
}

fn http_rows(statuses: &[Status]) -> String {
    let mut s = String::new();
    for st in statuses {
        let class = format!("c{}xx{}", st.code / 100, if st.common { " common" } else { "" });
        let check = st
            .check
            .as_deref()
            .map(|c| format!("<p class=\"chk\"><b>Check:</b> {}</p>", esc(c)))
            .unwrap_or_default();
        let _ = writeln!(
            s,
            "        <li class=\"{class}\" data-code=\"{code}\" data-q=\"{q}\"><span class=\"code\">{code}</span><div><p class=\"nm\">{name}{star}</p><p class=\"mn\">{means}</p>{check}</div></li>",
            code = st.code,
            q = esc(&format!("{} {} {} {}", st.code, st.name, st.means, st.check.as_deref().unwrap_or("")).to_lowercase()),
            name = esc(&st.name),
            star = if st.common { " <span class=\"tag\">common</span>" } else { "" },
            means = esc(&st.means),
        );
    }
    s.trim_end().to_string()
}

fn build() -> Result<(String, usize), String> {
    let tf = parse_tools(&read("data/tools.toml")?)?;
    let statuses = parse_statuses(&read("data/http-status.toml")?)?;
    let template = read(TEMPLATE)?;

    // Every tool needs markup, and every markup file needs a tool.
    let mut files = BTreeSet::new();
    for e in fs::read_dir(PARTIALS).map_err(|e| format!("can't list {PARTIALS}: {e}"))? {
        let p = e.map_err(|e| e.to_string())?.path();
        if p.extension().is_some_and(|x| x == "html") {
            files.insert(p.file_stem().unwrap().to_string_lossy().into_owned());
        }
    }
    let ids: BTreeSet<String> = tf.tools.iter().map(|t| t.id.clone()).collect();
    if let Some(missing) = ids.difference(&files).next() {
        return Err(format!("tool \"{missing}\" has no markup file {PARTIALS}/{missing}.html"));
    }
    if let Some(orphan) = files.difference(&ids).next() {
        return Err(format!("{PARTIALS}/{orphan}.html has no matching [[tool]] in data/tools.toml"));
    }

    let (mut nav, mut chips, mut body, mut ls) = (String::new(), String::new(), String::new(), String::new());
    let _ = write!(chips, "<button class=\"seg on\" type=\"button\" data-cat=\"all\" aria-pressed=\"true\">all <b>{}</b></button>", tf.tools.len());
    let mut i = 0usize;
    for cat in &tf.categories {
        let tools: Vec<&Tool> = tf.tools.iter().filter(|t| t.category == cat.id).collect();
        let _ = write!(
            chips,
            "<button class=\"seg\" type=\"button\" data-cat=\"{id}\" aria-pressed=\"false\">{name} <b>{n}</b></button>",
            id = cat.id,
            name = esc(&cat.name.to_lowercase()),
            n = tools.len()
        );
        let _ = writeln!(nav, "      <p class=\"side-cat\" data-cat=\"{}\">{}</p>", cat.id, esc(&cat.name));
        let _ = writeln!(
            body,
            "  <div class=\"cat\" data-cat=\"{id}\">\n    <div class=\"section-h\"><h2>{name}</h2><span class=\"rule\"></span><span class=\"cnt\">{n} {w}</span></div>",
            id = cat.id,
            name = esc(&cat.name),
            n = tools.len(),
            w = if tools.len() == 1 { "tool" } else { "tools" }
        );
        for t in tools {
            i += 1;
            let partial = read(&format!("{PARTIALS}/{}.html", t.id))?;
            let partial = partial
                .replace("{{HTTP_ROWS}}", &http_rows(&statuses))
                .replace("{{HTTP_COUNT}}", &statuses.len().to_string());
            let _ = writeln!(
                nav,
                "      <a href=\"#{id}\" data-tool=\"{id}\"><span class=\"n\">{i:02}</span>{name}</a>",
                id = t.id,
                name = esc(&t.name)
            );
            let _ = write!(ls, "<a href=\"#{id}\">{cmd}</a> ", id = t.id, cmd = esc(t.cmd.split_whitespace().next().unwrap_or(&t.cmd)));
            let _ = writeln!(
                body,
                "    <section class=\"tool reveal\" id=\"{id}\" data-tool=\"{id}\" data-cat=\"{cat}\" data-search=\"{q}\" aria-labelledby=\"{id}-h\">\n      <header class=\"tool-h\">\n        <span class=\"cmdchip\"><span class=\"ps\">$</span> {cmd}</span>\n        <h3 id=\"{id}-h\"><a href=\"#{id}\">{name}</a></h3>\n        <p class=\"blurb\">{blurb}</p>\n      </header>\n      <div class=\"tool-b\">\n{partial}\n      </div>\n    </section>",
                id = t.id,
                cat = cat.id,
                q = esc(&search_terms(t)),
                cmd = esc(&t.cmd),
                name = esc(&t.name),
                blurb = esc(&t.blurb),
                partial = partial.trim_end(),
            );
        }
        body.push_str("  </div>\n");
    }

    let n = tf.tools.len();
    let page = template
        .replace("{{GENERATED_NOTE}}", "Generated by the Rust builder from data/*.toml and templates/. Do not edit by hand; run `cargo run --release`.")
        .replace("{{N_TOOLS}}", &n.to_string())
        .replace("{{N_CATS}}", &tf.categories.len().to_string())
        .replace("{{N_HTTP}}", &statuses.len().to_string())
        .replace("{{NAV}}", nav.trim_end())
        .replace("{{CHIPS}}", &chips)
        .replace("{{LS}}", ls.trim_end())
        .replace("{{TOOLS}}", body.trim_end())
        .replace("{{REPO}}", REPO);

    if let Some(pos) = page.find("{{") {
        let end = page[pos..].find("}}").map(|e| pos + e + 2).unwrap_or(pos + 20).min(page.len());
        return Err(format!("unfilled placeholder {} in the page", &page[pos..end]));
    }
    Ok((page, n))
}

fn main() {
    if !Path::new(TEMPLATE).exists() {
        eprintln!("✗ run this from the repository root (can't find {TEMPLATE})");
        process::exit(1);
    }
    let check = env::args().any(|a| a == "--check");
    match build() {
        Ok((page, n)) => {
            if check {
                if fs::read_to_string(OUTPUT).unwrap_or_default() != page {
                    eprintln!("✗ {OUTPUT} is out of date. Run `cargo run --release` and commit the result.");
                    process::exit(1);
                }
                println!("✓ {OUTPUT} is up to date ({n} tools)");
            } else if let Err(e) = fs::write(OUTPUT, page) {
                eprintln!("✗ can't write {OUTPUT}: {e}");
                process::exit(1);
            } else {
                println!("✓ Built {OUTPUT}: {n} tools");
            }
        }
        Err(e) => {
            eprintln!("✗ {e}");
            process::exit(1);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn search_terms_are_unique_and_lowercase() {
        let t = Tool {
            id: "hash".into(),
            name: "Hash generator".into(),
            cmd: "sha256sum".into(),
            category: "text".into(),
            blurb: "SHA-256 of a file.".into(),
            keywords: vec!["SHA".into(), "file".into()],
        };
        assert_eq!(search_terms(&t), "hash generator sha256sum sha-256 of a file sha");
    }

    #[test]
    fn http_rows_escape_and_mark_common() {
        let rows = http_rows(&[Status { code: 404, name: "Not <Found>".into(), means: "m".into(), check: None, common: true }]);
        assert!(rows.contains("c4xx common"));
        assert!(rows.contains("Not &lt;Found&gt;"));
    }
}
