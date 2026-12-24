//! Rules of the studio's hooks without the host: paths, errors and reading the kernel's JSON.

use serde_json::{Value, json};

/// Longest path of a source file, in characters.
pub const MAX_PATH: usize = 512;

/// Why `path` is not a path inside `i3cm/`, or `None` if it is one: relative, `/` as separator,
/// no empty, `.` or `..` parts, no hidden parts (`.x`), at most [`MAX_PATH`] characters. The same
/// rule as the workbench and `i3cm studio`.
pub fn path_problem(path: &str) -> Option<&'static str> {
    if path.is_empty() {
        return Some("empty");
    }
    if path.chars().count() > MAX_PATH {
        return Some("too long");
    }
    if path.starts_with('/') {
        return Some("absolute");
    }
    if path.contains('\\') {
        return Some("backslash");
    }
    if path.chars().any(char::is_control) {
        return Some("control character");
    }
    for part in path.split('/') {
        if part.is_empty() {
            return Some("empty part");
        }
        if part == "." || part == ".." {
            return Some("dot part");
        }
        if part.starts_with('.') {
            return Some("hidden part");
        }
    }
    None
}

/// The path an order operation (`create` or `update`) sets on `file_type`, if it sets one.
pub fn path_of_operation(op: &Value, file_type: &str) -> Option<String> {
    let v = &op["types"][file_type]["path"];
    if v.is_null() {
        None
    } else {
        Some(
            v.as_str()
                .map(str::to_string)
                .unwrap_or_else(|| v.to_string()),
        )
    }
}

/// The objects a transaction hook has to check: the ids in `changed` without the deleted ones.
pub fn changed_ids(params: &Value) -> Vec<String> {
    params["changed"]
        .as_array()
        .into_iter()
        .flatten()
        .filter(|c| c["deleted"] != true)
        .filter_map(|c| c["id"].as_str().map(str::to_string))
        .collect()
}

/// An attribute of one type part of an object as `get` returns it (`parts: [{type, attributes}]`).
pub fn attribute(object: &Value, typ: &str, name: &str) -> Option<String> {
    object["parts"]
        .as_array()?
        .iter()
        .find(|p| p["type"] == typ)?["attributes"][name]
        .as_str()
        .map(str::to_string)
}

/// The first id at a reference end of an object as `get` returns it (`references: {end: [id]}`).
pub fn first_reference(object: &Value, end: &str) -> Option<String> {
    let first = object["references"][end].as_array()?.first()?;
    first
        .as_str()
        .or_else(|| first["id"].as_str())
        .map(str::to_string)
}

/// Ids of the items of a query page (`{items: [{id, …}], next}`); a plain array is taken as well.
pub fn item_ids(page: &Value) -> Vec<String> {
    let items = page["items"].as_array().or_else(|| page.as_array());
    items
        .map(|a| {
            a.iter()
                .filter_map(|i| i.as_str().or_else(|| i["id"].as_str()).map(str::to_string))
                .collect()
        })
        .unwrap_or_default()
}

/// A string literal of the filter language: single quotes, `\` before `\` and `'`.
pub fn quote(s: &str) -> String {
    let mut out = String::with_capacity(s.len() + 2);
    out.push('\'');
    for c in s.chars() {
        if c == '\\' || c == '\'' {
            out.push('\\');
        }
        out.push(c);
    }
    out.push('\'');
    out
}

/// An error the kernel passes on as `{error_id, description, params, hint, status}`.
pub fn error(id: &str, description: &str, params: Value, hint: &str, status: u16) -> String {
    json!({ "error_id": id, "description": description, "params": params, "hint": hint, "status": status }).to_string()
}

pub fn bad_path(path: &str, problem: &str) -> String {
    error(
        "studio.bad_path",
        "the path of a source file must be a relative path inside i3cm/",
        json!({ "path": path, "problem": problem }),
        "use a path relative to i3cm/ such as types/order.ts: forward slashes, no leading slash, no empty, '.', '..' or hidden parts",
        422,
    )
}

