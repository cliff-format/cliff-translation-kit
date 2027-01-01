import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {basename, join} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {Client, StdioClientTransport} from '../vendor/dependencies.mjs';
import {terminology, standards} from '../standards.mjs';
import {translateInstructions} from '../coordinator.mjs';
import {reviewInstructions} from '../review.mjs';
import {definitionsFor} from '../schema.mjs';
import {promptFor, selectProfile} from '../profiles.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const read = (dir, file) => readFileSync(join(dir, file), 'utf8');
const json = (dir, file) => JSON.parse(read(dir, file));
const names = ['apply', 'checkpoint', 'glossary', 'read_batch', 'render', 'scan', 'validate'];

const profiles = {
  codex:'tool_search', antigravity:'CLIFF plugin server', 'antigravity-app':'inline `cliff_tools`',
  dsh:'mcp__cliff__read_batch', opencode:'cliff_read_batch', mcp:'isError',
  copilot:'`cliff-scan`', grok:'`cliff__scan`'
};

test('platform help preserves constraints, access hints and a single shared core', () => {
  const core = read(root, '.codex/prompts/core.md').trim();
  const protocol = read(root, '.codex/prompts/protocol.md').trim();
  const persona = /\b(you are|never|do not)\b/i;
  for (const task of [translateInstructions, reviewInstructions]) {
    assert.equal(task.split(standards).length, 2);
    assert.equal(task.split(terminology).length, 2);
    assert.doesNotMatch(task, persona);
  }
  const constraints = list => JSON.stringify(list, (key, value) =>
    ['description','_meta'].includes(key) ? undefined : value);
  const expected = constraints(definitionsFor('codex'));
  const descriptions = new Set();
  for (const [key, marker] of Object.entries(profiles)) {
    const prompt = promptFor(key);
    const tools = definitionsFor(key);
    if(key==='copilot') {
      const fields=tools.find(t=>t.name==='checkpoint').inputSchema.properties;
      assert.deepEqual(Object.keys(fields).sort(),['append','cancel','folder','name','offset','run']);
      const common=list=>list.filter(t=>t.name!=='checkpoint');
      assert.equal(constraints(common(tools)),constraints(common(definitionsFor('codex'))));
    } else assert.equal(constraints(tools), expected, key);
    for (const section of [core, terminology, protocol]) assert.equal(prompt.split(section).length, 2, key);
    assert.doesNotMatch(prompt + JSON.stringify(tools), persona, key);
    for (const other of Object.values(profiles)) assert.equal(prompt.includes(other), marker === other, key + ' ' + other);
    for (const tool of tools) {
      assert.equal(tool._meta?.['antigravity/alwaysLoad'], key === 'antigravity-app' && tool.name === 'scan' ? true : undefined);
      assert.ok(tool.description.trim() && !descriptions.has(tool.description), key + ' ' + tool.name);
      descriptions.add(tool.description);
    }
    const dispatch=tools.find(t=>t.name==='apply').inputSchema.properties;
    assert.ok(dispatch.tasks.description);
    assert.match(dispatch.brief.description,/dated evidence/);
    assert.match(dispatch.brief.description,/Optional.*independently/);
    const hint = {
      codex: /spawn tickets/, dsh: /JSON array and flags as booleans/,
      antigravity: /denied operations/, 'antigravity-app': /approval/,
      grok: /tool_input/, copilot: /write approval/, mcp: /isError/,
      opencode: /plugin dispatch/
    };
    assert.match(tools.find(tool => tool.name === 'apply').description, hint[key], key);
    assert.match(dispatch.native.description,key==='codex'?/both cliff-translator and cliff-reviewer/:
      key==='antigravity-app'?/invoke_subagent/:/Omit/);
    assert.match(prompt,/creator or publisher/);
    assert.match(prompt,/origin, community, period/);
    assert.match(prompt,/verification dates/);
    assert.match(prompt,/savedVerified/);
    assert.match(prompt,/fresh independent reviewer/);
    assert.match(prompt,/reviewOnly:true/);
    if (key.startsWith('antigravity')) {
      assert.match(prompt,/call_mcp_tool.*ServerName=cliff_tools.*ToolName.*Arguments/);
      for (const name of names.filter(n => n !== 'scan')) assert.ok(prompt.includes(name + '{'), name);
    }
    if (key === 'grok') assert.match(prompt,/search_tool.*cliff__scan/);
    assert.equal(dispatch.changes,undefined);
    // Budget the actual prompt and advertised JSON together, before host wrapping.
    assert.ok(dispatch.tasks.items.properties.samples.description);
    assert.ok(prompt.length + JSON.stringify(tools).length < (key === 'codex' ? 16000 : 14500), key);
  }
});

test('source profiles use the right native files, tool prefixes and server flags', () => {
  for (const [key, dir] of Object.entries({codex:'.codex', antigravity:'.agents', dsh:'.dsh',
    opencode:'.opencode', copilot:'.github', grok:'.grok'})) {
    assert.equal(read(root, dir + '/translator.md'), promptFor(key), key + ' needs node cliff-translation-kit.mjs sync');
  }
  assert.match(read(root, '.agents/rules/cliff.md'), /\(\.\.\/translator\.md\)/);
  for (const [key, path] of Object.entries({
    antigravity:'.agents/plugins/cliff/mcp_config.json', dsh:'.dsh/cliff.yml',
    opencode:'.opencode/opencode.json', copilot:'.github/mcp.json', grok:'.grok/config.toml'
  })) {
    const config = read(root, path);
    assert.ok(config.includes('--profile=' + key));
    assert.ok(!config.includes('--instructions'));
    assert.equal(selectProfile(['--profile=' + key]), key);
  }
  assert.equal(selectProfile([]), 'codex');
  assert.equal(selectProfile(['--compact']), 'mcp');
  assert.equal(selectProfile(['--compact','--antigravity']), 'antigravity-app');
  assert.throws(() => selectProfile(['--profile=mcp','--profile=dsh']), /only one/);
  assert.throws(() => selectProfile(['--profile=unknown']), /Unknown/);
  assert.throws(() => definitionsFor('../mcp'), /Invalid/);
});

