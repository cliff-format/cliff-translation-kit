# CLIFF Translation Kit for Codex

Open the workspace folder that contains `.codex/` and `projects/`. This
adapter includes the configuration, prompts, tools and parser. You can use
it without installing npm packages or changing your global Codex settings.

## Start a translation

1. Sign in to a Codex client that supports local MCP servers. The workspace
   selects GPT-6 Luna with low reasoning for the coordinator, translator
   and reviewer. Check that your account has access to the model.
2. Verify that the workspace contains [config.toml](config.toml) under
   `.codex/`. Your file manager might hide directories that start with a dot.
3. Put a copy of your resources in `projects/demo/`. Preserve the directory
   structure, glossaries and hidden `.translation/` records of existing projects.
4. Open the workspace root in Codex or run `codex` there. Review the project
   configuration before trusting the directory. Start a fresh conversation
   after installing, moving or reconfiguring the workspace.

Start with a read-only request.

> Use CLIFF scan to inventory projects/demo. Group pending entries, held
> entries and file errors by target language. Do not write any files.

Check the scope and approve the required tools before requesting changes.

> Translate the CLIFF files in projects/demo into their declared target
> languages. Preserve reviewed entries and explicit empty values. Save and
> validate each batch. Report results and unresolved items by language.

## How Codex assigns work

The main session and specialists share [session.md](session.md). Discovering
`cliff.scan` loads the [coordination instructions](translator.md). The main
session submits file paths through `apply`, starts a fresh agent of the
requested `agent_type` for each ticket and tracks progress with `checkpoint`.

Codex loads [cliff-translator](agents/cliff-translator.toml) and
[cliff-reviewer](agents/cliff-reviewer.toml) from the trusted project.
The coordinator passes the ticket UUID and authorized scope. Each specialist
searches for `assignment checkpoint` with a result limit of one and retrieves
its criteria, data and response format. Only the specialist can submit its
translation or review.

The `assignment` service exposes only `checkpoint`, with `ticket`, `offset`
and `answer`. The server checks the session, parent and claiming threads,
and assignment scope using Codex thread metadata. Project role definitions
cannot restrict every tool or role exposed by the host.

The [model catalog](catalog.json) enables V1 subagents and
`deferred_mcp_resource_tools`. With tool search, the coordinator discovers
`spawn_agent`, `wait_agent` and `close_agent` on demand. Web search and
model queries can still be available directly. If a role or native dispatch
is unavailable, [configure sampling or a command](tools/README.md#specialist-channels).
Specialist calls and CLI sessions can consume account credits.

## Troubleshooting

- **Missing tools**. Check that the workspace root is trusted and local
  MCP is allowed. See [project configuration](https://developers.openai.com/codex/config-basic/)
  and [MCP settings](https://developers.openai.com/codex/mcp/).
- **Noninteractive runs**. For a trusted folder outside Git, `codex exec`
  can use `--skip-git-repo-check`. This skips only the Git check. Allow
  `apply` and `checkpoint` for dispatch, writes and verification. If approval
  is missing, leave the work unverified and [resume after reconnecting](tools/README.md#verification-and-recovery).
- **Runtime errors**. The [launcher](runtime/README.md) looks for a compatible
  Codex runtime or Node.js 22.14 or later. If neither is available,
  [install Node.js](https://nodejs.org/) and restart Codex.
- **Unexpected tool behavior**. Consult the [tool reference](tools/README.md),
  [Codex tool descriptions](tools/profiles/codex.json), [argument schema](tools/schema.mjs)
  and [coordinator](tools/coordinator.mjs).

## Move or back up the workspace

Copy the entire `.codex/` directory into a new empty workspace to move just
the adapter. Include `projects/` and its hidden files to keep translations,
glossaries and progress. Sign in and review workspace trust on the new
machine. Start a new chat and ask Codex to resume from saved progress.

When moving to macOS or Linux, use an archive that preserves LF line
endings and the executable bit on `.codex/runtime/launch`. If a trusted copy
lost only the executable bit, run this command from the workspace root.

```sh
chmod +x .codex/runtime/launch
```
