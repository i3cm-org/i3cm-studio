//! The check that a path is unique within its module, apart from the host so that it can be tested.
//!
//! It reads as the module's carrier. Its error therefore names only the changed file, not the other
//! one and not the module: the caller may not be allowed to read those.

use std::collections::HashMap;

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
///
/// Each path is asked for only once, however many changed files have it: every module has a
/// `module.ts`, so an order that adds many modules would otherwise read all of them once per module.
pub fn check(conn: &impl Reader, file_type: &str, changed: &[String]) -> Result<(), String> {
    let mut by_path: HashMap<String, Vec<(String, String)>> = HashMap::new();
    for id in changed {
        let Some((path, module)) = changed_file(conn, file_type, id)? else {
            continue;
        };
        if !by_path.contains_key(&path) {
            let files = files_with_path(conn, file_type, &path)?;
            by_path.insert(path.clone(), files);
        }
        if by_path[&path]
            .iter()
            .any(|(other, m)| other != id && *m == module)
        {
            return Err(rules::duplicate_path(&path, id));
        }
    }
    Ok(())
}

/// Path and module of a file as `get` or `query` returns it; `None` if it has no module.
fn path_and_module(file: &Value, file_type: &str) -> Option<(String, String)> {
    rules::attribute(file, file_type, "path").zip(rules::first_reference(file, "module"))
}

/// Path and module of a changed file; `None` if it has no module or cannot be seen. Any other error
/// of the kernel is passed on: the order must not go through unchecked.
fn changed_file(
    conn: &impl Reader,
    file_type: &str,
    id: &str,
) -> Result<Option<(String, String)>, String> {
    match conn.get(id) {
        Ok(raw) => Ok(path_and_module(&parse(&raw), file_type)),
        Err(e) if parse(&e)["error_id"] == "object.not_found" => Ok(None),
        Err(e) => Err(e),
    }
}

/// All files with the path that belong to a module, as (id, module), read page by page.
fn files_with_path(
    conn: &impl Reader,
    file_type: &str,
    path: &str,
) -> Result<Vec<(String, String)>, String> {
    let mut found = Vec::new();
    let mut after = Value::Null;
    loop {
        let mut filter = json!({
            "where": format!("path = {}", rules::quote(path)),
            "limit": PAGE,
            "references": true,
        });
        if !after.is_null() {
            filter["after"] = after;
        }
        let page = parse(&conn.query(file_type, &filter.to_string())?);
        for file in page["items"].as_array().into_iter().flatten() {
            if let (Some(id), Some((p, module))) =
                (file["id"].as_str(), path_and_module(file, file_type))
                && p == path
            {
                found.push((id.to_string(), module));
            }
        }
        after = page["next"].clone();
        if after.is_null() {
            return Ok(found);
        }
    }
}

#[cfg(test)]
mod tests {
    use std::cell::Cell;

    use super::*;

    const T: &str = "studio:SourceFile";

    /// Files as (id, path, module), answered one per page; `broken` fails with another error.
    struct Fake {
        files: Vec<(&'static str, &'static str, Option<&'static str>)>,
        broken: Option<&'static str>,
        gets: Cell<usize>,
        queries: Cell<usize>,
    }

    impl Fake {
        fn new(files: &[(&'static str, &'static str, Option<&'static str>)]) -> Self {
            Fake {
                files: files.to_vec(),
                broken: None,
                gets: Cell::new(0),
                queries: Cell::new(0),
            }
        }
    }

    fn object(id: &str, path: &str, module: Option<&str>) -> Value {
        let refs = module.map_or(json!({}), |m| json!({ "module": [m] }));
        json!({ "id": id, "parts": [{ "type": T, "attributes": { "path": path } }], "references": refs })
    }

    impl Reader for Fake {
        fn get(&self, id: &str) -> Result<String, String> {
            self.gets.set(self.gets.get() + 1);
            if self.broken == Some(id) {
                return Err(json!({ "error_id": "internal" }).to_string());
            }
            match self.files.iter().find(|f| f.0 == id) {
                Some((_, path, module)) => Ok(object(id, path, *module).to_string()),
                None => Err(json!({ "error_id": "object.not_found" }).to_string()),
            }
        }
        fn query(&self, typ: &str, filter: &str) -> Result<String, String> {
            assert_eq!(typ, T);
            self.queries.set(self.queries.get() + 1);
            let f = parse(filter);
            // without this key the kernel leaves the references out
            assert_eq!(f["references"], true);
            let hits: Vec<&str> = self
                .files
                .iter()
                .filter(|x| f["where"] == format!("path = {}", rules::quote(x.1)))
                .map(|x| x.0)
                .collect();
            if self.broken.is_some_and(|b| hits.contains(&b)) {
                return Err(json!({ "error_id": "internal" }).to_string());
            }
            let at = f["after"]
                .as_str()
                .map_or(0, |a| hits.iter().position(|h| *h == a).unwrap() + 1);
            let items: Vec<Value> = hits
                .iter()
                .skip(at)
                .take(1)
                .map(|h| {
                    let (id, path, module) = self.files.iter().find(|x| x.0 == *h).unwrap();
                    object(id, path, *module)
                })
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
        check(&Fake::new(files), T, &ids)
    }

    #[test]
    fn a_path_is_asked_for_once_however_many_changed_files_have_it() {
        let files = [
            ("a", "module.ts", Some("m1")),
            ("b", "module.ts", Some("m2")),
            ("c", "module.ts", Some("m3")),
            ("d", "index.ts", Some("m1")),
        ];
        let ids: Vec<String> = files.iter().map(|f| f.0.to_string()).collect();
        let fake = Fake::new(&files);
        assert_eq!(check(&fake, T, &ids), Ok(()));
        // three pages of one file each for module.ts, one for index.ts
        assert_eq!(fake.queries.get(), 4);
        // only the changed files are read one by one, not the files found
        assert_eq!(fake.gets.get(), ids.len());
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
            let mut fake = Fake::new(&files);
            fake.broken = Some(id);
            let e = check(&fake, T, &["a".into()]).unwrap_err();
            assert_eq!(parse(&e)["error_id"], "internal");
        }
    }
}
