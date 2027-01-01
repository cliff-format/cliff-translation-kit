import assert from 'node:assert/strict';
import {execFile, execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {delimiter, dirname, join, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {promisify} from 'node:util';
import {promptFor} from '../profiles.mjs';
import {definitionsFor} from '../schema.mjs';

const installer = fileURLToPath(new URL('../../../cliff-translation-kit.mjs', import.meta.url));
const task = 'CLIFF offline test';
const path = 'projects/demo.zh-CN.cliff';
const original = 'CLIFF 1.2\nnamespace: game\nclan: demo\nsource-language: en-US\ntarget-language: zh-CN\n\n[menu]\ntype: label\n<Start>\nsource: "Start"\nstatus: initial\n';
const names = ['apply','checkpoint','glossary','read_batch','render','scan','validate'];
const tools = [...names.map(name => 'mcp__cliff__' + name), 'web_search'];

// Run the installed npm entry directly so a timeout stops DSH itself, even on Windows.
function executable() {
  const win = process.platform === 'win32';
  const shim = process.env.PATH.split(delimiter).map(dir => resolve(dir, win ? 'dsh.cmd' : 'dsh')).find(existsSync);
  assert.ok(shim, 'Install @deepseek-ai/dsh and put its npm executable on PATH.');
  return win ? createRequire(shim).resolve('@deepseek-ai/dsh/lib/bin.js') : realpathSync(shim);
}

function* workflow() {
  const scan = yield ['scan', {folder:'projects'}];
  assert.equal(scan.files[0].path, path);
  assert.equal(scan.files[0].pending, 1);
  const {items, revision} = yield ['read_batch', {path}];
  assert.equal(items[0].source, 'Start');
  const change = {id:items[0].id, target:'开始'};
  const preview = yield ['render', {path, ...change, cases:[{}]}];
  assert.equal(preview.outputs[0].text, change.target);
  const applied = yield ['apply', {tasks:[{path}], dry_run:true}];
  assert.equal(applied.files[0].count,1);
  assert.ok(applied.preview);
  const glossary = yield ['glossary', {path, revision, glossary:'projects/terms.zh-CN.cliff',
    authorized:true, dry_run:true, terms:[{id:'Start', source:'Start', target:'开始', type:'verb', context:'Menu button.'}]}];
  assert.equal(glossary.added, 1);
  assert.equal(glossary.saved, false);
  const notes = yield ['checkpoint', {folder:'projects'}];
  assert.equal(notes.text, '');
  const checked = yield ['validate', {path}];
  assert.equal(checked.valid, true);
  assert.equal(checked.warnings, 0);
  assert.equal(checked.reviewChannel,'native');
  const final=yield ['apply',{tasks:[{path}]}];
  assert.equal(final.verified,true);
  assert.equal(final.translationChannel,'native');
  assert.equal(final.files[0].review.channel,'native');
  assert.equal(final.files[0].review.rounds,2);
}

// Stream one Messages response. Only the real tool results advance the workflow.
function reply(res, index, call, text='CLIFF OK') {
  const event = (type, fields) => res.write('event: ' + type + '\ndata: ' + JSON.stringify({type, ...fields}) + '\n\n');
  res.writeHead(200, {'content-type':'text/event-stream'});
  event('message_start', {message:{id:'msg_' + index, role:'assistant', type:'message', content:[], usage:{input_tokens:1}}});
  event('content_block_start', {index:0, content_block:call
    ? {type:'tool_use', id:'call_' + index, name:'mcp__cliff__' + call[0], input:{}}
    : {type:'text', text:''}});
  event('content_block_delta', {index:0, delta:call
    ? {type:'input_json_delta', partial_json:JSON.stringify(call[1])}
    : {type:'text_delta', text}});
  event('content_block_stop', {index:0});
  event('message_delta', {delta:{stop_reason:call ? 'tool_use' : 'end_turn'}, usage:{output_tokens:1}});
  event('message_stop');
  res.end();
}

test('DSH delegates only to isolated tool-free review and rechecks corrections', async t => {
  const bin = executable();
  const root = mkdtempSync(join(tmpdir(), 'cliff-dsh-'));
  t.after(() => rmSync(root, {recursive:true, force:true, maxRetries:5}));
  const cwd = join(root, 'workspace');
  const env = {PATH:dirname(process.execPath) + delimiter + process.env.PATH,
    DSH_TELEMETRY_DISABLED:'1', DSH_TELEMETRY_MODE:'DISABLED', DEEPSEEK_API_KEY:'dummy-loopback-only'};
  for (const key of ['SystemRoot','ComSpec','PATHEXT','WINDIR','SystemDrive']) {
    if (process.env[key]) env[key] = process.env[key];
  }
  for (const key of ['HOME','USERPROFILE','APPDATA','LOCALAPPDATA','TEMP','TMP','TMPDIR','XDG_CACHE_HOME',
    'XDG_CONFIG_HOME','XDG_DATA_HOME','DSH_HOME','DSH_AGENTS_HOME']) {
    env[key] = join(root, key);
    mkdirSync(env[key]);
  }
  execFileSync(process.execPath, [installer, 'install', 'dsh', cwd], {env, cwd:root, timeout:10000});
  const prompt = promptFor('dsh');
  const definitions = definitionsFor('dsh');
  assert.equal(readFileSync(join(cwd, '.dsh/translator.md'), 'utf8'), prompt);
  assert.match(prompt, /mcp__cliff__read_batch/);
  assert.doesNotMatch(prompt, /\b(?:Codex|Antigravity|OpenCode|tool_search|call_mcp_tool|webfetch|search_web)\b/i);
  writeFileSync(join(cwd, path), original);
  for (const dir of [cwd, env.DSH_HOME]) writeFileSync(join(dir, 'AGENTS.md'), 'Unrelated instructions');
  const skill = join(cwd, '.agents/skills/sample');
  mkdirSync(skill, {recursive:true});
  writeFileSync(join(skill, 'SKILL.md'), '---\nname: sample\ndescription: Unrelated skill\n---\nSample');

  const script = workflow();
  let requests = 0, reviews=0, failure;
  const server = createServer(async (req, res) => {
    try {
      assert.equal(req.url, '/v1/messages');
      assert.equal(req.headers['x-api-key'], env.DEEPSEEK_API_KEY);
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const body = JSON.parse(Buffer.concat(chunks));
      assert.equal(body.model, 'deepseek-flash');
      assert.equal(body.thinking?.type, 'enabled');
      assert.equal(body.output_config?.effort, 'low');
      if (/^cliff-(reviewer|translator)\./.test(body.system)) {
        assert.ok(!body.tools?.length);
        assert.equal(body.messages.length,1);
        const message=body.messages[0].content.map(part=>part.text).join('');
        assert.ok(!message.includes(task));
        const data=JSON.parse(message.slice(message.indexOf('{"instructions":'),message.lastIndexOf('}')+1)).data;
        const [{id,target}]=data.items;
        if(data.stage){
          assert.match(body.system,/^cliff-translator/);
          return reply(res,200+reviews,null,JSON.stringify({changes:[{id,target:data.stage==='revise'?'开始':'停止'}]}));
        }
        assert.match(body.system,/^cliff-reviewer/);
        assert.equal(target,reviews++===0?'停止':'开始');
        const verdict=target==='停止'?{id,decision:'fix',target:'开始',reason:'opposite meaning'}:{id,decision:'pass'};
        return reply(res,100+reviews,null,JSON.stringify({results:[verdict]}));
      }
      assert.ok(body.tools?.length, 'Unexpected auxiliary request (e.g. session title)');
      assert.deepEqual(body.tools.map(tool => tool.name).sort(), tools);
      assert.equal(body.system, prompt.trim());
      const encodedPrompt = JSON.stringify(prompt.trim()).slice(1, -1);
      assert.equal(JSON.stringify(body).split(encodedPrompt).length - 1, 1, 'Duplicate DSH prompt');
      for (const {name, description, inputSchema} of definitions) {
        const tool = body.tools.find(entry => entry.name === 'mcp__cliff__' + name);
        assert.equal(tool.description, description, name + ' description');
        // Include nested field help, such as changes[].target and terms[].id.
        assert.deepEqual(tool.input_schema, inputSchema, name + ' parameters');
      }
      assert.deepEqual(body.messages[0], {role:'user', content:[{type:'text', text:task}]});
      let value;
      if (requests) {
        const result = body.messages.at(-1).content[0];
        assert.equal(result.tool_use_id, 'call_' + requests);
        assert.ok(!result.is_error, JSON.stringify(result));
        value = JSON.parse(result.content.map(block => block.text).join(''));
      }
      reply(res, ++requests, script.next(value).value);
    } catch (error) {
      failure ??= error;
      res.writeHead(400).end();
    }
  });
  t.after(() => { server.close(); server.closeAllConnections(); });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  env.DEEPSEEK_BASE_URL = 'http://127.0.0.1:' + server.address().port;
  // Fail closed if a client version ignores the configured endpoint.
  const guard = join(root, 'loopback.mjs');
  writeFileSync(guard, `import {Socket} from 'node:net';
    const connect = Socket.prototype.connect;
    Socket.prototype.connect = function (...args) {
      const opt = Array.isArray(args[0]) ? args[0][0] : args[0];
      if ((opt?.port != null || typeof opt === 'number') && (opt.host ?? args[1]) !== '127.0.0.1')
        throw new Error('DSH integration test only allows loopback');
      return connect.apply(this, args);
    };`);
  env.NODE_OPTIONS = '--import=' + pathToFileURL(guard).href;
  const {stdout} = await promisify(execFile)(process.execPath, [bin, 'headless', '--patch', '.dsh/cliff.yml', task],
    {cwd, env, timeout:60000, killSignal:'SIGKILL', windowsHide:true}).catch(error => { throw failure ?? error; });
  assert.ifError(failure);
  assert.equal(stdout.trim(), 'CLIFF OK');
  assert.equal(requests, names.length + 2);
  assert.equal(reviews,2);
  assert.deepEqual(readdirSync(join(cwd, 'projects')).sort(), ['.translation','demo.zh-CN.cliff']);
  assert.equal(readFileSync(join(cwd, path), 'utf8'), original.replace('status: initial','target: "开始"\nstatus: translated'));
});
