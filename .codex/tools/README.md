# CLIFF Translation Kit MCP tools

Open the workspace root and start a new conversation. Use a copy of your
project for the first run. Specify the resource directory and the changes
you authorize.

> Inventory projects/demo, then translate the CLIFF files into their declared
> target languages in batches. Preserve reviewed entries and explicit empty
> values. List items that need human confirmation by language.

For new files, give the destination and any required glossary permissions.

> Create and link a glossary for the Simplified Chinese resources in
> projects/demo. Translate help.en-US.mdx into help.zh-CN.mdx in the same
> folder. Keep the English original.

## Tool reference

The coordinator inventories files and schedules work. Translators draft
and revise text. Independent reviewers assess the results. The local
service checks versions, writes files, reads them back and verifies them.
Paths are relative to the workspace. Clients may add prefixes to tool names.

| Tool | Purpose |
| --- | --- |
| `scan` | Page through files, language pairs, roles, status counts and parse errors. |
| `read_batch` | Parse a file and return a page of units with a revision token. The default CLIFF view selects initial entries without targets. Use `view=all` for existing translations or `view=held` for initial entries with targets. |
| `apply` | Schedule tasks across languages. Use `dry_run` to preview or `audit` for read-only review. |
| `validate` | Check syntax, dependencies, references, width and message arguments. Set `layout=true` to enforce layout checks that otherwise produce hints. |
| `render` | Render plain text, MF1 or MF2 with supplied arguments. Results cover only the cases provided. |
| `glossary` | With permission, append new IDs to a linked glossary for the same language pair or create and link `terms.<locale>.cliff`. Read the batch again afterward. |
| `checkpoint` | Read or append progress. Coordinators can follow runs and specialists can claim and submit individual assignments. |

## Editing rules

- Pass scheduling parameters to `apply`. The legacy `apply.changes` and
  `checkpoint.verify` interfaces are retired. The service determines write
  locations and checks IDs, source versions, glossary dependencies and QA
  records before saving.
- If `read_batch` returns `fragment.text`, repeat the same `path` with the
  last `continuation`. Concatenate fragments verbatim and parse the complete
  JSON page. Only the last fragment supplies `revision` and `next`. Restart
  the page if the file changes. Submit each translation in full.
- CLIFF edits preserve declarations, inheritance, comments and file order.
  Fill only `initial` entries without a `target`. Explicit revisions require
  `revise=true` and a single-line, double-quoted `translated` target. Reviewed,
  final and held entries are protected.
- Glossary matching uses dependencies, language pairs and source substrings.
  Read the glossary separately to check conflicts or inflections. Ordinary
  writes preserve glossary links. If linking fails after saving a glossary,
  inspect both files before continuing.
- For Markdown and MDX, translate only the visible `source`. Use the read-only
  `context.before` and `context.after` to interpret nearby text. Front matter,
  imports, code, link destinations, components and expressions remain intact.
  The service never executes document code. Test generated anchors and runtime
  behavior in your project.
- The service excludes hidden directories, symlinks, shared hard links, tool
  directories, agent instructions and the workspace root README. Project
  subdirectories can contain translatable README files. Progress records
  have a separate restricted interface.
- The service rechecks versions before replacing files in the same directory.
  Avoid concurrent edits to one file. Writes across files are not atomic.

## Schedule a batch

Group related paths in one `apply` call with up to 64 tasks. Use `brief` to
carry user decisions, audience, relationships, tone, terminology, cultural
context and runtime constraints into each assignment. Translation, revision
and review share the [same criteria](standards.mjs). Research only public
terms and record the source, date and effect on the translation.

```json
{
  "tasks": [
    {"path":"projects/demo/menu.zh-CN.cliff"},
    {"path":"projects/demo/menu.ja-JP.cliff"},
    {"path":"projects/demo/help.mdx","to":"zh-CN","output":"projects/demo/help.zh-CN.mdx"}
  ],
  "brief":"Preserve character titles. Use the reviewed berth label in the guide.",
  "parallel":4
}
```

- `dry_run:true` returns a plan without calling a model. Tasks are grouped by
  language and shared dependencies. Pages contain up to 16 items and target
  about 10,000 characters without splitting a unit. Files over two pages can
  run in parallel batches with surrounding context. The service saves a file
  after all its batches succeed. Set `parallel` from 1 to 6.
- CLIFF uses the file header. Markdown and MDX require `to`. To resume, use
  the saved translation as the path and omit `output`. Recorded items are
  skipped. Limit partial tasks with `ids`. Authorized revisions require
  both `revise:true` and specific IDs.
- `audit:true` compares existing nonempty translations with their sources
  without saving verification results. Use `reviewOnly:true` on a task to
  resume an unverified draft saved by the kit. This can trigger revisions
  and writes. Count the items in `review.reviewed` for this run.
