import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {homedir} from 'node:os';
import {delimiter, join} from 'node:path';
import {fileURLToPath} from 'node:url';

// Use the native system prompt once, even when desktop rules are installed.
const args = ['--system-prompt-file', '.grok/translator.md', '--tools', 'web_search,web_fetch',
  '--no-subagents', '--no-memory'];
const cwd = fileURLToPath(new URL('../', import.meta.url));
const env = {...process.env, GROK_CURSOR_RULES_ENABLED:'0', GROK_CURSOR_MCPS_ENABLED:'0'};
// The CLI has a native guard. Skip duplicate desktop hooks only if there are no personal ones.
if (!existsSync(join(homedir(), '.cursor/hooks.json'))) env.GROK_CURSOR_HOOKS_ENABLED ??= '0';
const options = {cwd, stdio:'inherit', env};
args.push(...process.argv.slice(2));
let result = spawnSync('grok', args, options);
if (process.platform === 'win32' && result.error?.code === 'ENOENT') {
  // npm on Windows may provide only a .cmd shim. Pass arguments directly to its Node entry.
  const bin = process.env.PATH.split(delimiter).find(dir => dir && existsSync(join(dir, 'grok.cmd')));
  if (bin) {
    const entry = join(bin, 'node_modules/@xai-official/grok/bin/grok');
    if (existsSync(entry)) result = spawnSync(process.execPath, [entry, ...args], options);
  }
}
if (result.error) {
  console.error('无法启动 grok，请检查 Grok Build CLI 和 PATH。', result.error.message);
}
process.exitCode = result.status ?? 1;
