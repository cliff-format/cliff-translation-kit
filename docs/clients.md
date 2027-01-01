# Set up a translation workspace

[Download the installer](../dist/cliff-translation-kit.mjs). Run the commands
below from its directory. From a source checkout, use the root script.

## Install and verify

Run `node cliff-translation-kit.mjs` for the interactive menu. Use Space or
number keys to toggle clients. In a plain terminal, enter names separated
by spaces or commas. The installer displays the full path to `cliff-translate`
in your home directory. Typical defaults are `C:\Users\Alex\cliff-translate`
on Windows, `/Users/alex/cliff-translate` on macOS and
`/home/alex/cliff-translate` on Linux. Press Enter to accept the path,
Tab to complete a custom path, `b` to go back or `q` to cancel.

For scripts, install one adapter at a time. The examples below explicitly
use `./translation` relative to the current directory. Replace `codex` with any
[installer argument](../README.md#choose-a-client).

```sh
node cliff-translation-kit.mjs install codex ./translation
node cliff-translation-kit.mjs check codex ./translation
```

If you omit the path on the command line, the installer uses the current
directory. It creates missing `projects/` and adapter directories and leaves
global settings alone. It stops on an existing adapter directory. Both
Antigravity variants use `.agents/`, so choose one per workspace.

The check starts the local service, verifies its instructions and seven
tools, and reads the first page of `projects/`. It runs without a model.
To verify client access, open the **workspace root** and ask for a read-only
scan in a new conversation. Check the active model and reasoning settings.
Saved preferences can override project defaults.

## Codex

Open the workspace in Codex or run `codex` there. Inspect `.codex/config.toml`
before trusting the project. The preset selects GPT-6 Luna with low reasoning.
The coordinator discovers tools by name and assigns work to the translator
and reviewer. If either role is missing, check the
[specialist channels](workflow.md#specialist-channels).

## Antigravity desktop

Install `antigravity-app`. Open the workspace as a local project and choose
**cliff-translator** as the main agent in the model menu. Select Gemini
Hydrogen Low and try the following request.

> Use only cliff_tools/scan on projects/demo. List filenames and pending,
> held and reviewed counts. Do not write files.

The installer embeds local launch paths in `.agents/agents/cliff-translator.md`.
Only `scan` loads eagerly for the main agent. If discovery is still in
progress, `cliff-coordinator` can retry the request with the same scope.
Check approvals for the main service and each specialist separately.
After an upgrade, quit the app fully and start a fresh chat. Look for
`nativeDispatch: true` in `validate`. The channel fields describe fallbacks.

After moving the workspace or changing Node.js, refresh the launch paths.

```sh
node cliff-translation-kit.mjs rebind antigravity-app ./translation
node cliff-translation-kit.mjs check antigravity-app ./translation
```

For custom declarations, inspect `config antigravity-app ./translation` and
merge changes manually. Rebinding leaves prompts and service code in place.

## Antigravity CLI

Install `antigravity` and run the following command in the workspace.

```sh
agy --agent cliff-translator --model gemini-4-hydrogen-low --settings .agents/cli-settings.json
```

Use `/mcp` to check the plugin. The settings restrict shell and direct file
access. Configure sampling or a command for translation and review.

## DeepSeek DSH

The `dsh` patch selects `deepseek-flash` with low reasoning. Pass the patch
on each launch. In the web interface, select **CLIFF Translation Kit**.
For a one-off request, place the patch before the task.

```sh
dsh web --patch .dsh/cliff.yml
dsh headless --patch .dsh/cliff.yml "Use scan to inventory projects/demo without writing files"
```

## OpenCode

Run `opencode --agent cliff`. Check `opencode plugin list` for `cliff.translation`
and `opencode mcp list` for a connected `cliff` service. The plugin creates
separate specialist sessions that inherit the active model and reasoning
level. Check that `validate` reports `native` for both `translationChannel`
and `reviewChannel`. If the previous service is still running after an
upgrade, wait for active tasks to finish and run `opencode service restart`.

## GitHub Copilot

In VS Code, select **cliff-translator** in a new Copilot chat. Review
`.github/mcp.json` and use **Chat: Manage Tool Approval** to inspect `cliff`,
`cliff_draft` and `cliff_reviewer`. Approving the entire main service also
allows tools that write files. Start with a single read-only scan.

VS Code uses `apply(native:true)` and `task` to dispatch each ticket to
`cliff-draft` or `cliff-reviewer`. The coordinator follows `checkpoint(run)`
until `done`. Check the final `reviewChannel` for `native`. If sampling fails,
check whether the agent received `task` and requested native dispatch.

For Copilot CLI, run the following command from the workspace.

```sh
copilot --agent cliff-translator --disable-builtin-mcps --excluded-tools=skill,sql,task --deny-tool=write --deny-tool=shell
```

The CLI uses sampling or a separate command. CLIFF tools can still write
translations. If `cliff-scan` is missing, run `copilot mcp get cliff` and
verify the configuration source and workspace trust.

## Grok Build

Keep both `.cursor/` and `.grok/`. In the Agents Window, check the installed
MCP plugins for `cliff`. Enable the source from this project's
`.cursor/mcp.json` and confirm that seven tools are available. Start a new
chat and request a scan. If `check grok` succeeds but the client reports
`server_not_found`, check the project source separately from hook approvals.

For the terminal, run `node .grok/launch.mjs`. The launcher loads
`.grok/translator.md` and disables duplicate Cursor configuration in the
child process. Check `/hooks`, `grok inspect` and `grok mcp doctor cliff`.

## Other MCP clients

For a client that supports local stdio servers, generate a configuration.

```sh
node cliff-translation-kit.mjs install mcp ./translation
node cliff-translation-kit.mjs config mcp ./translation
```

Merge the `cliff` entry into the client's project settings. Preserve the
command and arguments. If the client ignores MCP initialization instructions,
load `.cliff/translator.md` directly and remove `--instructions`. Configure
[specialist channels](workflow.md#specialist-channels) before translating.
Regenerate the configuration after moving the folder or changing Node.js.

## Move or upgrade

For an upgrade, install into a fresh directory and copy `projects/` with
its hidden progress files. For a move, also copy all hidden adapter
directories. When moving Codex from Windows to Unix, restore execute
permission with `chmod +x .codex/runtime/launch` if needed. Check that the
client can find Node.js, repeat the local check and start a new session.
