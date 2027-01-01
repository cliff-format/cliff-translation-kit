# Changelog

## Unreleased

## [1.3.0](https://github.com/cliff-format/cliff-translation-kit/releases/tag/v1.3.0) — 2027-01-01

CLIFF Translation Kit brings translation and independent review to your AI client. This first public release includes a single-file installer for Windows, macOS, and Linux.

### New Features

- Translate CLIFF resources, Markdown, and MDX together. Reuse reviewed interface labels and glossary terms in documentation while preserving code, links, and components.
- Install one or more adapters for Codex, Antigravity desktop or CLI, DeepSeek DSH, OpenCode, GitHub Copilot, Grok Build, and other local MCP clients. Share project files and progress across clients.
- Assign drafting and revision to translators and send saved work to independent reviewers. Group tasks by language and shared dependencies. Keep unresolved items open for human review.
- Protect reviewed entries and explicit empty targets. Check placeholders, render MF1 and MF2 samples, and flag text that exceeds display limits.
- Preview a batch without calling a model, run a read-only audit, or resume an interrupted review from local progress records.

### Other Changes

- Include English setup guides, tool references, the MIT license, and third-party notices in the portable distribution.
- Verify each selected adapter locally with a read-only scan and checks for all seven MCP tools. Setup makes no model calls.

### Getting Started

1. Download `cliff-translation-kit.mjs` from **Assets**. Install Node.js 22.14 or later and sign in to a supported AI client. No npm install is required.
2. Run `node cliff-translation-kit.mjs` from the download directory. Select your clients and accept the default `cliff-translate` folder in your home directory or choose another workspace.
3. Copy your files into `projects/`, open the workspace root in your client, and ask it to scan the project before authorizing edits.

### For Developers

- Use `apply.tasks` to schedule work and `checkpoint` to track native assignments. Clients can use native agents, MCP sampling, or independent commands depending on their capabilities.
- Run `node --test ".codex/tools/test/*.test.mjs"` from the repository root. The offline suite checks client integrations and compares the packaged installer with a fresh build.
