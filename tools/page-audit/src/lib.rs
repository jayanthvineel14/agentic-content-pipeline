//! Static HTML checks for exported pages: language, title and description
//! length, a single h1, heading order, image alt text and descriptive link text.

use scraper::{Html, Selector};
use serde::Serialize;

#[derive(Debug, Serialize, PartialEq, Eq, Clone, Copy)]
#[serde(rename_all = "lowercase")]
pub enum Severity {
    Error,
    Warning,
}

#[derive(Debug, Serialize)]
pub struct Finding {
    pub rule: &'static str,
    pub severity: Severity,
    pub message: String,
}

fn sel(s: &str) -> Selector {
    Selector::parse(s).expect("static selector is valid")
}

fn text_len(s: &str) -> usize {
    s.trim().chars().count()
}

pub fn audit(html: &str) -> Vec<Finding> {
    let doc = Html::parse_document(html);
    let mut out = Vec::new();
    let mut push = |rule, severity, message: String| {
        out.push(Finding {
            rule,
            severity,
            message,
        })
    };

    let lang = doc
        .select(&sel("html"))
        .next()
        .and_then(|h| h.value().attr("lang"))
        .unwrap_or("");
    if lang.trim().is_empty() {
        push(
            "html-lang",
            Severity::Error,
            "<html> has no lang attribute".into(),
        );
    }

    match doc
        .select(&sel("title"))
        .next()
        .map(|t| t.text().collect::<String>())
    {
        None => push("title", Severity::Error, "missing <title>".into()),
        Some(t) => {
            let n = text_len(&t);
            if !(30..=60).contains(&n) {
                push(
                    "title-length",
                    Severity::Warning,
                    format!("title is {n} characters; aim for 30 to 60"),
                );
            }
        }
    }

    match doc
        .select(&sel(r#"meta[name="description"]"#))
        .next()
        .and_then(|m| m.value().attr("content"))
    {
        None => push(
            "meta-description",
            Severity::Error,
            "missing meta description".into(),
        ),
        Some(d) => {
            let n = text_len(d);
            if !(70..=160).contains(&n) {
                push(
                    "meta-length",
                    Severity::Warning,
                    format!("meta description is {n} characters; aim for 70 to 160"),
                );
            }
        }
    }

    let headings: Vec<u8> = doc
        .select(&sel("h1, h2, h3, h4, h5, h6"))
        .map(|h| h.value().name().as_bytes()[1] - b'0')
        .collect();
    let h1s = headings.iter().filter(|&&l| l == 1).count();
    if h1s != 1 {
        push(
            "single-h1",
            Severity::Error,
            format!("found {h1s} h1 elements; expected exactly one"),
        );
    }
    for pair in headings.windows(2) {
        if pair[1] > pair[0] + 1 {
            push(
                "heading-order",
                Severity::Error,
                format!("heading jumps from h{} to h{}", pair[0], pair[1]),
            );
        }
    }

    for img in doc.select(&sel("img")) {
        let alt = img.value().attr("alt").unwrap_or("");
        if text_len(alt) < 5 {
            let src = img.value().attr("src").unwrap_or("?");
            push(
                "img-alt",
                Severity::Error,
                format!("image {src} needs descriptive alt text"),
            );
        }
    }

    for a in doc.select(&sel("a")) {
        let label: String = a.text().collect::<String>().trim().to_lowercase();
        if label.is_empty() || ["click here", "here", "more", "read more"].contains(&label.as_str())
        {
            push(
                "link-text",
                Severity::Warning,
                format!("link text \"{label}\" does not describe its destination"),
            );
        }
    }

    out
}

#[cfg(test)]
mod tests {
    use super::*;

    const GOOD: &str = r#"<!DOCTYPE html><html lang="en"><head>
        <title>Budget planning: a practical guide for teams</title>
        <meta name="description" content="Budget planning for small teams: how to set it up, what to track, and what to avoid.">
        </head><body><h1>Guide</h1><h2>Start</h2><h3>Detail</h3>
        <img src="/a.png" alt="Chart of monthly spending"><a href="/pricing">See pricing</a></body></html>"#;

    #[test]
    fn clean_page_has_no_findings() {
        assert!(audit(GOOD).is_empty(), "{:?}", audit(GOOD));
    }

    #[test]
    fn detects_structural_problems() {
        let bad = r#"<html><head><title>Short</title></head><body>
            <h2>No h1</h2><h4>Skip</h4><img src="/x.png"><a href="/x">click here</a></body></html>"#;
        let rules: Vec<&str> = audit(bad).iter().map(|f| f.rule).collect();
        for expected in [
            "html-lang",
            "title-length",
            "meta-description",
            "single-h1",
            "heading-order",
            "img-alt",
            "link-text",
        ] {
            assert!(rules.contains(&expected), "missing {expected} in {rules:?}");
        }
    }

    #[test]
    fn counts_characters_not_bytes() {
        let title = "Planificación de presupuesto para equipos pequeños";
        let html = GOOD.replace("Budget planning: a practical guide for teams", title);
        assert!(audit(&html).iter().all(|f| f.rule != "title-length"));
    }
}
