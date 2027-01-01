# Contributing to CLIFF Translation Kit

Start a short-lived branch from `dev` and target `dev` with your pull request.
Follow the [branch and release conventions](docs/version-control.md). Use an
English Conventional Commit title, describe the user-visible effect and
record changes under **Unreleased** in [CHANGELOG.md](CHANGELOG.md).

## Find the source

The checkout doubles as a translation workspace. Keep private work under
`projects/` and use synthetic data for [samples](samples/) and tests.

| Change | Source |
| --- | --- |
| Scheduling and specialist handoffs | [Core workflow](.codex/prompts/core.md), [protocol](.codex/prompts/protocol.md) and [standards](.codex/tools/standards.mjs) |
| Tool behavior | [Schema](.codex/tools/schema.mjs), [coordinator](.codex/tools/coordinator.mjs), [review](.codex/tools/review.mjs) and [file service](.codex/tools/service.mjs) |
| Client integration | [Prompts](.codex/prompts/), [tool profiles](.codex/tools/profiles/) and the adapter manifest in [the source installer](cliff-translation-kit.mjs) |
| Regression coverage | [Offline tests](.codex/tools/test/) |

All source adapters share [.codex/tools/server.mjs](.codex/tools/server.mjs).
The installer packages the selected profiles and rewrites launch paths for
standalone workspaces. The source `.agents/` directory targets Antigravity
CLI. The installer generates the desktop and generic MCP configurations.

## Build and test

Use Node.js 22.14 or later from the repository root. The offline suite uses
vendored dependencies and synthetic projects. It needs no account or npm install.

```sh
node cliff-translation-kit.mjs sync
node cliff-translation-kit.mjs build build/cliff-translation-kit.mjs
```

Sync regenerates client `translator.md` files, the Copilot coordinator in
`.github/agents/` and the Grok rule in `.cursor/rules/`. Edit the source
prompts first. The build requires a new output path. Choose another filename
if it already exists.

Inspect the generated files for credentials and unexpected project data.
When packaged inputs change, update [the portable installer](dist/cliff-translation-kit.mjs)
with the reviewed build. Run the full suite and check the diff.

```sh
node --test ".codex/tools/test/*.test.mjs"
git diff --check
```

[CI](.github/workflows/ci.yml) runs the tests on Linux and Windows, then
checks that syncing leaves the checkout clean. The tests compare the
distributed installer code and decompressed files with a fresh build.

For a new adapter, cover fresh installation, conflicts, relocation, permissions,
tool discovery and recovery. Smoke-test the portable file in a new workspace.

```sh
node build/cliff-translation-kit.mjs install dsh ../translation
node build/cliff-translation-kit.mjs check dsh ../translation
```

## Optional client tests

These tests use locally installed clients and mock models. Run the relevant
command when changing an integration.

| Client on PATH | Command |
| --- | --- |
| Copilot and Grok | `node --test .codex/tools/test/hosts.integration.mjs` |
| OpenCode | `node --test .codex/tools/test/reviewers.integration.mjs` |
| DeepSeek DSH | `node --test .codex/tools/test/dsh.integration.mjs` |

For OpenCode desktop, set `OPENCODE_TEST_ENTRY` to the absolute path of
`opencode-cli.exe` and pass `--test-name-pattern=opencode` after `--test`.
Include the commands and results in your pull request. Report sensitive
findings through the [security process](SECURITY.md).