- Supply boundary inputs in `tasks[].samples` for dynamic messages. For
  example, `[{"id":"game.ui.shift.Alert","cases":[{"name":"Jo"},{"name":"ABCDEFGHIJKL"}]}]`
  tests short and long names alongside translator examples. Audits and
  resumed drafts reuse saved cases.

## Native assignments

A recognized Codex coordinator uses native dispatch by default. If either
role is missing or agents cannot start, request `native:false` to use a
fallback. For each entry in `spawn`, start a fresh agent of the specified
role. After the batch finishes, pass `run` to `checkpoint` and repeat until
`done:true`. To stop, send `run` and `cancel:true`. Tickets expire after ten
minutes. After a disconnect, inspect saved files before scheduling again.

A specialist calls only `checkpoint`. Claim the task with `ticket`. For a
fragmented assignment, follow `next` using `offset` until no next offset
remains. Join the fragments and parse the result. Submit the same `ticket`
and a JSON string in `answer`. Use a fresh thread per assignment. Other
clients may deliver work and results through the host or MCP service.

## Verification and recovery

If evidence is missing, the translator can return
`{"id":"t1","blocked":"Which icon appears here?"}` in `changes`. Include
every ID exactly once. The service preserves blocked items and reviews the
rest. If every item is blocked, it creates no output. Check `files[].blocked`
and `verified`. The `savedVerified` field covers only saved work. Add new
evidence to `brief` and retry just the blocked IDs. Read-only audits list
problems and reasons in `findings`.

The service checks runtime cases before saving. It can return item-specific
errors to the translator for up to two corrections. After saving, it reads
back all changes for independent review. A new translator evaluates suggested
fixes and revises the draft. The service replays cases and repeats review
for up to three rounds with two post-review revisions. Inspect `files[].error`
on failure and keep verified files.

| Field | Meaning |
| --- | --- |
| `readback.tracked` | Distinct saved IDs, including authorized revisions. |
| `readback.reopened` | IDs returned to a translator or independent reviewer. |
| `readback.missing` | Up to eight IDs still awaiting readback. |
| `readback.review` | Rounds, reviewed and revised counts, the first eight revised IDs and completion time. |
| `verified` | This version passed verification. Check `held`, `pending` and warnings separately. |

Verification preserves CLIFF statuses. It never promotes entries to
`reviewed` or `final`. Read-only checks and progress notes do not grant
verification. Older QA records can require fresh review.

Keep `.translation/qa-*.json` beside each resource private. These records
contain versions, IDs, readback progress and sample arguments. Use fictional
values. Dry runs and read-only operations leave records unchanged. Reopen
revised IDs and reread affected files after dependency changes. External
edits invalidate earlier records. The service saves resources and records
separately. For `QA_STATE`, inspect both before retrying.

Markdown and MDX records also store the original spans on first edit for
in-place translation and later review. If a legacy project lacks those
spans, start again from a copy of the original.

## Specialist channels

Check `translationChannel` and `reviewChannel` in the task result. Before
dispatch, Codex `validate` reports fallback availability. Confirm the
actual review channel in `readback.review.channel`. Specialists receive
source text, languages, context, user requirements and matching terms.
Reviewers also receive translations. Confirm that the provider can handle
your material.

The service chooses the first available channel. Once review starts, a
refusal, timeout, incomplete answer or malformed response stops verification.

1. `native` uses fresh client specialists, such as Codex agents, the DSH
   preset or the OpenCode plugin. A standalone MCP server cannot launch
   host agents on its own.
2. `sampling` requests MCP sampling without conversation history or tools
   when the client supports it.
3. `command` starts a trusted executable. Set `CLIFF_TRANSLATOR` and
   `CLIFF_REVIEWER` separately to JSON arrays containing an absolute
   executable path followed by fixed arguments. Set either value to `off`
   to disable that command fallback.
4. `unavailable` means no channel is ready. Set the environment before
   launching the client or in its MCP server configuration. Restart the
   server and check again. The service ignores commands in project data.

Without an explicit command, Codex checks the host CLI path first. Codex,
Copilot and Grok can also find their own CLI on `PATH`. Windows requires
a directly executable `.exe`. Each page starts a separate process using
the CLI account, model and credits.

For example, in PowerShell, configure an authenticated Codex CLI for both
roles and start the client in the same terminal. Each request starts an
independent read-only session.

```powershell
$env:CLIFF_REVIEWER = ConvertTo-Json -Compress -InputObject @(
  (Get-Command codex.exe).Source, 'exec', '--ephemeral', '--ignore-user-config',
  '--skip-git-repo-check', '--no-subagents', '--no-read-memories', '--web-search', 'disabled',
  '--sandbox', 'read-only', '--disable', 'shell_tool', '--disable', 'apps',
  '--disable', 'plugins', '--disable', 'hooks', '--color', 'never', '-'
)
$env:CLIFF_TRANSLATOR = $env:CLIFF_REVIEWER
```

