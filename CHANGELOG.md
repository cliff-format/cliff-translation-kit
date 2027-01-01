# Changelog

## Unreleased

### Fixed

- Ship English MCP tool documentation with every adapter and English
  workspace and runtime guides with Codex.
- Recognize Codex desktop project chats created by the app tool as native
  coordinators when the thread metadata confirms a session root.

### Added

- Add English setup and translation guides, contribution and security
  guidelines, and offline CI checks for tests and generated files.
- Share translation and independent review criteria across specialist channels.
  Preserve unresolved items and report their IDs while reviewing other work.
  Carry original context across page boundaries and collect audit findings.

- Limit the main session to coordination. Dispatch translation, revision and
  independent review to separate specialists. Schedule by locale, shared
  dependencies and page size with bounded concurrency.
- Support native assignments in Codex, DSH and OpenCode. Use MCP sampling
  or isolated CLI processes when native dispatch is unavailable.
- Replace direct MCP `apply.changes` and `checkpoint.verify` with `apply.tasks`.
  Use `checkpoint.run` to poll native Codex jobs. Reopen and verify saved
  work automatically. Use `apply.audit` for language checks without writes.
- Protect Markdown and MDX span whitespace, flag fragment links for preview
  and highlight repeated names that may carry wordplay.

- Include the MIT license in the repository, the single-file installer and
  each installed tool directory.
- Support GitHub Copilot in VS Code and the CLI, and Grok Build in the
  Agents Window and Terminal UI. Each installation covers both interfaces.
- Test both CLIs against a local model stub and verify the native workspace
  configurations, tool restrictions and translation workflows.
- Provide native translation workspaces for Codex, Antigravity App and CLI,
  DeepSeek DSH and OpenCode, plus a generic MCP adapter.
- Share translation standards across clients and tailor tool descriptions
  and calling instructions to each client.
- Support batch translation, glossary maintenance, message previews,
  validation and progress notes for CLIFF, Markdown and MDX projects.
- Bundle a portable installer with local checks and support for relocating
  Antigravity desktop workspaces.
- Select multiple adapters in a terminal, choose a shared workspace and
  automatically verify each installation over local MCP.

### Changed

- Show the full path to the default `cliff-translate` workspace in the
  user's home directory, regardless of where the installer runs.
- Use English for the installer wizard, command help, diagnostics and
  client launch instructions.
- Require context evidence for Copilot review of repeated text with distinct uses. Isolate source readings by scene when translations coincide and allow correction of incomplete ticket submissions.

- Scope coordinator and specialist instructions by role. Discover tools on demand where supported. Keep the seven MCP operations and independent review.
- Preload scan for Antigravity coordinators and checkpoint for workers. Request deferred loading for the Copilot coordinator and search by exact operation in Grok Terminal UI.

- Keep Copilot's MCP configuration in `.github/mcp.json`. Report any root
  `.mcp.json` that would take precedence and leave it untouched.
- Keep the OpenCode configuration and its prompt together in `.opencode/`
  in both the source tree and portable workspaces.
