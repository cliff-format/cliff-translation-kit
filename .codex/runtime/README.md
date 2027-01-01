# Node.js launcher

The Codex adapter needs **Node.js 22.14 or later**. It includes the launcher
and tool dependencies. The launcher checks local runtimes on each start
without installing software or changing system environment variables.

## Runtime search order

1. Check `CODEX_MCP_NODE_PATH` supplied by Codex through the
   [MCP environment configuration](https://developers.openai.com/codex/mcp/).
   You can keep the Node REPL, shell and browser tools disabled.
2. If that runtime is missing or incompatible, try other Codex runtime
   locations and local caches. Available locations depend on the client.
3. Look for Node.js on the system `PATH`. This also works with a standalone
   Codex CLI installation.

Windows uses [launch.cmd](launch.cmd). macOS and Linux use [launch](launch)
with `/bin/sh`. Both launchers run [check.cjs](check.cjs) to verify the
version before starting [server.mjs](../tools/server.mjs). Standard input
and output carry MCP messages.

## Troubleshooting

- **No compatible runtime**. Install a supported [Node.js LTS release](https://nodejs.org/).
  Run `node --version` in a new terminal, quit Codex completely, then reopen
  the workspace and start a new conversation.
- **Windows desktop runtime fails to start**. The launcher tries the
  remaining candidates, including a system Node.js installation.
- **Permission denied on macOS or Linux**. Extract the original archive
  to a local directory that allows execution. If a trusted copy lost its
  executable bit, run `chmod +x .codex/runtime/launch` from the workspace root.