Custom commands run in a temporary directory without a shell. Read one
JSON line containing `instructions` and `data` from standard input in an
isolated context. Translation requests include `data.stage`. Return
`{"changes":[{"id":"t1","target":"Complete translation"}]}` with each ID
once and `cases` for dynamic messages. Write one JSON object to standard
output and exit with code zero. The limit per request is 120 seconds and
1 MiB of output. Check host tool timeouts for long files.

Reviewers return one decision per ID.

```json
{
  "results": [
    {"id":"t1","decision":"pass"},
    {"id":"t2","decision":"fix","reason":"Missing negation","target":"Do not cancel the booking."},
    {"id":"t3","decision":"block","reason":"The icon is missing."}
  ]
}
```

Supply a complete correction only for a clear error when `editable` is true.
Use `block` when uncertain. That round applies no corrections. Every item
must pass for verification to succeed.

## Messages and display checks

MF1 checks variables, format arguments, exact-number branches and offsets
by branch. MF2 checks declarations, selectors, function options and markup.
Word order and plural categories can change with the target language.
Review rejected expression rewrites manually. Explicit empty targets stay
intact. Initial entries with empty targets are held. New empty translations
are rejected.

Provide `cases` for dynamic entries or test them separately with `render`.
Before saving, the service replays known examples for the same version, ID
and candidate. A single width overflow blocks the batch. Resubmit typical
inputs after changing a candidate. `validate.samples` accepts only saved,
nonempty MF1 or MF2 targets outside the held state.

| Field | Meaning |
| --- | --- |
| `valid` | No detected errors when true. Check warnings, held and pending counts too. |
| `runtime.tested` and `runtime.caseCount` | Dynamic entries and individual cases tested. |
| `runtime.untested` | Dynamic entries without rendered examples. |
| `runtime.complete` | Remains false for dynamic messages because finite cases cannot cover every input and branch. |
| `saved` | True only after writing and reading back. A successful dry run leaves it false. |

## Error reference

Errors include `code`, `message` and `recovery`. Check `id`, `field`,
`branch` and `caseIndex` where present. File diagnostics appear in paged
`issues`.

| Code | Recovery |
| --- | --- |
| `REVIEW_REQUIRED` | Confirm reviewer access and one valid decision per item. Retry verification. |
| `REVIEW_BLOCKED` | Resolve ambiguity or repeated corrections, then reread and verify. |
| `REVIEW_SOURCE_REQUIRED` | Recreate the copy from the untouched original. |
| `SPAN_WHITESPACE` | Match `leading` and `trailing` in `spans` exactly. Empty strings mean no spaces. Retry the batch. |
| `READBACK_REQUIRED` | Read the saved text from the returned `offset` with `view: "all"`. |
| `QA_STATE` | Check versions, formats and permissions of both the resource and QA record. |
| `STALE_BATCH` or `OUT_OF_BATCH` | Read the page containing the ID again and check translations and dependencies. |
| `MESSAGE_MISMATCH` or `MESSAGE_SYNTAX` | Correct the affected branch and expected arguments. |
| `SAMPLES_REQUIRED` or `WIDTH_OVERFLOW` | Add cases or shorten the translation and retest with the same inputs. |
| `PROTECTED` or `VALIDATION_FAILED` | Check statuses and file diagnostics. Report changes outside the authorized scope. |
| `CHECK_SAVED` | Inspect affected files and glossary links before proceeding. |

Batch tokens and unsaved candidate examples live only in the current MCP
process. Saved examples can be recovered from QA records. Reviewers see
the first 12 rendered cases per dynamic entry, up to 300 characters each.
The service replays all saved cases on every review round.

## Runtime and maintenance

[server.mjs](server.mjs) resolves the workspace two levels above its
directory and exchanges MCP messages over standard input and output.
Native adapters load `translator.md` or embed the instructions in the main
agent. Generic clients can request `--instructions` during initialization.
Choose one method to avoid duplicate instructions.

[profiles.mjs](profiles.mjs) selects [tool descriptions](profiles/) with
`--profile=<client>`. Standalone installations select the only bundled profile
by default. Source checkouts default to Codex. Legacy `--compact` selects
generic MCP and `--compact --antigravity` selects the desktop adapter.
[schema.mjs](schema.mjs) defines argument validation and read/write hints.
[service.mjs](service.mjs) implements the shared operations.

Use Node.js 22.14 or later. The Codex launcher can reuse the client runtime.
The [CLIFF parser](vendor/cliff-core/README.md) ships alongside
`vendor/dependencies.mjs` and [third-party notices](vendor/THIRD-PARTY-NOTICES.txt).

Only dependency maintenance requires npm. In a source checkout, run
`npm ci --ignore-scripts` in `.codex/tools/`, then `npm run build:deps` to
regenerate dependencies and notices from `third-party.mjs`. Run
`node --test "test/*.test.mjs"` there before distributing the installer.