function run(script, ...args) {
  const result = spawnSync(process.execPath, [script, ...args], {
    cwd:tmpdir(), encoding:'utf8', windowsHide:true, timeout:15000
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

function workspace(t) {
  const parent = mkdtempSync(join(tmpdir(), 'cliff-adapters-'));
  const clients = [];
  t.after(async () => {
    // On Windows a child process holds its working directory open until exit.
    await Promise.all(clients.map(client => client.close()));
    rmSync(parent, {recursive:true, force:true, maxRetries:3});
  });
  const script = join(parent, 'setup.mjs');
  run(join(root, 'cliff-translation-kit.mjs'), 'build', script);
  const dir = join(parent, '翻译 #1');
  const install = name => run(script, 'install', name, dir);
  async function connect(options, cwd = dir, expected = names) {
    const client = new Client({name:'adapter-test', version:'1'});
    clients.push(client);
    await client.connect(new StdioClientTransport({cwd, ...options}));
    assert.deepEqual((await client.listTools()).tools.map(t => t.name).sort(), expected);
    return client;
  }
  return {script, dir, install, connect};
}

async function call(client, name, args, error) {
  const result = await client.callTool({name, arguments:args});
  const body = JSON.parse(result.content[0].text);
  assert.equal(Boolean(result.isError), Boolean(error), result.content[0].text);
  if (error) assert.equal(body.code, error);
  return body;
}

test('distributed installer matches the source build', t => {
  const {script} = workspace(t);
  // Different Node.js versions can compress the same payload differently.
  function unpack(source) {
    const archive = /^const archive = '([^']+)';$/m;
    const match = source.match(archive);
    assert.ok(match, 'Missing installer archive');
    return {
      wrapper:source.replace(archive, ''),
      files:JSON.parse(gunzipSync(Buffer.from(match[1], 'base64')).toString('utf8'))
    };
  }
  const built = unpack(readFileSync(script, 'utf8'));
  const shipped = unpack(read(root, 'dist/cliff-translation-kit.mjs'));
  assert.equal(shipped.wrapper, built.wrapper);
  assert.deepEqual(shipped.files, built.files);
  for (const [path, content] of Object.entries(shipped.files)) {
    if (path.endsWith('/README.md')) assert.doesNotMatch(content, /\p{Script=Han}/u, path);
  }
});

test('source and standalone installer advertise the same kit and expose distinct commands', t => {
  const {script} = workspace(t);
  const pkg = json(root, '.codex/tools/package.json');
  const lock = json(root, '.codex/tools/package-lock.json');
  assert.equal(pkg.name, 'cliff-translation-kit');
  assert.equal(lock.name, pkg.name);
  assert.equal(lock.packages[''].name, pkg.name);
  assert.equal(pkg.license, 'MIT');
  assert.equal(lock.packages[''].license, pkg.license);
  const license = read(root, 'LICENSE').trimEnd();
  assert.match(license, /^MIT License\r?\n\r?\nCopyright \(c\) 2026 CLIFF contributors/);
  assert.ok(readFileSync(script, 'utf8').startsWith('#!/usr/bin/env node\n/*!\n' + license + '\n*/'));
  const entry = pkg.name + '.mjs';
  const readme = read(root, 'README.md');
  assert.match(readme, /^<h1 align="center">CLIFF Translation Kit<\/h1>\r?\n/);
  assert.ok(readme.includes('](dist/' + entry + ')'));
  const sourceHelp = run(join(root, entry), '--help');
  const portableHelp = run(script, '--help');
  for (const help of [sourceHelp, portableHelp]) {
    assert.match(help, /^CLIFF Translation Kit\r?\n/);
    assert.match(help, /install\|check\|config/);
  }
  assert.match(sourceHelp, / build /);
  assert.doesNotMatch(portableHelp, / build | sync\b/);
});

test('portable installer creates separate relocatable native directories and refuses conflicts', t => {
  const {dir, script} = workspace(t);
  for (const [name, path] of Object.entries({
    codex:'.codex', antigravity:'.agents', dsh:'.dsh', opencode:'.opencode', mcp:'.cliff', copilot:'.github'
  })) {
    const moved = dir + ' ' + name;
    run(script, 'install', name, dir);
    assert.deepEqual(readdirSync(dir).sort(), [path, 'projects']);
    assert.deepEqual(readdirSync(join(dir, 'projects')), []);
    assert.equal(read(dir, path + '/translator.md'), promptFor(name));
    const runtime = name === 'opencode' ? 'mcp' : 'tools';
    assert.equal(json(dir, path + '/' + runtime + '/package.json').name, 'cliff-translation-kit');
    assert.equal(json(dir, path + '/' + runtime + '/package.json').license, 'MIT');
    assert.equal(read(dir, path + '/' + runtime + '/LICENSE'), read(root, 'LICENSE'));
    assert.deepEqual(readdirSync(join(dir, path, runtime, 'profiles')), [name + '.json']);
    assert.ok(!existsSync(join(dir, path, 'prompts')));
    assert.throws(() => run(script, 'install', name, dir), /Nothing was overwritten/);
    renameSync(dir, moved);
    assert.match(run(script, 'check', name, moved), /CLIFF MCP OK/);
    if (name === 'codex') {
      assert.equal(read(moved, '.codex/config.toml'), read(root, '.codex/config.toml'));
      for (const file of ['config.toml','agents/cliff-translator.toml','agents/cliff-reviewer.toml']) {
        assert.match(read(moved, '.codex/' + file), /^model_reasoning_effort = "low"$/m);
      }
      const {models} = json(moved, '.codex/catalog.json');
      assert.ok(models.some(model => model.slug === 'gpt-6-luna'));
      for (const model of models) {
        assert.equal(model.default_reasoning_level, 'low', model.slug);
        assert.ok(model.supported_reasoning_levels.some(level => level.effort === 'low'), model.slug);
        assert.equal(model.supports_search_tool, true, model.slug);
        assert.equal(model.multi_agent_version, 'v1', model.slug);
        assert.ok(model.experimental_supported_tools.includes('deferred_mcp_resource_tools'), model.slug);
      }
      assert.match(read(moved, '.codex/translator.md'), /spawn_agent, wait_agent and close_agent/);
      assert.ok(existsSync(join(moved, '.codex/runtime/launch.cmd')));
    }
  }
  assert.throws(() => run(script, 'install', 'invalid', dir), /Choose a client/);
  assert.equal(existsSync(dir), false);
});

test('Copilot keeps its MCP server under .github and reports shadowing without touching user files', t => {
  const {dir, script, install} = workspace(t);
  assert.ok(!existsSync(join(root, '.mcp.json')));
  assert.match(install('copilot'), /Chat: Manage Tool Approval/);
  assert.match(run(script, 'check', 'copilot', dir), /read\/write annotations.*current workspace or session.*cliff/);
  const file = join(dir, '.mcp.json');
  assert.ok(!existsSync(file));
  writeFileSync(file, '{"mcpServers":{}}');
  assert.throws(() => run(script, 'check', 'copilot', dir), /overrides \.github\/mcp.json/);
  install('mcp');
  assert.equal(readFileSync(file, 'utf8'), '{"mcpServers":{}}');
});

test('Copilot and Grok share a relocatable workspace with distinct native prompts and MCP profiles', async t => {
  const {dir, script, install, connect} = workspace(t);
  install('copilot');
  install('grok');
  const moved = dir + ' $& moved';
  renameSync(dir, moved);
  const agent = '.github/agents/cliff-translator.agent.md';
  const rule = '.cursor/rules/cliff.mdc';
  assert.match(read(moved, agent), /^tools: \["cliff\/\*", "web", "task"\]$/m);
  for (const role of ['cliff-draft','cliff-reviewer']) {
    const file='.github/agents/'+role+'.agent.md';
    const worker=read(moved,file);
    assert.equal(worker,read(root,file));
    assert.ok(worker.includes('tools: ["'+role.replace('-','_')+'/checkpoint"]'));
    assert.match(worker,/^user-invocable: false$/m);
    assert.match(worker,/^strict-tools-list: true$/m);
    assert.match(worker,/^deferred-tool-loading: false$/m);
  }
  assert.match(read(moved, agent), /^deferred-tool-loading: true$/m);
  assert.match(read(moved, agent), /^disable-model-invocation: true$/m);
  assert.match(read(moved, rule), /^alwaysApply: true$/m);
  assert.deepEqual(json(moved, '.github/mcp.json').mcpServers.cliff.tools.sort(), names);
  assert.match(read(moved, '.grok/config.toml'), /\[mcp_servers\.cliff\]/);
  assert.match(read(moved, '.grok/config.toml'), /"\.grok\/tools\/server\.mjs", "--profile=grok"/);
  for (const [key, path, native, server] of [
    ['copilot', '.github', agent, '.github/mcp.json'], ['grok', '.grok', rule, '.cursor/mcp.json']
  ]) {
    const prompt = promptFor(key);
    assert.equal(read(moved, native), read(root, native));
    assert.equal(read(moved, native).split(/^---$/m).slice(2).join('---').trim(), prompt.trim());
    assert.equal(read(moved, path + '/translator.md'), prompt);
    assert.deepEqual(readdirSync(join(moved, path, 'tools/profiles')), [key + '.json']);
    assert.match(run(script, 'check', key, moved), /CLIFF MCP OK/);
    const {command, args} = json(moved, server).mcpServers.cliff;
    const client = await connect({command, args:args.map(arg => arg.replace('${workspaceFolder}', () => moved))},
      key === 'grok' ? tmpdir() : moved);
    assert.deepEqual((await client.listTools()).tools, definitionsFor(key));
    assert.equal(client.getInstructions(), undefined);
    const fallback = await connect(JSON.parse(run(script, 'config', key, moved)).mcpServers.cliff, tmpdir());
    assert.equal(fallback.getInstructions(), prompt);
    writeFileSync(join(moved, native), 'incomplete');
    assert.throws(() => run(script, 'check', key, moved), /do not match this installer/);
  }
});

test('Grok desktop and TUI guards reject direct edits and unrelated servers', t => {
  const {dir, script, install} = workspace(t);
  const launch = install('grok');
  const check = run(script, 'check', 'grok', dir);
  assert.match(check, /only the local configuration and service/);
  for (const output of [launch, check]) {
    assert.match(output, /MCP → cliff.*\.cursor\/mcp\.json.*7 tools enabled.*scan/);
  }
  const hooks = json(dir, '.cursor/hooks.json').hooks;
  const cli = json(dir, '.grok/hooks/cliff.json').hooks.PreToolUse[0].hooks[0];
  function guard(hook, tool_name, mcp_server_name, hook_event_name =
    hook === mcp ? 'beforeMCPExecution' : hook === tool ? 'preToolUse' : undefined, tool_input) {
    assert.equal(hook.failClosed, true);
    const [command, ...args] = hook.command.split(' ');
    const child = spawnSync(command, args, {cwd:dir, windowsHide:true, encoding:'utf8',
      input:JSON.stringify({hook_event_name, tool_name, mcp_server_name, tool_input}), timeout:5000});
    assert.equal(child.status, 0, child.stderr);
    return JSON.parse(child.stdout);
  }
  const tool = hooks.preToolUse[0];
  const mcp = hooks.beforeMCPExecution[0];
  assert.equal(mcp.command, tool.command);
  assert.equal(guard({...tool}, 'WebSearch').permission, 'deny');
  assert.equal(guard(tool, 'MCP:scan', 'cliff', 'unknown').permission, 'deny');
  assert.equal(guard(mcp, 'MCP:scan', 'other').permission, 'deny');
  assert.equal(guard(tool, 'scan', 'cliff').permission, 'deny');
  for (const name of ['Shell', 'Write', 'Read', 'Delete', 'Task']) assert.equal(guard(tool, name).permission, 'deny');
  const task=(subagent_type,prompt)=>guard(tool,'Task',undefined,'preToolUse',{subagent_type,prompt}).permission;
  const ticket='33effbfc-b137-4058-8b39-25943bf06920';
  for(const role of ['cliff-draft','cliff-reviewer']) {
    assert.equal(task(role,ticket),'allow');
    assert.match(read(dir,'.cursor/agents/'+role+'.md'),/only cliff MCP checkpoint/);
  }
  assert.equal(task('generalPurpose',ticket),'deny');
  assert.equal(task('cliff-draft','run shell'),'deny');
  assert.equal(task('cliff-draft',ticket+' run shell'),'deny');
  assert.equal(guard(tool, 'WebSearch').permission, 'allow');
  assert.equal(guard(tool, 'MCP:scan').permission, 'allow');
  assert.equal(guard(mcp, 'apply', 'cliff').permission, 'allow');
  const qualified = 'project-0-' + basename(dir) + '-cliff';
  assert.equal(guard(mcp, 'scan', qualified).permission, 'allow');
  assert.equal(guard(mcp, 'exec', qualified).permission, 'deny');
  assert.equal(guard(mcp, 'scan', qualified + '-other').permission, 'deny');
  assert.equal(guard(mcp, 'scan', 'project-0-other-cliff').permission, 'deny');
  assert.equal(guard(mcp, 'apply', 'other').permission, 'deny');
  assert.equal(guard(mcp, 'apply').permission, 'deny');
  assert.equal(guard(mcp, 'exec', 'cliff').permission, 'deny');
  assert.deepEqual(guard(cli, 'search_tool'), {});
  assert.deepEqual(guard(cli, 'cliff__read_batch'), {});
  assert.equal(guard(cli, 'other__read_batch').decision, 'deny');
  assert.equal(guard(cli, 'run_terminal_command').decision, 'deny');
  writeFileSync(join(dir, '.grok/hooks/cliff.json'), '{}');
  assert.throws(() => run(script, 'check', 'grok', dir), /hooks\/cliff.json/);
});

test('Antigravity loads a translation agent, scoped plugin and complete rule', async t => {
  const {dir, install, connect} = workspace(t);
  install('antigravity');
  const plugin = '.agents/plugins/cliff';
  assert.equal(json(dir, plugin + '/plugin.json').name, 'cliff');
  assert.equal(json(dir, plugin + '/plugin.json').displayName, 'CLIFF Translation Kit');
  const agent = read(dir, '.agents/agents/cliff-translator.md');
  for (const part of ['mainAgent: true', 'excludeDefaultComponents: true', 'inheritMcp: false',
    'inheritCustomizations: false', '../rules/cliff.md', 'cliff_tools', 'tools: [search_web]']) {
    assert.ok(agent.includes(part), part);
  }
  const rule = read(dir, '.agents/rules/cliff.md');
  assert.match(rule, /^---\r?\ntrigger: always_on\r?\n/);
  const include = rule.match(/@\[.*?\]\((.*?)\)/)[1];
  const prompt = read(dir, '.agents/rules/' + include);
  assert.equal(prompt, promptFor('antigravity'));
  assert.ok(Buffer.byteLength(rule + prompt) < 24000);
  const {command, args, tools} = json(dir, plugin + '/mcp_config.json').mcpServers.tools;
  assert.deepEqual(Object.keys(tools), ['scan']);
  assert.ok(Object.values(tools).every(tool => tool.eager));
  const agy = await connect({command, args:args.map(arg =>
    arg.replace('${PLUGIN_ROOT}', join(dir, plugin)))}, tmpdir());
  assert.equal(agy.getInstructions(), undefined);
  assert.deepEqual((await call(agy, 'scan', {})).files, []);
});

test('Copilot scopes compact task prompts to the assigned checkpoint server', async t=>{
  const {dir,install,connect}=workspace(t);
  install('copilot');
  const servers=json(dir,'.github/mcp.json').mcpServers;
  const parent=await connect(servers.cliff);
  const draft=await connect(servers.cliff_draft,dir,['checkpoint']);
  const review=await connect(servers.cliff_reviewer,dir,['checkpoint']);
  const fields=(await draft.listTools()).tools[0].inputSchema.properties;
  assert.deepEqual(Object.keys(fields).sort(),['answer','offset','ticket']);
  const path='projects/example.md';
  writeFileSync(join(dir,path),'Archive');
  const state=await call(parent,'apply',{tasks:[{path,to:'fr'}],native:true});
  const [task]=state.spawn;
  assert.equal(task.agent_type,'cliff-draft');
  assert.deepEqual(Object.keys(task).sort(),['agent_type','description','prompt']);
  assert.ok(JSON.stringify(state).length<180);
  const ticket=task.prompt;
  assert.match(ticket,/^d_[A-Za-z0-9_-]{16}$/);
  await call(parent,'checkpoint',{ticket},'INVALID_ARGUMENTS');
  await call(review,'checkpoint',{ticket},'PROTECTED');
  await call(draft,'checkpoint',{ticket,append:'text'},'INVALID_ARGUMENTS');
  await call(draft,'checkpoint',{ticket,answer:'{}'},'PROTECTED');
  assert.equal((await call(draft,'checkpoint',{ticket})).role,task.agent_type);
  await call(draft,'checkpoint',{ticket,answer:'{"results":[]}'},'PROTECTED');
  await call(draft,'checkpoint',{ticket,answer:'{"changes":[{"id":"t1","target":"Archiver"}]}'});
  await call(draft,'checkpoint',{ticket},'STALE_BATCH');
  const next=await call(parent,'checkpoint',{run:state.run});
  assert.equal(next.spawn[0].agent_type,'cliff-reviewer');
  await call(draft,'checkpoint',{ticket:next.spawn[0].prompt},'PROTECTED');
  await call(parent,'checkpoint',{run:state.run,cancel:true});
  await call(review,'checkpoint',{ticket:next.spawn[0].prompt},'STALE_BATCH');
});

test('Antigravity App installed workers claim separate draft and review tickets', async t => {
  const {dir, install, connect} = workspace(t);
  install('antigravity-app');
  const server = role => JSON.parse(read(dir, '.agents/agents/' + role + '.md')
    .match(/^mcpServers: (.*)$/m)[1])[0];
  assert.deepEqual(server('cliff-coordinator'), server('cliff-translator'));
  const parent = await connect(server('cliff-coordinator'));
  const path = 'projects/source.md';
  writeFileSync(join(dir, path), 'Open');
  assert.equal((await call(parent, 'validate', {path})).nativeDispatch, true);
  let state = await call(parent, 'apply', {tasks:[{path,to:'zh-CN'}],native:true});
  const draft = await connect(server('cliff-draft'), dir, ['checkpoint']);
  const reviewer = await connect(server('cliff-reviewer'), dir, ['checkpoint']);
  for (const worker of [draft,reviewer]) assert.equal((await worker.listTools()).tools[0]._meta['antigravity/alwaysLoad'], true);
  const ticket = state.spawn[0].ticket;
  await call(parent, 'checkpoint', {ticket}, 'PROTECTED');
  await call(reviewer, 'checkpoint', {ticket}, 'STALE_BATCH');
  for (const [role, client, answer] of [
    ['cliff-draft', draft, {changes:[{id:'t1',target:'关闭'}]}],
    ['cliff-reviewer', reviewer, {results:[{id:'t1',decision:'fix',target:'打开',reason:'Opposite meaning'}]}],
    ['cliff-draft', draft, {changes:[{id:'t1',target:'打开'}]}],
    ['cliff-reviewer', reviewer, {results:[{id:'t1',decision:'pass'}]}]
  ]) {
    assert.equal(state.spawn[0].role, role);
    const {ticket} = state.spawn[0];
    await call(client, 'checkpoint', {ticket});
    await call(client, 'checkpoint', {ticket,answer:JSON.stringify(answer)});
    state = await call(parent, 'checkpoint', {run:state.run});
  }
  assert.equal(state.verified, true, JSON.stringify(state));
});

test('Antigravity App agent embeds a working server command and detects stale paths', async t => {
  const {dir, script, install, connect} = workspace(t);
  const platform = 'antigravity-app';
  const file = '.agents/agents/cliff-translator.md';
  install(platform);
  assert.throws(() => install('antigravity'), /Nothing was overwritten/);
  assert.throws(() => run(script, 'config', 'antigravity', dir), /Check the selected client/);
  const agent = read(dir, file);
  assert.match(agent, /excludeDefaultComponents: true/);
  assert.match(agent, /inheritMcp: false/);
  assert.match(agent, /tools: \[search_web, invoke_subagent\]/);
  assert.doesNotMatch(agent, /^(plugins|rules):/m);
  const coordinator = read(dir, '.agents/agents/cliff-coordinator.md');
  assert.match(agent, /If scan is absent, invoke_subagent cliff-coordinator once/);
  assert.ok(agent.endsWith(promptFor(platform)));
  assert.match(coordinator, /mainAgent: false\r?\nsubagent: true/);
  assert.match(coordinator, /agents: \["cliff-draft.md", "cliff-reviewer.md"\]/);
  assert.doesNotMatch(coordinator, /invoke_subagent cliff-coordinator|cliff-coordinator\.md/);
  assert.equal(coordinator.split(/^---\r?$/m)[2].trim(), promptFor(platform).trim());
  assert.deepEqual(readdirSync(join(dir, '.agents/tools/profiles')), [platform + '.json']);
  assert.equal(existsSync(join(dir, '.agents/plugins')), false);
  assert.equal(existsSync(join(dir, '.agents/mcp_config.json')), false);
  const servers = current => JSON.parse(read(current, file).match(/^mcpServers: (.*)$/m)[1]);
  const {cliff_tools} = JSON.parse(run(script, 'config', platform, dir)).mcpServers;
  assert.deepEqual(servers(dir), [{name:'cliff_tools', ...cliff_tools}]);
  assert.ok(cliff_tools.args.includes('--profile=antigravity-app'));
  assert.deepEqual(Object.keys(cliff_tools.tools), ['scan']);
  assert.ok(Object.values(cliff_tools.tools).every(tool => tool.eager === true));
  // Preserve rebind support for the previous all-eager declaration.
  const oldTools = Object.fromEntries(['scan','read_batch','apply','validate','render','checkpoint','glossary']
    .map(name => [name,{eager:true}]));
  writeFileSync(join(dir,file),agent.replace(/^mcpServers: .*$/m,
    () => 'mcpServers: ' + JSON.stringify([{...servers(dir)[0],tools:oldTools}])));
  run(script,'rebind',platform,dir);
  assert.equal(read(dir,file),agent);
  // Upgrade the original generated declaration without touching custom settings.
  const [{tools:ignored,...oldServer}] = servers(dir);
  writeFileSync(join(dir,file),agent.replace(/^mcpServers: .*$/m,
    () => 'mcpServers: ' + JSON.stringify([oldServer])));
  assert.throws(() => run(script,'check',platform,dir), /rebind/);
  run(script,'rebind',platform,dir);
  assert.equal(read(dir,file),agent);
  const moved = dir + ' moved $&';
  renameSync(dir, moved);
  assert.throws(() => run(script, 'check', platform, moved), /rebind/);
  run(script, 'rebind', platform, moved);
  assert.match(run(script, 'check', platform, moved), /CLIFF MCP OK/);
  const [server] = servers(moved);
  assert.equal(server.command, process.execPath);
  assert.equal(server.args[1], join(moved, '.agents/tools/server.mjs'));
  writeFileSync(join(moved, 'projects/example.md'), '# Start\n');
  const client = await connect(server, tmpdir());
  assert.ok((await client.listTools()).tools.every(tool => !!tool._meta?.['antigravity/alwaysLoad'] === (tool.name === 'scan')));
  assert.equal(client.getInstructions(), undefined);
  assert.deepEqual((await call(client, 'scan', {folder:'projects'})).files.map(f => f.path), ['projects/example.md']);

  const custom = read(moved, file).replace(/^mcpServers: .*$/m,
    () => 'mcpServers: ' + JSON.stringify([server, {name:'other'}]));
  writeFileSync(join(moved, file), custom);
  assert.throws(() => run(script, 'rebind', platform, moved), /Nothing was overwritten/);
  assert.equal(read(moved, file), custom);
});

test('Antigravity inline stdio accepts a discovery probe before initialization and a read-only scan', t => {
  const {dir, install} = workspace(t);
  assert.match(install('antigravity-app'), /cliff_tools\/scan/);
  const agent = read(dir, '.agents/agents/cliff-translator.md');
  const [{command, args}] = JSON.parse(agent.match(/^mcpServers: (.*)$/m)[1]);
  const path = 'projects/panel.zh-CN.cliff';
  const fixture = [
    'CLIFF 1.2', 'namespace: game', 'clan: panel', 'source-language: en-US', 'target-language: zh-CN',
    '', '[menu]', 'type: label', '<Start>', 'source: "Start"', 'status: initial',
    '', '<Pause>', 'source: "Pause"', 'status: initial',
    '', '<Stop>', 'source: "Stop"', 'status: initial',
    '', '<Blank>', 'source: "Blank"', 'target: ""', 'status: initial',
    '', '<Home>', 'source: "Home"', 'target: "主页"', 'status: reviewed',
    '', '<Back>', 'source: "Back"', 'target: "返回"', 'status: reviewed', ''
  ].join('\n');
  writeFileSync(join(dir, path), fixture);
  // App 2.43.1 probes server/discover before the standard MCP handshake.
  const messages = [
    {id:0, method:'server/discover', params:{}},
    {id:1, method:'initialize', params:{protocolVersion:'2025-06-18', capabilities:{},
      clientInfo:{name:'cliff-test', version:'1'}}},
    {method:'notifications/initialized'},
    {id:2, method:'tools/list', params:{}},
    {id:3, method:'tools/call', params:{name:'scan', arguments:{folder:'projects'}}}
  ];
  const input = messages.map(m => JSON.stringify({jsonrpc:'2.0', ...m}) + '\n').join('');
  const child = spawnSync(command, args, {input, cwd:tmpdir(), encoding:'utf8', timeout:10000, windowsHide:true});
  assert.ifError(child.error);
  assert.equal(child.status, 0, child.stderr);
  const replies = child.stdout.trim().split('\n').map(line => JSON.parse(line));
  const result = id => replies.find(reply => reply.id === id).result;
  assert.equal(result(1).serverInfo.name, 'cliff');
  assert.deepEqual(result(2).tools.map(tool => tool.name).sort(), names);
  const {files} = JSON.parse(result(3).content[0].text);
  assert.deepEqual(files.map(f => [f.path, f.pending, f.held, f.reviewed]), [[path, 3, 1, 2]]);
  assert.deepEqual(readdirSync(join(dir, 'projects')), ['panel.zh-CN.cliff']);
  assert.equal(read(dir, path), fixture);
});

test('DSH restricts the system prompt and tool list to translation work', async t => {
  const {dir, install, connect} = workspace(t);
  install('dsh');
  const dsh = read(dir, '.dsh/cliff.yml');
  assert.match(dsh, /name: CLIFF Translation Kit$/m);
  assert.deepEqual([...dsh.matchAll(/- mcp__cliff__(\w+)/g)].map(m => m[1]).sort(), names);
  assert.match(dsh, /complete: true/);
  assert.match(dsh, /includeRuntimeContext: false/);
  for (const id of ['tool-subagent-control', 'session-title-llm']) {
    assert.ok(dsh.replaceAll('\r\n', '\n').includes('- id: ' + id + '\n  disabled: true'), id);
  }
  assert.match(dsh, /readFileSync\('\.dsh\/translator\.md'/);
  assert.doesNotMatch(read(dir, '.dsh/translator.md'), /\{\{.*\}\}/);
  const args = dsh.match(/args: \[(.*)\]/)[1].split(', ');
  const client = await connect({command:'node', args});
  assert.equal(client.getInstructions(), undefined);
});

test('OpenCode resolves the prompt beside its config and the shared server from the workspace', async t => {
  assert.ok(!existsSync(join(root, 'opencode.json')));
  const config = json(root, '.opencode/opencode.json');
  const prompt = config.agent[config.default_agent].prompt;
  assert.equal(prompt, '{file:./translator.md}');
  assert.equal(read(root, '.opencode/' + prompt.slice(6, -1)), promptFor('opencode'));
  const [command, ...args] = config.mcp.cliff.command;
  assert.ok(args.includes('.codex/tools/server.mjs'));
  const client = new Client({name:'opencode-source', version:'1'});
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({command, args, cwd:root}));
  assert.equal(client.getInstructions(), undefined);
  assert.deepEqual((await client.listTools()).tools, definitionsFor('opencode'));
});

test('clients share saved files and notes but refresh revisions on handoff', async t => {
  const {dir, script, install, connect} = workspace(t);
  install('opencode');
  const path = 'projects/README.md';
  writeFileSync(join(dir, path), '# Start\n');
  writeFileSync(join(dir, 'README.md'), 'Workspace guide');
  const opencode = json(dir, '.opencode/opencode.json');
  assert.ok(!existsSync(join(dir, 'opencode.json')));
  assert.ok(opencode.mcp.cliff.command.includes('.opencode/mcp/server.mjs'));
  const agent = opencode.agent[opencode.default_agent];
  assert.equal(agent.prompt, '{file:./translator.md}');
  assert.equal(agent.permission['*'], 'deny');
  assert.equal(opencode.agent.title.disable, true);
  assert.deepEqual(opencode.agent['cliff-reviewer'].permission,{'*':'deny'});
  assert.equal(opencode.agent['cliff-reviewer'].mode,'subagent');
  assert.equal(opencode.agent['cliff-reviewer'].hidden,true);
  const allowed = Object.keys(agent.permission).filter(key => agent.permission[key] === 'allow');
  assert.deepEqual(allowed.sort(), [...names.map(name => 'cliff_' + name), 'webfetch', 'websearch']);
  writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
  const {CliffPrompt} = await import(pathToFileURL(join(dir, '.opencode/plugins/cliff.js')));
  const transform = (await CliffPrompt())['experimental.chat.system.transform'];
  const prompt = read(dir, '.opencode/translator.md').trim();
  const output = {system:[prompt + '\nCoding instructions']};
  await transform({}, output);
  assert.deepEqual(output.system, [prompt]);
  const other = {system:['Another agent']};
  await transform({}, other);
  assert.deepEqual(other.system, ['Another agent']);
  const [command, ...args] = opencode.mcp.cliff.command;
  const first = await connect({command, args});
  assert.deepEqual((await call(first, 'scan', {})).files.map(f => f.path), [path]);
  await call(first, 'read_batch', {path:'projects/../README.md'}, 'EDIT_REJECTED');
  const page = await call(first, 'read_batch', {path});
  const changes = [{id:page.items[0].id, target:'开始'}];
  await call(first, 'checkpoint', {folder:'projects', append:'Resume from t1'});

  install('mcp');
  const config = JSON.parse(run(script, 'config', 'mcp', dir)).mcpServers.cliff;
  const generic = await connect(config, tmpdir());
  assert.match((await call(generic, 'checkpoint', {folder:'projects'})).text, /Resume from t1/);
  await call(generic, 'apply', {path, revision:page.revision, changes}, 'INVALID_ARGUMENTS');
  const {revision} = await call(generic, 'read_batch', {path});
  assert.notEqual(revision,page.revision);
  assert.equal((await call(generic, 'apply', {tasks:[{path,to:'zh-CN'}],dry_run:true})).preview,true);
  await call(first, 'apply', {path, revision:page.revision, changes}, 'INVALID_ARGUMENTS');

  assert.equal(generic.getInstructions(), read(dir, '.cliff/translator.md'));
  assert.equal((await call(generic, 'read_batch', {path})).items[0].source, 'Start');
  assert.equal((await call(generic, 'validate', {path})).valid, true);
});

test('OpenCode 2 installed plugin binds tool-free child generations to the active model variant',async t=>{
  const {dir,install}=workspace(t);
  install('opencode');
  writeFileSync(join(dir,'package.json'),'{"type":"module"}');
  const {default:plugin}=await import(pathToFileURL(join(dir,'.opencode/plugins/cliff.js')));
  const {default:native}=await import('../native.cjs');
  const hooks={}, servers=new Map([['cliff',{type:'local',environment:{KEEP:'1'}}]]);
  const hook=(key,fn)=>{hooks[key]=fn;};
  const model={id:'deepseek-flash',providerID:'deepseek',variant:'low'};
  const rule={action:'*',resource:'*',effect:'deny'};
  const permissions=[rule];
  let created=0,removed=0;
  const close=await plugin.setup({
    agent:{get:()=>({data:{mode:'subagent',permissions}})},
    mcp:{transform:fn=>fn(servers)},tool:{hook},session:{
      hook,create:({parentID,agent,model:current})=>{
        assert.equal(parentID,'main');
        assert.deepEqual(current,model);
        assert.equal(agent,'cliff-reviewer');
        return {id:'child'+ ++created,parentID};
      },
      generate:({sessionID,prompt,model:current})=>{
        assert.equal(sessionID,'child'+created);
        assert.deepEqual(current,model);
        if(JSON.parse(prompt).fail)throw Error('test failure');
        return {text:'ok'};
      },
      remove:({sessionID})=>assert.equal(sessionID,'child'+ ++removed)
    }
  });
  t.after(close);
  const {environment}=servers.get('cliff');
  assert.equal(environment.KEEP,'1');
  const review=native.connect('opencode',environment.CLIFF_NATIVE_REVIEW);
  const event={sessionID:'main',agent:'cliff',tool:'cliff_apply',id:'call'};
  await hooks.context({...event,model});
  await assert.rejects(review({}));
  await hooks['execute.before'](event);
  assert.equal(await review({}),'ok');
  await assert.rejects(review({fail:true}));
  permissions.push({action:'read',resource:'*',effect:'allow'});
  await assert.rejects(review({}));
  assert.equal(created,2);
  assert.equal(removed,2);
  await hooks['execute.after'](event);
  permissions.pop();
  await assert.rejects(review({}));
});

test('Copilot checks contextual passes before consuming a native review ticket', async t=>{
  const {dir,install,connect}=workspace(t);
  install('copilot');
  const servers=json(dir,'.github/mcp.json').mcpServers;
  const parent=await connect(servers.cliff);
  const review=await connect(servers.cliff_reviewer,dir,['checkpoint']);
  const path='projects/actions.zh-CN.cliff';
  const original=['CLIFF 1.2','namespace: demo','clan: actions','source-language: en-US','target-language: zh-CN',
    '','[door]','type: label','context: "Door control"','<Action>','source: "Open"','target: "打开"','status: translated',
    '','[road]','type: label','context: "Traffic update"','<State>','source: "Open"','target: "打开！"','status: translated',''].join('\n');
  writeFileSync(join(dir,path),original);
  const args={tasks:[{path}],audit:true,native:true};
  const state=await call(parent,'apply',args);
  let next=state;
  const meanings=['Open the door','Traffic can pass'];
  for(const [index,meaning] of meanings.entries()) {
    const ticket=next.spawn[0].prompt;
    const blind=await call(review,'checkpoint',{ticket});
    assert.equal(blind.data.sourceOnly,true);
    assert.deepEqual(blind.data.items.map(row=>row.id),['1']);
    assert.equal(blind.data.items[0].context,index?'Traffic update':'Door control');
    assert.doesNotMatch(JSON.stringify(blind.data),/打开|demo.actions|target|brief/);
    const row={id:'1',meaning};
    await call(review,'checkpoint',{ticket,answer:JSON.stringify({results:[row,row]})},'PROTECTED');
    await call(review,'checkpoint',{ticket,answer:JSON.stringify({results:[row]})});
    next=await call(parent,'checkpoint',{run:state.run});
  }
  for(const group of ['door','road']){
    assert.equal(next.spawn?.length,1,JSON.stringify(next));
    const ticket=next.spawn[0].prompt;
    const {instructions,data}=await call(review,'checkpoint',{ticket});
    const [id]=data.senseCheck.ids;
    assert.equal(id.split('.')[2],group);
    assert.match(instructions,/intent.*effect/);
    assert.equal(data.items[0].sourceReading,meanings[group==='door'?0:1]);
    assert.equal(data.items.length,1);
    const submit=(row,error)=>call(review,'checkpoint',{ticket,answer:JSON.stringify({results:[{id,...row}]})},error);
    if(group==='door'){
      await submit({decision:'pass'},'PROTECTED');
      const sense={cue:'door',intent:'open door',effect:'open door'};
      await submit({decision:'pass',sense:{...sense,cue:' '}},'PROTECTED');
      await submit({decision:'pass',sense:{...sense,effect:'“打开！”'}},'PROTECTED');
      await submit({decision:'pass',sense});
    } else {
      await call(review,'checkpoint',{ticket,answer:JSON.stringify({results:[]})},'PROTECTED');
      await submit({id:'unknown',decision:'block',reason:'Wrong sense.'},'PROTECTED');
      await submit({decision:'fix',target:'通行',reason:'Road status.'},'PROTECTED');
      await submit({decision:'block',reason:'Describes an action instead of road status.'});
    }
    next=await call(parent,'checkpoint',{run:state.run});
  }
  assert.equal(next.done,true);
  assert.equal(next.passed,false);
  assert.equal(next.files[0].findings[0].id,'demo.actions.road.State');
  assert.equal(read(dir,path),original);
});
