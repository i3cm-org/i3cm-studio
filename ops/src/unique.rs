//! The check that a path is unique within its module, apart from the host so that it can be tested.
//!
//! It reads as the module's carrier. Its error therefore names only the changed file, not the other
//! one and not the module: the caller may not be allowed to read those.

use serde_json::{Value, json};

use crate::rules;

const PAGE: u32 = 500;

/// What the check needs of the kernel's connection.
pub trait Reader {
    fn get(&self, id: &str) -> Result<String, String>;
    fn query(&self, typ: &str, filter: &str) -> Result<String, String>;
}

fn parse(text: &str) -> Value {
    serde_json::from_str(text).unwrap_or(Value::Null)
}

/// Refuses if one of the files `changed` has the path of another file of its module. Files without
/// a module, and files the reader cannot see (hidden, or in a park or personal room), are skipped.
pub fn check(conn: &impl Reader, file_type: &str, changed: &[String]) -> Result<(), String> {
    for id in changed {
        let Some((path, module)) = path_and_module(conn, file_type, id)? else {
            continue;
        };
        if has_duplicate(conn, file_type, id, &module, &path)? {
            return Err(rules::duplicate_path(&path, id));
        }
    }
    Ok(())
}

/// Path and module of a file; `None` if it has no module or cannot be seen. Any other error of the
/// kernel is passed on: the order must not go through unchecked.
fn path_and_module(
    conn: &impl Reader,
    file_type: &str,
    id: &str,
) -> Result<Option<(String, String)>, String> {
    let v = match conn.get(id) {
        Ok(raw) => parse(&raw),
        Err(e) if parse(&e)["error_id"] == "object.not_found" => return Ok(None),
        Err(e) => return Err(e),
    };
    Ok(rules::attribute(&v, file_type, "path").zip(rules::first_reference(&v, "module")))
}

/// Asks for files with the path, page by page, and checks each hit for its module.
fn has_duplicate(
    conn: &impl Reader,
    file_type: &str,
    id: &str,
    module: &str,
    path: &str,
) -> Result<bool, String> {
    let mut after = Value::Null;
    loop {
        let mut filter =
            json!({ "where": format!("path = {}", rules::quote(path)), "limit": PAGE });
        if !after.is_null() {
            filter["after"] = after;
        }
        let page = parse(&conn.query(file_type, &filter.to_string())?);
        for other in rules::item_ids(&page) {
            if other != id
                && let Some((p, m)) = path_and_module(conn, file_type, &other)?
                && m == module
                && p == path
            {
                return Ok(true);
            }
        }
        after = page["next"].clone();
        if after.is_null() {
            return Ok(false);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const T: &str = "studio:SourceFile";

    /// Files as (id, path, module), answered one per page; `broken` fails with another error.
    struct Fake {
        files: Vec<(&'static str, &'static str, Option<&'static str>)>,
        broken: Option<&'static str>,
    }

    impl Reader for Fake {
        fn get(&self, id: &str) -> Result<String, String> {
            if self.broken == Some(id) {
                return Err(json!({ "error_id": "internal" }).to_string());
            }
            let Some((_, path, module)) = self.files.iter().find(|f| f.0 == id) else {
                return Err(json!({ "error_id": "object.not_found" }).to_string());
            };
            let refs = module.map_or(json!({}), |m| json!({ "module": [m] }));
            Ok(json!({ "id": id, "parts": [{ "type": T, "attributes": { "path": path } }], "references": refs }).to_string())
        }
        fn query(&self, typ: &str, filter: &str) -> Result<String, String> {
            assert_eq!(typ, T);
            let f = parse(filter);
            let hits: Vec<&str> = self
                .files
                .iter()
                .filter(|x| f["where"] == format!("path = {}", rules::quote(x.1)))
                .map(|x| x.0)
                .collect();
            let at = f["after"]
                .as_str()
                .map_or(0, |a| hits.iter().position(|h| *h == a).unwrap() + 1);
            let items: Vec<Value> = hits
                .iter()
                .skip(at)
                .take(1)
                .map(|h| json!({ "id": h }))
                .collect();
            let next = if at + 1 < hits.len() {
                json!(hits[at])
            } else {
                Value::Null
            };
            Ok(json!({ "items": items, "next": next }).to_string())
        }
    }

    fn run(
        files: &[(&'static str, &'static str, Option<&'static str>)],
        changed: &[&str],
    ) -> Result<(), String> {
        let ids: Vec<String> = changed.iter().map(|s| s.to_string()).collect();
        check(
            &Fake {
                files: files.to_vec(),
                broken: None,
            },
            T,
            &ids,
        )
    }

    #[test]
    fn a_second_file_with_the_path_is_refused_also_on_a_later_page() {
        let files = [
            ("a", "x.ts", Some("m1")),
            ("b", "x.ts", Some("m2")),
            ("c", "x.ts", Some("m1")),
        ];
        let e = parse(&run(&files, &["a"]).unwrap_err());
        assert_eq!(e["error_id"], "studio.duplicate_path");
        assert_eq!(e["params"], json!({ "path": "x.ts", "file": "a" }));
        // every changed file is checked, not only the first
        assert!(run(&files, &["b", "c"]).is_err());
    }

    #[test]
    fn the_same_path_in_another_module_or_without_one_is_fine() {
        let files = [
            ("a", "x.ts", Some("m1")),
            ("b", "x.ts", Some("m2")),
            ("c", "x.ts", None),
            ("d", "y.ts", Some("m1")),
        ];
        assert_eq!(run(&files, &["a", "b", "c", "d"]), Ok(()));
    }

    #[test]
    fn unseen_files_are_skipped_and_other_errors_refuse() {
        let files = vec![("a", "x.ts", Some("m1")), ("b", "x.ts", Some("m1"))];
        assert_eq!(run(&files, &["gone"]), Ok(()));
        for id in ["a", "b"] {
            let e = check(
                &Fake {
                    files: files.clone(),
                    broken: Some(id),
                },
                T,
                &["a".into()],
            )
            .unwrap_err();
            assert_eq!(parse(&e)["error_id"], "internal");
        }
    }
}
