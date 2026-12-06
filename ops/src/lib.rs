//! Module code of the studio: hooks that keep the source files of a module consistent.
//!
//! * `checkPath` (before create and update of `studio:SourceFile`): the path is a relative path
//!   inside `i3cm/` (see [`rules::path_problem`]).
//! * `checkUnique` (commit, on create, update and on linking a file to its module): no other file
//!   of the same module has the same path at the end of the order.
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

/// Other files of `module` with the same `path` as `id`: asked by query on the path, each hit
/// checked for its module.
fn duplicates(
    conn: &Connection,
    id: &str,
    module: &str,
    path: &str,
) -> Result<Vec<String>, String> {
    let mut found = vec![];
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
                found.push(other);
            }
        }
        after = page["next"].clone();
        if after.is_null() {
            return Ok(found);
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
                let id = p["id"].as_str().unwrap_or_default();
                let Some((path, Some(module))) = path_and_module(conn, id)? else {
                    return Ok("{}".into());
                };
                let others = duplicates(conn, id, &module, &path)?;
                if others.is_empty() {
                    Ok("{}".into())
                } else {
                    Err(rules::duplicate_path(&path, &module, &others))
                }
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
