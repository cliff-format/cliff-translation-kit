import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';
import {Client, StdioClientTransport} from '../vendor/dependencies.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const runtime = join(root, '.codex', 'runtime');
const win = process.platform === 'win32';
const launch = './.codex/runtime/launch';
const command = win ? join(process.env.SystemRoot, 'System32', 'cmd.exe') : launch;
const args = win ? ['/d', '/c', '.codex\\runtime\\launch.cmd'] : [];
const env = {
  PATH: win ? join(process.env.SystemRoot,'System32') : runtime,
  HOME:runtime, USERPROFILE:runtime, LOCALAPPDATA:runtime, XDG_CACHE_HOME:runtime,
  ...(win ? {SystemRoot:process.env.SystemRoot, ComSpec:command} : {})
};

test('MCP config uses a relative launcher and forwards the desktop runtime', () => {
  const toml = readFileSync(join(root, '.codex', 'config.toml'), 'utf8');
  const section = toml.split('[mcp_servers.cliff]')[1].split(/\n\s*\[/)[0];
  assert.ok(section.includes('command = "' + launch + '"'));
  assert.match(section, /env_vars\s*=\s*\[[^\]]*"CODEX_MCP_NODE_PATH"/);
  assert.doesNotMatch(section, /^\s*(cwd|args)\s*=/m);
  assert.ok(!readFileSync(join(runtime,'launch'),'utf8').includes('\r'));
});

test('runtime version check agrees with package requirements', () => {
  const probe = readFileSync(join(runtime,'check.cjs'), 'utf8');
  for (const [node, expected] of [['20.19.0',1],['22.13.1',1],['22.14.0',0],['24.0.0',0],['26.0.0',0]]) {
    const mock = {versions:{node},exitCode:0};
    runInNewContext(probe, {process:mock});
    assert.equal(mock.exitCode, expected, node);
  }
});

async function checkTools(t, overrides) {
  const client = new Client({name:'portable-test', version:'1'});
  const transport = new StdioClientTransport({command, args, cwd:root, env:{...env,...overrides}});
  t.after(() => client.close());
  await client.connect(transport);
  const {tools} = await client.listTools();
  assert.deepEqual(tools.map(tool => tool.name).sort(),
    ['apply', 'checkpoint', 'glossary', 'read_batch', 'render', 'scan', 'validate']);
}

test('Codex-provided Node works with no Node on PATH', t =>
  checkTools(t, {CODEX_MCP_NODE_PATH:process.execPath}));

test('Codex discovers coordination separately from the ticket-only endpoint', async t => {
  const read = file => readFileSync(join(root,'.codex',file),'utf8');
  const config = read('config.toml');
  assert.match(config,/model_instructions_file = "session.md"/);
  assert.ok(read('session.md').length < 400);
  assert.match(read('translator.md'),/relay the user's authorization .*local assignment\.checkpoint/);
  for (const role of ['cliff-translator','cliff-reviewer']) {
    assert.match(read('agents/'+role+'.toml'),/query "assignment checkpoint" and limit 1/);
  }
  for (const channel of ['coordination','assignment']) {
    assert.ok(config.includes('CLIFF_CODEX_CHANNEL = "'+channel+'"'));
    const client = new Client({name:'desktop-test',version:'1'});
    t.after(()=>client.close());
    await client.connect(new StdioClientTransport({command,args,cwd:root,
      env:{...env,CODEX_MCP_NODE_PATH:process.execPath,CLIFF_CODEX_CHANNEL:channel}}));
    assert.equal(client.getInstructions(),undefined);
    const {tools}=await client.listTools();
    if(channel==='coordination') {
      assert.equal(tools.length,7);
      assert.ok(tools.find(tool=>tool.name==='scan').description.endsWith(read('translator.md')));
      continue;
    }
    assert.deepEqual(tools.map(tool=>tool.name),['checkpoint']);
    assert.match(tools[0].description,/Local IPC to the issuing coordinator/);
    const schema=tools[0].inputSchema;
    assert.deepEqual(Object.keys(schema.properties).sort(),['answer','offset','ticket']);
    assert.deepEqual(schema.required,['ticket']);
    const ticket='ab5de846-bab0-4133-81ff-e018ae01aa45';
    for(const [name,values,code] of [
      ['scan',{},'INVALID_ARGUMENTS'],['checkpoint',{ticket,append:'note'},'INVALID_ARGUMENTS'],
      ['checkpoint',{ticket},'PROTECTED']
    ]) {
      const result=await client.callTool({name,arguments:values});
      assert.equal(result.isError,true);
      assert.equal(JSON.parse(result.content[0].text).code,code);
    }
  }
});

test('a stale desktop path falls back to a compatible Node on PATH', t =>
  checkTools(t, {CODEX_MCP_NODE_PATH:join(runtime,'missing.exe'), PATH:dirname(process.execPath)}));

test('missing Node fails cleanly on stderr without corrupting MCP stdout', () => {
  const result = spawnSync(command, args, {cwd:root,env,encoding:'utf8',timeout:10000,windowsHide:true});
  assert.ifError(result.error);
  assert.equal(result.status,127);
  assert.equal(result.stdout,'');
  assert.match(result.stderr,/Node\.js 22\.14/);
});
