#!/usr/bin/env node
import {existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {basename, dirname, join, resolve, sep} from 'node:path';
import {createInterface, emitKeypressEvents, moveCursor, clearScreenDown, cursorTo} from 'node:readline';
import {isDeepStrictEqual} from 'node:util';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {gzipSync, gunzipSync} from 'node:zlib';

// The single-file distribution embeds only the files named below.
const archive = '';
const entry = fileURLToPath(import.meta.url);
const source = dirname(entry);
const product = 'CLIFF Translation Kit';
const adapters = {
  codex: {
    label: 'Codex', dir: '.codex', start: 'codex',
    files: ['config.toml', 'catalog.json', 'session.md', 'README.md', 'agents/cliff-translator.toml','agents/cliff-reviewer.toml','runtime/check.cjs',
      'runtime/launch', 'runtime/launch.cmd', 'runtime/README.md']
  },
  'antigravity-app': {
    label: 'Antigravity App', dir: '.agents', start: 'Open the workspace in Antigravity App. Select cliff-translator as the main agent and Gemini Hydrogen Low as the model.',
    files: ['agents/cliff-translator.md']
  },
  antigravity: {
    label: 'Antigravity CLI', dir: '.agents', start: 'agy --agent cliff-translator --model gemini-4-hydrogen-low --settings .agents/cli-settings.json',
    files: ['plugins/cliff/plugin.json', 'plugins/cliff/mcp_config.json',
      'agents/cliff-translator.md', 'rules/cliff.md', 'cli-settings.json']
  },
  dsh: {label: 'DeepSeek DSH', dir: '.dsh', start: 'dsh web --patch .dsh/cliff.yml', files: ['cliff.yml','reviewer.cjs']},
  opencode: {label: 'OpenCode', dir: '.opencode', start: 'opencode --agent cliff (desktop: select Cliff). After reinstalling, run opencode plugin list to verify cliff.translation. If the old version is still active, wait for sessions to finish and run opencode service restart.', files: ['opencode.json', 'plugins/cliff.js'], tools: 'mcp'},
  mcp: {label: 'Generic MCP', dir: '.cliff', files: []},
  copilot: {
    label: 'GitHub Copilot', dir: '.github', files: [],
    start: 'Select Copilot → cliff-translator in VS Code or run copilot --agent cliff-translator --disable-builtin-mcps --excluded-tools=skill,sql,task --deny-tool=write --deny-tool=shell',
    serverFile: '.github/mcp.json',
    nativePrompt: '.github/agents/cliff-translator.agent.md',
    header: [
      'name: cliff-translator',
      'description: Translate and review CLIFF, Markdown and MDX with CLIFF Translation Kit.',
      'disable-model-invocation: true',
      'tools: ["cliff/*", "web", "task"]',
      'strict-tools-list: true',
      'deferred-tool-loading: true'
    ]
  },
  grok: {
    label: 'Grok Build', dir: '.grok', files: ['config.toml', 'launch.mjs', 'guard.mjs'],
    start: 'Open the workspace in the Grok Build Agents Window or run node .grok/launch.mjs',
    extra: '.cursor', serverFile: '.cursor/mcp.json', nativePrompt: '.cursor/rules/cliff.mdc',
    // Activate workspace-wide guards only in dedicated translation installations.
    configs: {
      '.cursor/agents/cliff-draft.md':'.cursor/agents/cliff-draft.md',
      '.cursor/agents/cliff-reviewer.md':'.cursor/agents/cliff-reviewer.md',
      '.cursor/hooks.json':'.cursor/hooks/hooks.json',
      '.grok/hooks/cliff.json':'.grok/templates/hooks.json'
    },
    header: ['alwaysApply: true']
  }
};
for (const [key, adapter] of Object.entries(adapters)) adapter.key = key;
for (const key of ['opencode', 'mcp', 'copilot', 'grok']) {
  adapters[key].modelHint = 'Choose a model that supports tool calls. Set reasoning to Low or the lowest available level above Off.';
}
const desktop = adapters['antigravity-app'];
const grokSetup = 'In Grok Build desktop, open Customize → Manage installed plugins → MCP → cliff. Enable the project source from .cursor/mcp.json and confirm that the server is connected with 7 tools enabled. Run a read-only scan of projects, review the project hooks before trusting them, then start a new chat to translate.';
const copilotSetup = 'VS Code manages tool approvals. Start with a read-only scan of projects. For ongoing translation, review .github/mcp.json and open Chat: Manage Tool Approval. For the current workspace or session, approve the required cliff read/write tools and the checkpoint tools for cliff_draft and cliff_reviewer.';
const desktopScan = 'After reinstalling, quit and restart Antigravity. Start a new chat and request a read-only scan. Verify cliff_tools/scan and the directory before approving.';
const runtime = [
  'README.md', 'batches.mjs', 'checks.mjs', 'cliff.mjs', 'coordinator.mjs', 'tickets.mjs', 'documents.mjs', 'errors.mjs', 'files.mjs',
  'glossary.mjs', 'messages.mjs', 'native.cjs', 'profiles.mjs', 'qa.mjs', 'review.mjs', 'schema.mjs', 'server.mjs', 'service.mjs', 'standards.mjs',
  'vendor/dependencies.mjs', 'vendor/THIRD-PARTY-NOTICES.txt', 'vendor/cliff-core/index.js',
  'vendor/cliff-core/LICENSE', 'vendor/cliff-core/README.md'
];
const input = (adapter, file) => adapter.dir + '/' + file;
const locations = adapter => [adapter.dir, adapter.extra].filter(Boolean);
const embedded = archive && JSON.parse(gunzipSync(Buffer.from(archive, 'base64')));
const promptFor = embedded ? name => embedded.prompts[name] : (await import('./.codex/tools/profiles.mjs')).promptFor;
const profileFile = name => 'profiles/' + name + '.json';

function read(file) {
  if (embedded) return embedded[file];
  const path = join(source, file);
  if (!lstatSync(path).isFile()) throw new Error('Expected a regular file: ' + path);
  return readFileSync(path, 'utf8');
}

function promptFiles(adapter) {
  const prompt = promptFor(adapter.key);
  const files = new Map([[input(adapter, 'translator.md'), prompt]]);
  if (adapter.nativePrompt) {
    files.set(adapter.nativePrompt, ['---', ...adapter.header, '---', '', prompt].join('\n'));
  }
  if (adapter === adapters.copilot) {
    for (const [role,description] of [
      ['cliff-draft','Translate or revise one assigned batch.'],
      ['cliff-reviewer','Independently review one assigned batch.']
    ]) {
      files.set(input(adapter,'agents/'+role+'.agent.md'), [
        '---','name: '+role,'description: '+description,'user-invocable: false',
        'tools: ["'+role.replace('-','_')+'/checkpoint"]','strict-tools-list: true','deferred-tool-loading: false','---','',
        'Use the task prompt as ticket. Claim with {"ticket":"…"} alone. Join fragments verbatim via offset=next until null. Follow the assignment. Submit the same ticket with answer as serialized JSON. Correct rejected submissions on that ticket. Return submission status.',''
      ].join('\n'));
    }
  }
  return files;
}

// Native clients read static Markdown. Only refresh the source workspace's known targets.
function sync() {
  if (embedded) throw new Error('Run sync from the source checkout.');
  for (const adapter of Object.values(adapters)) {
    const {key} = adapter;
    if (key === 'antigravity-app' || key === 'mcp') continue;
    for (const [file, prompt] of promptFiles(adapter)) {
      const path = join(source, file);
      const stat = lstatSync(path, {throwIfNoEntry:false});
      if (!lstatSync(join(source, file.split('/')[0])).isDirectory() || !lstatSync(dirname(path)).isDirectory() ||
          (stat && (!stat.isFile() || stat.nlink !== 1))) {
        throw new Error('Cannot sync a linked or non-regular file: ' + path);
      }
      if (stat && readFileSync(path, 'utf8') === prompt) continue;
      writeFileSync(path, prompt, {flag:stat ? 'w' : 'wx'});
      console.log(path);
    }
  }
}

async function build(target) {
  if (embedded) throw new Error('Build the installer from the source checkout.');
  const {definitionsFor} = await import('./.codex/tools/schema.mjs');
  const files = runtime.map(file => '.codex/tools/' + file);
  files.push('LICENSE');
  for (const adapter of Object.values(adapters)) {
    definitionsFor(adapter.key);
    files.push('.codex/tools/' + profileFile(adapter.key));
    if (adapter.serverFile) files.push(adapter.serverFile);
    files.push(...Object.values(adapter.configs ?? {}));
    for (const file of adapter.files) files.push(input(adapter, file));
  }
  const data = Object.fromEntries(files.map(file => [file, read(file)]));
  data.prompts = Object.fromEntries(Object.keys(adapters).map(key => [key, promptFor(key)]));
  const payload = gzipSync(JSON.stringify(data), {level:9}).toString('base64');
  const script = read(basename(entry))
    .replace(/^#!.*$/m, line => line + '\n/*!\n' + data.LICENSE.trimEnd() + '\n*/')
    .replace(/^const archive = '';$/m, "const archive = '" + payload + "';");
  mkdirSync(dirname(target), {recursive:true});
  writeFileSync(target, script, {flag:'wx', mode:0o755});
  console.log(target);
}

const desktopTools = ['scan','read_batch','apply','validate','render','checkpoint','glossary'];

function desktopServer(command, path, legacy = false, eager = 'scan', native = true) {
  const flags = legacy ? ['--compact','--antigravity'] : ['--profile=antigravity-app'];
  const server = {command, args:['--no-global-search-paths', path, ...flags]};
  if (native && !legacy) server.args.push('--native-dispatch=1');
  // Keep scan available for cold starts. Recognize older all-eager declarations on rebind.
  if (eager) server.tools = Object.fromEntries((eager === true ? desktopTools : [eager]).map(name => [name,{eager:true}]));
  return server;
}

const desktopCoordinator='cliff-coordinator';
const coldStart='If scan is absent, invoke_subagent cliff-coordinator once in the same workspace with the original request and authorization. Wait for its final report.';
const desktopWorkers=['cliff-draft','cliff-reviewer'];
const desktopAgents=[desktopCoordinator,...desktopWorkers];
function declaration(server,role) {
  if(role && role!==desktopCoordinator) return 'mcpServers: '+JSON.stringify([{name:role.replace('-','_'),command:server.command,
    args:[...server.args,'--worker='+role],tools:{checkpoint:{eager:true}}}]);
  return 'mcpServers: ' + JSON.stringify([{name:'cliff_tools', ...server}]);
}

function workerFile(server,role) {
  const purpose=role==='cliff-draft'?'Translate or revise the assigned items':'Independently review saved translations';
  return ['---','name: '+role,'description: '+purpose+' for one CLIFF ticket.',
    'mainAgent: false','subagent: true','model: inherit','excludeDefaultComponents: true',
    'inheritCustomizations: false','inheritMcp: false','commandExecutionPolicy: "off"','tools: []',
    declaration(server,role),'---','',purpose+'. Use '+role.replace('-','_')+'/checkpoint. If unavailable, report LOADING.',
    'Claim with ticket alone. Join fragments verbatim via offset=next until null. Follow the returned instructions. Submit the same ticket and answer as one serialized JSON object string. Return only submission status.',''].join('\n');
}

function config(folder, adapter) {
  const path = join(folder, adapter.dir, adapter.tools ?? 'tools', 'server.mjs');
  if (!existsSync(path)) throw new Error('CLIFF service not found: ' + path);
  const legacy = !existsSync(join(dirname(path), 'profiles.mjs'));
  if (!legacy && !existsSync(join(dirname(path), profileFile(adapter.key)))) {
    throw new Error('Missing tool descriptions for ' + adapter.key + '. Check the selected client.');
  }
  if (adapter === desktop) return {mcpServers:{cliff_tools:desktopServer(process.execPath, path, legacy)}};
  const flag = legacy ? '--compact' : '--profile=' + adapter.key;
  return {mcpServers:{cliff:{command:process.execPath, args:['--no-global-search-paths', path, flag, '--instructions']}}};
}

function desktopAgent(folder,role) {
  const dir = join(folder, desktop.dir);
  const path = join(dir, 'agents', (role??'cliff-translator')+'.md');
  const stat = lstatSync(path);
  if (!lstatSync(dir).isDirectory() || !lstatSync(dirname(path)).isDirectory() || !stat.isFile() || stat.nlink !== 1) {
    throw new Error('Expected a regular .agents/agents directory and an unlinked agent file.');
  }
  const text = readFileSync(path, 'utf8');
  const frontmatter = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/)?.[1];
  const lines = frontmatter?.match(/^mcpServers: .*$/gm) ?? [];
  const line = lines.length === 1 ? lines[0] : '';
  let servers;
  try {
    servers = JSON.parse(line.slice('mcpServers: '.length));
  } catch {
    throw new Error('No installer-generated MCP declaration found. Nothing was overwritten.');
  }
  const {command, args} = servers?.[0] ?? {};
  if (typeof command !== 'string' || typeof args?.[1] !== 'string' ||
      !args[1].replaceAll('\\', '/').endsWith('/.agents/tools/server.mjs') ||
      ![false,true].some(legacy => [false,true,'scan'].some(eager =>
        [false,true].some(native => line === declaration(desktopServer(command, args[1], legacy, eager, native),role))))) {
    throw new Error('Custom agent MCP configuration detected. Nothing was overwritten. Run config antigravity-app to inspect the current paths.');
  }
  return {path, text, line};
}

// Replace only the generated declaration. Preserve edits to the rest of the agent.
function rebind(folder) {
  const server=config(folder, desktop).mcpServers.cliff_tools;
  const roles=[undefined,...desktopAgents.filter(role=>existsSync(join(folder,desktop.dir,'agents',role+'.md')))];
  const files=roles.map(role=>({...desktopAgent(folder,role),current:declaration(server,role)}));
  for(const {path,text,line,current} of files) {
    if (line !== current) writeFileSync(path, text.replace(line, () => current));
    console.log(path);
  }
}

// Each client resolves paths from a different location: workspace, plugin, or config file.
function renderConfig(adapter, file, folder, coordinator=false) {
  const text = read(input(adapter, file));
  const server = adapter.dir + '/' + (adapter.tools ?? 'tools') + '/server.mjs';
  switch (file) {
    case 'reviewer.cjs':
      return text.replace('../.codex/tools/native.cjs','./tools/native.cjs');
    case 'plugins/cliff.js':
      return text.replace('../../.codex/tools/native.cjs','../mcp/native.cjs');
    case 'agents/cliff-translator.md': {
      if (adapter !== desktop) return text;
      // Only the entry agent can delegate startup to a fresh coordinator.
      const children=(coordinator ? desktopWorkers : desktopAgents).map(role=>'"'+role+'.md"');
      return text.match(/^---\r?\n[\s\S]*?\r?\n---(?=\r?\n|$)/)[0]
        .replace(/^(plugins|rules): .*\r?\n/gm, '')
        .replace(/^name: .*$/m, 'name: '+(coordinator ? desktopCoordinator : 'cliff-translator'))
        .replace(/^mainAgent: .*$/m, 'mainAgent: '+!coordinator)
        .replace(/^subagent: .*$/m, 'subagent: '+coordinator)
        .replace('tools: [search_web]', 'tools: [search_web, invoke_subagent]\nagents: ['+children.join(', ')+']')
        .replace(/^mcpServers: .*$/m, () => declaration(desktopServer(process.execPath, join(folder, server))))
        + '\n\n' + (coordinator ? '' : coldStart+'\n\n') + promptFor(adapter.key);
    }
    case 'opencode.json':
    case 'cliff.yml':
    case 'config.toml':
      return text.replace('.codex/tools/server.mjs', server);
    case 'plugins/cliff/mcp_config.json':
      return text.replace('../../../.codex/tools/', '../../tools/');
    default:
      return text;
  }
}

function workspaceFiles(adapter, folder) {
  const output = promptFiles(adapter);
  for (const file of adapter.files) output.set(input(adapter, file), renderConfig(adapter, file, folder));
  if(adapter===desktop) {
    const server=desktopServer(process.execPath,join(folder,desktop.dir,'tools/server.mjs'));
    // A fresh coordinator gets the connected server's tools after the initial snapshot.
    output.set(input(adapter,'agents/'+desktopCoordinator+'.md'),
      renderConfig(adapter,'agents/cliff-translator.md',folder,true));
    for(const role of desktopWorkers)output.set(input(adapter,'agents/'+role+'.md'),workerFile(server,role));
  }
  if (adapter.serverFile) {
    output.set(adapter.serverFile, read(adapter.serverFile).replaceAll('.codex/tools/server.mjs', adapter.dir + '/tools/server.mjs'));
  }
  for (const [file, template] of Object.entries(adapter.configs ?? {})) {
    output.set(file, read(template));
  }
  return output;
}

// Copilot skips .github/mcp.json entirely when a root .mcp.json exists.
function checkCopilotConfig(folder) {
  if (lstatSync(join(folder, '.mcp.json'), {throwIfNoEntry:false})) {
    throw new Error('The root .mcp.json overrides .github/mcp.json. Use a separate workspace. Existing settings are unchanged.');
  }
}

// Check the whole selection before creating any directories, including dangling links.
function preflight(folder, selected) {
  const stat = path => lstatSync(path, {throwIfNoEntry:false});
  const root = stat(folder);
  if (root && !root.isDirectory()) throw new Error('Choose a regular workspace directory.');
  const projects = stat(join(folder, 'projects'));
  if (projects && !projects.isDirectory()) throw new Error('The projects path must be a regular directory.');
  if (selected.includes(adapters.copilot)) checkCopilotConfig(folder);
  for (const dir of selected.flatMap(locations)) {
    const dest = join(folder, dir);
    if (stat(dest)) throw new Error('Destination already exists. Nothing was overwritten: ' + dest);
  }
  if (selected.includes(adapters.opencode) && ['opencode.json', 'opencode.jsonc'].some(f => stat(join(folder,f)))) {
    throw new Error('This workspace already has an OpenCode configuration. Choose a separate directory.');
  }
}

function install(folder, adapter) {
  const tools = input(adapter, adapter.tools ?? 'tools');
  const projects = join(folder, 'projects');

  // Resolve the shared source paths once. Installed adapters are independent and relocatable.
  const output = workspaceFiles(adapter, folder);
  const profile = profileFile(adapter.key);
  output.set(tools + '/' + profile, read('.codex/tools/' + profile));
  output.set(tools + '/LICENSE', read('LICENSE'));
  output.set(tools + '/package.json', '{"name":"cliff-translation-kit","private":true,"license":"MIT","type":"module"}\n');
  for (const file of runtime) output.set(tools + '/' + file, read('.codex/tools/' + file));
  mkdirSync(folder, {recursive:true});
  for (const dir of locations(adapter)) mkdirSync(join(folder, dir));
  for (const [file, text] of output) {
    const path = join(folder, file);
    mkdirSync(dirname(path), {recursive:true});
    writeFileSync(path, text, {flag:'wx', mode:file === '.codex/runtime/launch' ? 0o755 : 0o644});
  }
  if (!existsSync(projects)) mkdirSync(projects);
}

function printLaunch(folder, adapter) {
  const {start} = adapter;
  const dest = locations(adapter).map(path => join(folder, path)).join(', ');
  console.log('Installed ' + product + ' in ' + dest);
  if (adapter.modelHint) console.log(adapter.modelHint);
  if (start) console.log('Launch from ' + folder + ':\n' + start);
  else console.log(JSON.stringify(config(folder, adapter), null, 2));
  if (adapter === desktop) console.log(desktopScan);
  if (adapter === adapters.copilot) console.log(copilotSetup);
  if (adapter === adapters.grok) console.log(grokSetup);
}

async function check(folder, adapter) {
  if (adapter === adapters.copilot) checkCopilotConfig(folder);
  const expected = config(folder, adapter);
  let cliff = expected.mcpServers.cliff;
  const prompt = readFileSync(join(folder, adapter.dir, 'translator.md'), 'utf8');
  if (adapter.serverFile) {
    for (const [file, text] of workspaceFiles(adapter, folder)) {
      const actual = readFileSync(join(folder, file), 'utf8');
      const matches = file.endsWith('.json') ? isDeepStrictEqual(JSON.parse(actual), JSON.parse(text)) : actual === text;
      if (!matches) {
        throw new Error('Workspace configuration or translation instructions do not match this installer: ' + file);
      }
    }
    const server = JSON.parse(readFileSync(join(folder, adapter.serverFile), 'utf8')).mcpServers.cliff;
    cliff = {...server, cwd:folder, args:server.args.map(arg => arg.replace('${workspaceFolder}', () => folder))};
  }
  if (adapter === desktop) {
    const {text, line} = desktopAgent(folder);
    cliff = expected.mcpServers.cliff_tools;
    if (line !== declaration(cliff)) {
      throw new Error('The desktop configuration does not match the current paths or tool list. After moving the workspace, run rebind antigravity-app.');
    }
    if (!text.endsWith(prompt)) {
      throw new Error('Desktop translation instructions or MCP server declarations are incomplete.');
    }
    if(!text.includes('invoke_subagent') || !text.includes(coldStart) || !desktopAgents.every(role=>text.includes(role+'.md') &&
        desktopAgent(folder,role).line===declaration(cliff,role))) {
      throw new Error('Check the desktop subagent settings and workspace path.');
    }
  }
  const vendor = join(folder, adapter.dir, adapter.tools ?? 'tools', 'vendor/dependencies.mjs');
  const {Client, StdioClientTransport} = await import(pathToFileURL(vendor));
  const client = new Client({name:'cliff-check', version:'1'});
  try {
    await client.connect(new StdioClientTransport(cliff));
    if (client.getInstructions() !== (adapter === desktop || adapter.serverFile ? undefined : prompt)) {
      throw new Error('MCP translation instructions are missing or incomplete.');
    }
    const {tools} = await client.listTools();
    const names = tools.map(tool => tool.name).sort().join(', ');
    if (names !== 'apply, checkpoint, glossary, read_batch, render, scan, validate') {
      throw new Error('Unexpected CLIFF tools: ' + names);
    }
    if (adapter === adapters.copilot) {
      for (const {name, annotations} of tools) {
        const write = ['apply', 'checkpoint', 'glossary'].includes(name);
        if (annotations?.readOnlyHint !== !write || annotations.destructiveHint !== write)
          throw new Error('Unexpected Copilot MCP read/write annotations for ' + name);
      }
    }
    if (adapter === desktop && !tools.every(tool =>
      (cliff.tools[tool.name]?.eager === true) === (tool.name === 'scan') &&
      (tool._meta?.['antigravity/alwaysLoad'] === true) === (tool.name === 'scan'))) {
      throw new Error('Desktop tools are missing preload metadata.');
    }
    const helpPath = join(dirname(vendor), '..', profileFile(adapter.key));
    if (existsSync(helpPath)) {
      const help = JSON.parse(readFileSync(helpPath, 'utf8'));
      for (const tool of tools) {
        if (!tool.description || tool.description !== help[tool.name]?.description) {
          throw new Error('MCP tool description does not match the selected client: ' + tool.name);
        }
      }
    }
    const scan = await client.callTool({name:'scan', arguments:{folder:'projects', limit:1}});
    if (scan.isError || !Array.isArray(JSON.parse(scan.content[0].text).files)) {
      throw new Error('Cannot scan projects/. Check the workspace layout.');
    }
    return names;
  } finally {
    await client.close();
  }
}

const choices = Object.values(adapters);
const {stdin, stdout} = process;
const terminal = Boolean(stdin.isTTY && stdout.isTTY && process.env.TERM !== 'dumb');
const accent = terminal && !process.env.NO_COLOR && stdout.hasColors()
  ? text => '\x1b[1;36m' + text + '\x1b[0m' : text => text;
const menuLine = (a, i) => (i + 1) + '  ' + a.label.padEnd(19) + locations(a).join(' + ');

function selectionError(selected) {
  if (!selected.length) return 'Select at least one client.';
  if (new Set(selected.map(a => a.dir)).size !== selected.length) {
    return 'Antigravity App and CLI share .agents. Select only one.';
  }
}

async function selectByLine(ask) {
  console.log(choices.map(menuLine).join('\n'));
  while (true) {
    const input = await ask('Enter numbers or client IDs separated by spaces or commas (e.g. 1,4,6) > ');
    if (input === null) return null;
    const keys = input.toLowerCase().split(/[\s,，、]+/).filter(Boolean);
    const selected = new Set();
    const unknown = [];
    for (const key of keys) {
      const adapter = choices.find((a, i) => a.key === key || String(i + 1) === key);
      if (adapter) selected.add(adapter);
      else unknown.push(key);
    }
    const error = unknown.length ? 'Unknown selection: ' + unknown.join(', ') : selectionError([...selected]);
    if (!error) return [...selected];
    console.log(error);
  }
}

// Hand off raw input directly to the directory editor after a selection.
function selectByKey(previous) {
  const selected = new Set(previous);
  let cursor = 0;
  const paint = () => {
    const lines = choices.map((a, i) => {
      const row = (selected.has(a) ? '[x] ' : '[ ] ') + menuLine(a, i);
      return i === cursor ? accent('> ' + row) : '  ' + row;
    });
    const status = selectionError([...selected]) ?? ('Selected: ' + selected.size + '. Press Enter to continue.');
    stdout.write(lines.join('\n') + '\n' + status);
  };
  console.log('Use ↑ and ↓ to move, Space or a number to toggle, and Enter to confirm.');
  return new Promise(resolveChoice => {
    function finish(result) {
      stdin.off('keypress', onKey);
      stdin.off('end', cancel);
      stdout.write('\n');
      resolveChoice(result);
    }
    const cancel = () => finish(null);
    function onKey(text, key) {
      if (key.name === 'escape' || key.name === 'q' || (key.ctrl && ['c','d'].includes(key.name))) return cancel();
      if (key.name === 'return' || key.name === 'enter') {
        if (!selectionError([...selected])) finish(choices.filter(a => selected.has(a)));
        return;
      }
      if (key.name === 'up') cursor = (cursor + choices.length - 1) % choices.length;
      else if (key.name === 'down') cursor = (cursor + 1) % choices.length;
      else if (key.name === 'space' || (/^[1-9]$/.test(text) && Number(text) <= choices.length)) {
        if (key.name !== 'space') cursor = Number(text) - 1;
        const adapter = choices[cursor];
        if (selected.has(adapter)) selected.delete(adapter);
        else selected.add(adapter);
      } else return;
      cursorTo(stdout, 0);
      moveCursor(stdout, 0, -choices.length);
      clearScreenDown(stdout);
      paint();
    }
    emitKeypressEvents(stdin);
    stdin.setRawMode(true);
    stdin.on('keypress', onKey);
    stdin.once('end', cancel);
    stdin.resume();
    paint();
  });
}

function expandPath(input) {
  const path = input.replace(/^(['"])(.*)\1$/, '$2');
  if (path === '~') return homedir();
  if (path.startsWith('~/') || path.startsWith('~' + sep)) return join(homedir(), path.slice(2));
  return path;
}

function completeDirectory(line) {
  const start = Math.max(line.lastIndexOf('/'), line.lastIndexOf(sep)) + 1;
  const parent = line.slice(0, start);
  const prefix = line.slice(start);
  try {
    const dirs = readdirSync(expandPath(parent) || '.', {withFileTypes:true});
    return [dirs.filter(d => d.isDirectory() && d.name.startsWith(prefix) &&
      (prefix || !d.name.startsWith('.'))).map(d => parent + d.name + sep), line];
  } catch {
    return [[], line];
  }
}

async function chooseWorkspace() {
  // Keep one iterator for redirects so lines arriving in the same chunk are not lost.
  let reader, lines;
  async function ask(prompt) {
    if (!reader) {
      reader = createInterface({input:stdin, output:stdout, terminal,
        crlfDelay:Infinity, completer:completeDirectory});
      reader.once('SIGINT', () => {
        stdout.write('\n');
        stdin.pause();
        setImmediate(() => reader?.close());
      });
      lines = reader[Symbol.asyncIterator]();
    }
    reader.setPrompt(prompt);
    reader.prompt();
    const {done, value} = await lines.next();
    if (!terminal) stdout.write('\n');
    if (done || /^q$/i.test(value.trim())) return null;
    return value.trim();
  }

  const raw = stdin.isRaw;
  async function closeReader() {
    if (terminal) {
      // stdin.pause() stops the native read on the next tick. Restoring cooked
      // mode earlier on Windows can leave that read waiting for another Enter.
      stdin.pause();
      await new Promise(resolve => setImmediate(resolve));
    }
    reader?.close();
    reader = undefined;
    if (terminal && stdin.isRaw !== raw) stdin.setRawMode(raw);
  }

  let selected = [];
  try {
    while (true) {
      console.log(accent('\n1/3  Choose one or more AI clients'));
      console.log('Antigravity App and CLI share .agents. Select only one. Press q to quit.');
      if (terminal && stdout.columns >= 60 && stdout.rows >= choices.length + 5) {
        if (reader) await closeReader();
        selected = await selectByKey(selected);
      } else selected = await selectByLine(ask);
      if (!selected) return null;
      console.log(accent('\n2/3  Choose a workspace directory'));
      console.log('Selected: ' + selected.map(a => a.label).join(', '));
      const fallback = join(homedir(), 'cliff-translate');
      console.log('Default directory: ' + fallback);
      console.log('Enter a path or leave it blank to use the default. Press Enter to install. ' + (terminal ? 'Press Tab to complete a path. ' : '') + 'Enter b to go back or q to quit.');
      while (true) {
        const input = await ask('Workspace directory > ');
        if (input === null) return null;
        if (input.toLowerCase() === 'b') break;
        try {
          const path = expandPath(input || fallback);
          if (!path) throw new Error('The path cannot be empty.');
          const folder = resolve(path);
          preflight(folder, selected);
          return {folder, selected};
        } catch (error) {
          console.log(error.message + '\nChoose another directory or enter b to change clients.');
        }
      }
    }
  } finally {
    await closeReader();
  }
}

async function wizard() {
  console.log(product + '  ·  Interactive setup');
  const plan = await chooseWorkspace();
  if (!plan) {
    console.log('Installation canceled. No files were written.');
    return;
  }
  const {selected, folder} = plan;
  console.log(accent('\n3/3  Install and check local MCP services'));
  console.log('Workspace: ' + folder);
  const ready = [];
  for (const [i, adapter] of selected.entries()) {
    const label = '[' + (i + 1) + '/' + selected.length + '] ' + adapter.label + '  ' + locations(adapter).join(' + ');
    let installed = false;
    try {
      install(folder, adapter);
      installed = true;
      await check(folder, adapter);
      ready.push(adapter);
      console.log(label + accent('  Check passed'));
    } catch (error) {
      console.error(label + (installed ? '  Installed, but the check failed' : '  Installation failed'));
      console.error(error.message);
      if (installed) console.error('Retry the check: node "' + entry + '" check ' + adapter.key + ' "' + folder + '"');
      process.exitCode = 1;
    }
  }
  console.log('\nClients ready: ' + ready.length + '/' + selected.length);
  if (!ready.length) return;
  console.log('Verified the translation instructions, all seven tools and a read-only scan of projects/. No online models were called.');
  console.log('Translation files: ' + join(folder, 'projects'));
  console.log('Launch from the workspace root:');
  for (const adapter of ready) {
    const start = adapter.start ?? ('node "' + entry + '" config mcp "' + folder + '"');
    console.log('  ' + adapter.label + '  ' + start);
    if (adapter.modelHint) console.log('    ' + adapter.modelHint);
  }
  if (ready.includes(desktop)) console.log(desktopScan);
  if (ready.includes(adapters.copilot)) console.log(copilotSetup);
  if (ready.includes(adapters.grok)) console.log(grokSetup);
}

const [command, name, target, extra] = process.argv.slice(2);
try {
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (major < 22 || (major === 22 && minor < 14)) throw new Error('Use Node.js 22.14 or later.');
  if (command === undefined || (command === 'install' && name === undefined)) await wizard();
  else if (command === 'build' && name && !target) await build(resolve(name));
  else if (command === 'sync' && !name) sync();
  else if (command === 'rebind' && name === 'antigravity-app' && !extra) rebind(resolve(target ?? '.'));
  else if (['install','check','config'].includes(command) && !extra) {
    const key = name || (command === 'install' ? '' : 'codex');
    if (!Object.hasOwn(adapters, key)) throw new Error('Choose a client: ' + Object.keys(adapters).join(', '));
    const folder = resolve(target ?? '.');
    if (command === 'install') {
      preflight(folder, [adapters[key]]);
      install(folder, adapters[key]);
      printLaunch(folder, adapters[key]);
    }
    if (command === 'check') {
      const names = await check(folder, adapters[key]);
      console.log(product + ' · CLIFF MCP OK (' + process.version + ')\n' + names);
      if (adapters[key] === desktop) console.log('Verified the project configuration and local service. Confirm tool access in the app. ' + desktopScan);
      if (adapters[key] === adapters.grok) console.log('This check verifies only the local configuration and service. ' + grokSetup);
      if (adapters[key] === adapters.copilot) console.log('Verified the local service and read/write annotations. ' + copilotSetup);
    }
    if (command === 'config') console.log(JSON.stringify(config(folder, adapters[key]), null, 2));
  } else {
    console.log(product);
    console.log('node "' + process.argv[1] + '"    Select clients and a workspace, then install and run checks');
    console.log('node "' + process.argv[1] + '" install|check|config <client> [workspace]');
    console.log('node "' + process.argv[1] + '" rebind antigravity-app [workspace]');
    if (!embedded) {
      console.log('node "' + process.argv[1] + '" sync');
      console.log('node "' + process.argv[1] + '" build <new-file.mjs>');
    }
    for (const [key, adapter] of Object.entries(adapters)) console.log(key.padEnd(19) + locations(adapter).join(' + '));
    if (command && command !== '--help') process.exitCode = 1;
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
