//! Module code of the studio: hooks that keep the source files of a module consistent.
//!
//! * `checkPath` (before create and update of `studio:SourceFile`): the path is a relative path
//!   inside `i3cm/` (see [`rules::path_problem`]).
//! * `checkUnique` (at the end of a transaction, once for all files it created, updated or linked
//!   to a module): no other file of the same module has the same path. It reads as the module's
//!   carrier, so its error names no object but the file and the module.
//!
//! The rules themselves are plain functions in [`rules`], tested on the host with `cargo test`.

wit_bindgen::generate!({ path: "wit", world: "module" });

use serde_json::{Value, json};

pub mod rules;

const FILE_TYPE: &str = "studio:SourceFile";
const PAGE: u32 = 500;

struct Studio;

fn parse(text: &str) -> Value {
    serde_json::from_str(text).unwrap_or(Value::Null)
}

/// Path of a file object as `get` returns it, and the id of its module.
fn path_and_module(
    conn: &Connection,
    id: &str,
) -> Result<Option<(String, Option<String>)>, String> {
    let Ok(raw) = conn.get(id) else {
        return Ok(None);
    };
    let v = parse(&raw);
    let Some(path) = rules::attribute(&v, FILE_TYPE, "path") else {
        return Ok(None);
    };
    Ok(Some((path, rules::first_reference(&v, "module"))))
}

/// Whether another file of `module` has the same `path` as `id`: asked by query on the path, each
/// hit checked for its module.
fn has_duplicate(conn: &Connection, id: &str, module: &str, path: &str) -> Result<bool, String> {
    let mut after = Value::Null;
    loop {
        let mut filter =
            json!({ "where": format!("path = {}", rules::quote(path)), "limit": PAGE });
        if !after.is_null() {
            filter["after"] = after.clone();
        }
        let page = parse(&conn.query(FILE_TYPE, &filter.to_string())?);
        for other in rules::item_ids(&page) {
            if other == id {
                continue;
            }
            if let Some((p, Some(m))) = path_and_module(conn, &other)?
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

impl Guest for Studio {
    fn run(conn: &Connection, op: String, params: String) -> Result<String, String> {
        let p = parse(&params);
        match op.as_str() {
            "checkPath" => match rules::path_of_operation(&p["op"], FILE_TYPE) {
                Some(path) => match rules::path_problem(&path) {
                    Some(problem) => Err(rules::bad_path(&path, problem)),
                    None => Ok("{}".into()),
                },
                None => Ok("{}".into()),
            },
            "checkUnique" => {
                for id in rules::changed_ids(&p) {
                    let Some((path, Some(module))) = path_and_module(conn, &id)? else {
                        continue;
                    };
                    if has_duplicate(conn, &id, &module, &path)? {
                        return Err(rules::duplicate_path(&path, &module, &id));
                    }
                }
                Ok("{}".into())
            }
            other => Err(rules::error(
                "studio.unknown_operation",
                "the studio has no such operation",
                json!({ "op": other }),
                "call one of the operations the module declares in i3cm/module.ts",
                404,
            )),
        }
    }
}

export!(Studio);
