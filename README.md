<h1 align="center">CLIFF Translation Kit</h1>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/cliff-wordmark-dark.svg">
    <img alt="CLIFF — the Contextual Localization Integrated File Format"
         src="docs/assets/cliff-wordmark-light.svg"
         width="420">
  </picture>
</p>

<p align="center">
  <a href=".github/workflows/ci.yml"><img alt="CI" src="https://github.com/cliff-format/cliff-translation-kit/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://github.com/cliff-format/cliff"><img alt="CLIFF 1.2" src="https://img.shields.io/badge/CLIFF-1.2-2ea043"></a>
  <a href=".codex/tools/package.json"><img alt="Node.js 22.14 or later" src="https://img.shields.io/badge/Node.js-22.14%2B-417e38"></a>
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-2ea043"></a>
</p>

**CLIFF Translation Kit** lets you translate [CLIFF](https://github.com/cliff-format/cliff)
resources, Markdown and MDX in your AI client. A translator drafts the text
and a separate reviewer checks it against the source. A local MCP server
protects reviewed entries, writes changes and validates the saved files.

## Quick start

Download [cliff-translation-kit.mjs](dist/cliff-translation-kit.mjs) from
`dist/`. This single file includes the adapters and their dependencies.
You need [Node.js](https://nodejs.org/) 22.14 or later and a signed-in AI
client with a model that supports tool calls.

Run the installer from the download directory on Windows, macOS or Linux.

```sh
node cliff-translation-kit.mjs
```

1. Use the arrow keys and Space to select clients. Press Enter to continue.
2. The installer shows the full path to `cliff-translate` in your home
   directory. Press Enter to accept it or enter a custom path. The installer
   checks each local service without calling a model.
3. In the workspace, create `projects/demo/` and copy
   [the sample file](samples/ui.en-US.cliff) into it.
4. Open the workspace root in your [client](docs/clients.md) and start a new
   conversation. Review the project configuration before granting access.

> Use scan to list the files in projects/demo. Report the target languages
> and entry counts by status. Do not write any files.

The sample includes a reviewed label and a message with a placeholder.
Try a read-only review before translating your own files.

> Review the English in projects/demo against the Chinese source. Check
> the button labels and the {$name} placeholder. Report issues without editing.

Model calls can use account credits and send text to your provider.
See [Security](SECURITY.md) before working with private material.

## Choose a client

| Client | Installer argument | Launch from the workspace |
| --- | --- | --- |
| [Codex](docs/clients.md#codex) | `codex` | Open the folder in Codex or run `codex` |
| [Antigravity desktop](docs/clients.md#antigravity-desktop) | `antigravity-app` | Select **cliff-translator** as the main agent |
| [Antigravity CLI](docs/clients.md#antigravity-cli) | `antigravity` | [Start with the project settings](docs/clients.md#antigravity-cli) |
| [DeepSeek DSH](docs/clients.md#deepseek-dsh) | `dsh` | `dsh web --patch .dsh/cliff.yml` |
| [OpenCode](docs/clients.md#opencode) | `opencode` | `opencode --agent cliff` |
| [GitHub Copilot](docs/clients.md#github-copilot) | `copilot` | Select **cliff-translator** in VS Code or use Copilot CLI |
| [Grok Build](docs/clients.md#grok-build) | `grok` | Open the Agents Window or run `node .grok/launch.mjs` |
| [Other MCP clients](docs/clients.md#other-mcp-clients) | `mcp` | Import the generated stdio configuration |

## Guides

- [Install, check or move a workspace](docs/clients.md) and troubleshoot tool discovery.
- [Translate and review a project](docs/workflow.md), share terminology and resume interrupted work.
- [Contribute](CONTRIBUTING.md), run offline tests and rebuild the installer.
- [Read the changelog](CHANGELOG.md) for release notes.

## License

[MIT](LICENSE). The installer includes the [CLIFF core license](.codex/tools/vendor/cliff-core/LICENSE)
and [third-party notices](.codex/tools/vendor/THIRD-PARTY-NOTICES.txt).
