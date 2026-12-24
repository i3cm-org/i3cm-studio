# Setting up the studio in a tenant

## Active by itself

From `0.4.0-pre.1` on nobody activates the studio. Once the operator has installed its package (see
[../operator/README.md](../operator/README.md); `GET /v1/modules` lists the installed modules), the
kernel makes it active in every development tenant: in a new one from its creation, in an existing
one at the module sync after the next start, and in a tenant switched to development mode at the
switch. That creates the room `studio` and the profiles below. In a tenant that is not a
development tenant the studio is never active, and `POST /v1/modules/studio/activate` is refused
with `module.development_only`.

Up to `0.3.1` the studio was activated by hand in a development tenant, by an account with the
right to grant rights at the root room:

```sh
curl -X POST -H "Authorization: Bearer $TOKEN" $SERVER/v1/modules/studio/activate
```

## Profiles

| Profile | Rights in the room `studio` |
|---|---|
| `studio:viewer` | `read` on `studio:ModuleSource` and `studio:SourceFile` |
| `studio:developer` | also `write`, `create` and `delete` on both (includes `studio:viewer`) |

A third profile, `studio:checker`, belongs to the module's own account `studio:system`, which checks
that paths are unique. It only reads sources, in every room; do not assign it to people.

Give the two profiles to a group or an account. From kernel 0.12.0 on rights act per room, and both
profiles name the fixed room `studio`. There are two ways to assign them, with the same rights on
the studio's types:

- **Without a room**, by an account with the right to grant rights at the root room (a guardian
  such as `base:admin` has it). The assignment lies in the root room, and each right of the
  profile acts at the room `studio`; the carrier can also read the root room itself:

  ```sh
  curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
       -d '{"profile": "studio:developer", "carrier": "<group or account id>"}' $SERVER/v1/assignments
  ```

- **At the room `studio`**, by an account with the right to grant rights there:

  ```sh
  curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
       -d '{"profile": "studio:developer", "carrier": "<group or account id>", "room": "<id of the room studio>"}' \
       $SERVER/v1/assignments
  ```

`GET /v1/rooms` names the module rooms, `studio` among them, and the root room with their ids.

Neither profile grants `freeze`. From `0.4.0-pre.1` on sources cannot be frozen at all, even by an
account that holds `freeze` on all types (`object.no_freeze`); with `0.3.1` such an account can
freeze them, and that cannot be undone. Do not freeze modules or files of `0.3.1`.

An assignment at any other room makes the profile act there: it gives rights on the studio's types
in that room, but no access to the modules in the room `studio`. Assigning needs the right to grant
rights in the assignment's room (see the kernel's
[tenant administration documentation](https://github.com/i3cm-org/i3cm-base/blob/main/docs/tenant-admin/profiles-and-rights.md)).

- `studio:viewer` suits reviewers who read modules under development without changing them.
- `studio:developer` is for people and agents who load, edit and save modules. (With `0.3.1` on
  kernel 0.12.0, `i3cm studio load` with new files also needed the guardian role; see
  [../developer/studio.md](../developer/studio.md#before-you-start).)
- From kernel 0.12.0 on, the server's source check (`POST /v1/catalog/check`) is open to any
  signed-in account of a development tenant; it needs no profile of the studio. On older kernels
  it is open to guardians and to whoever may write `studio:SourceFile`.

The studio has no rights per module: whoever has `studio:developer` works on every module in the
tenant. A development tenant is one workbench; to keep modules apart, use a second development
tenant. Rights are granted per type: both profiles give the same rights on `studio:ModuleSource` and
`studio:SourceFile` in the room `studio`. A source file is a part of its module, so deleting a
module deletes its files.

## What people see

Active is not visible. Right after the studio became active nobody holds its profiles, not even
the tenant administrator: assign them first, also to yourself, as above.

- The page `main` of the studio ("Studio" in the header) with the workbench, declared for holders
  of `studio:viewer` or `studio:developer` (see [../developer/studio.md](../developer/studio.md)).
  The server lists it only for them (`GET /v1/ui/pages`); the frame of kernel 0.12.6 does not read
  that list yet and shows the button to every account of a development tenant, but the page shows
  nothing such an account may not read.
- The aspect `studio:sources` in the user interface and the mounted file system: modules under
  development with their files.

Nothing of a module under development comes into force in the tenant: its types do not exist
until its package is installed and activated.
