//! page-audit <file-or-dir>... [--json]
//! Exits 1 when any error-level finding is present, so it can gate CI.

use page_audit::{audit, Severity};
use std::path::{Path, PathBuf};
use std::{env, fs, process};

fn collect(path: &Path, files: &mut Vec<PathBuf>) -> std::io::Result<()> {
    if path.is_dir() {
        let mut entries: Vec<_> = fs::read_dir(path)?.collect::<Result<_, _>>()?;
        entries.sort_by_key(|e| e.path());
        for e in entries {
            collect(&e.path(), files)?;
        }
    } else if path.extension().is_some_and(|e| e == "html") {
        files.push(path.to_path_buf());
    }
    Ok(())
}

fn main() {
    let args: Vec<String> = env::args().skip(1).collect();
    let json = args.iter().any(|a| a == "--json");
    let targets: Vec<&String> = args.iter().filter(|a| !a.starts_with("--")).collect();
    if targets.is_empty() {
        eprintln!("usage: page-audit <file-or-dir>... [--json]");
        process::exit(2);
    }

    let mut files = Vec::new();
    for t in targets {
        if let Err(e) = collect(Path::new(t), &mut files) {
            eprintln!("cannot read {t}: {e}");
            process::exit(2);
        }
    }

    let mut errors = 0;
    let mut report = Vec::new();
    for file in &files {
        let html = fs::read_to_string(file).unwrap_or_else(|e| {
            eprintln!("cannot read {}: {e}", file.display());
            process::exit(2);
        });
        let findings = audit(&html);
        errors += findings
            .iter()
            .filter(|f| f.severity == Severity::Error)
            .count();
        if json {
            report.push(
                serde_json::json!({ "file": file.display().to_string(), "findings": findings }),
            );
        } else {
            for f in &findings {
                println!(
                    "{}: {:?} [{}] {}",
                    file.display(),
                    f.severity,
                    f.rule,
                    f.message
                );
            }
        }
    }

    if json {
        println!(
            "{}",
            serde_json::to_string_pretty(&report).expect("report serialises")
        );
    } else {
        println!("{} file(s) checked, {} error(s)", files.len(), errors);
    }
    process::exit(if errors > 0 { 1 } else { 0 });
}
