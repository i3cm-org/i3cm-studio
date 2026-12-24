//! Module code of the studio: hooks that keep the source files of a module consistent.
//!
//! * `checkPath` (before create and update of `studio:SourceFile`): the path is a relative path
//!   inside `i3cm/` (see [`rules::path_problem`]).
//! * `checkUnique` (at the end of a transaction, once for all files it created, updated or linked
//!   to a module): no other file of the same module has the same path (see [`unique::check`]).
//!
//! The rules themselves are plain functions in [`rules`] and [`unique`], tested on the host with
//! `cargo test`.

wit_bindgen::generate!({ path: "wit", world: "module" });

use serde_json::{Value, json};

pub mod rules;
pub mod unique;

const FILE_TYPE: &str = "studio:SourceFile";

struct Studio;

fn parse(text: &str) -> Value {
    serde_json::from_str(text).unwrap_or(Value::Null)
}

impl unique::Reader for Connection {
    fn get(&self, id: &str) -> Result<String, String> {
        Connection::get(self, id)
    }
    fn query(&self, typ: &str, filter: &str) -> Result<String, String> {
        Connection::query(self, typ, filter)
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
                unique::check(conn, FILE_TYPE, &rules::changed_ids(&p)).map(|()| "{}".into())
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