/// Names the changed file (`file`) and its module, not the other file: the hook reads as the
/// module's carrier, and the caller may not be allowed to read that one.
pub fn duplicate_path(path: &str, module: &str, file: &str) -> String {
    error(
        "studio.duplicate_path",
        "another source file of the same module has this path",
        json!({ "path": path, "module": module, "file": file }),
        "choose another path, or change the existing file instead of adding a second one",
        409,
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn good_paths() {
        for p in [
            "module.ts",
            "types/sources.ts",
            "ui/studio.html",
            "i18n/de.ftl",
            "a/b/c-d_e.ts",
            "types/ä.ts",
        ] {
            assert_eq!(path_problem(p), None, "{p}");
        }
    }

    #[test]
    fn bad_paths() {
        let cases = [
            ("", "empty"),
            ("/etc/passwd", "absolute"),
            ("types\\a.ts", "backslash"),
            ("types//a.ts", "empty part"),
            ("types/", "empty part"),
            ("./a.ts", "dot part"),
            ("../ops/x.rs", "dot part"),
            ("a/../b", "dot part"),
            (".git/config", "hidden part"),
            ("types/.hidden.ts", "hidden part"),
            ("a\nb", "control character"),
        ];
        for (p, why) in cases {
            assert_eq!(path_problem(p), Some(why), "{p:?}");
        }
        assert_eq!(path_problem(&"a".repeat(MAX_PATH)), None);
        assert_eq!(path_problem(&"a".repeat(MAX_PATH + 1)), Some("too long"));
    }

    #[test]
    fn path_from_the_operation() {
        let op =
            json!({ "op": "create", "types": { "studio:SourceFile": { "path": "types/a.ts" } } });
        assert_eq!(
            path_of_operation(&op, "studio:SourceFile").as_deref(),
            Some("types/a.ts")
        );
        let other = json!({ "op": "update", "id": "x", "types": { "studio:SourceFile": { "diskHash": "00" } } });
        assert_eq!(path_of_operation(&other, "studio:SourceFile"), None);
        let number = json!({ "op": "create", "types": { "studio:SourceFile": { "path": 7 } } });
        assert_eq!(
            path_of_operation(&number, "studio:SourceFile").as_deref(),
            Some("7")
        );
    }

    #[test]
    fn reading_objects() {
        let obj = json!({ "id": "f1", "parts": [ { "type": "studio:SourceFile", "attributes": { "path": "module.ts" } } ],
                          "references": { "module": ["m1"] } });
        assert_eq!(
            attribute(&obj, "studio:SourceFile", "path").as_deref(),
            Some("module.ts")
        );
        assert_eq!(attribute(&obj, "studio:ModuleSource", "path"), None);
        assert_eq!(first_reference(&obj, "module").as_deref(), Some("m1"));
        assert_eq!(first_reference(&obj, "files"), None);
        assert_eq!(
            first_reference(
                &json!({ "references": { "module": [ { "id": "m2" } ] } }),
                "module"
            )
            .as_deref(),
            Some("m2")
        );
        assert_eq!(
            item_ids(&json!({ "items": [ { "id": "a" }, { "id": "b" } ], "next": null })),
            ["a", "b"]
        );
        assert_eq!(item_ids(&json!([ { "id": "a" } ])), ["a"]);
        assert!(item_ids(&Value::Null).is_empty());
    }

    #[test]
    fn changed_files_of_a_transaction() {
        let p = json!({ "phase": "transaction", "type": "studio:SourceFile", "page": 0, "pages": 1, "changed": [
            { "id": "a", "kinds": ["create", "link"], "deleted": false, "by": "u" },
            { "id": "b", "kinds": ["create", "delete"], "deleted": true, "by": "u" },
            { "id": "c", "kinds": ["update"], "deleted": false, "by": ["u", "v"] } ] });
        assert_eq!(changed_ids(&p), ["a", "c"]);
        assert!(changed_ids(&json!({})).is_empty());
    }

    #[test]
    fn literals_are_quoted() {
        assert_eq!(quote("types/a.ts"), "'types/a.ts'");
        assert_eq!(quote("it's"), "'it\\'s'");
        assert_eq!(quote("a\\b"), "'a\\\\b'");
    }

    #[test]
    fn errors_carry_hint_and_status() {
        let e: Value = serde_json::from_str(&bad_path("../x", "dot part")).unwrap();
        assert_eq!(e["error_id"], "studio.bad_path");
        assert_eq!(e["status"], 422);
        assert!(e["hint"].as_str().unwrap().contains("relative"));
        let d: Value = serde_json::from_str(&duplicate_path("module.ts", "m1", "f1")).unwrap();
        assert_eq!(d["status"], 409);
        assert_eq!(
            d["params"],
            json!({ "path": "module.ts", "module": "m1", "file": "f1" })
        );
    }
}
