import assert from 'node:assert/strict';
import {execFile, execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {delimiter, dirname, join} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {promptFor} from '../profiles.mjs';
import {definitionsFor} from '../schema.mjs';
import {Client,StdioClientTransport} from '../vendor/dependencies.mjs';

const source = fileURLToPath(new URL('../../../cliff-translation-kit.mjs', import.meta.url));
const execute = promisify(execFile);
const sample = 'projects/demo.md';

// Stream a single OpenAI-compatible tool call, or finish ancillary requests such as session titles.
function reply(res, index, call, text='OK') {
  res.writeHead(200, {'Content-Type':'text/event-stream'});
  const delta = call ? {role:'assistant', tool_calls:[{index:0, id:'call_' + index, type:'function',
    function:{name:call[0], arguments:JSON.stringify(call[1])}}]} : {role:'assistant', content:text};
  for (const choice of [{delta, finish_reason:null}, {delta:{}, finish_reason:call ? 'tool_calls' : 'stop'}]) {
    const event = {id:'chatcmpl-local', object:'chat.completion.chunk', created:Math.floor(Date.now()/1000),
      model:'local', choices:[{index:0, ...choice}]};
    res.write('data: ' + JSON.stringify(event) + '\n\n');
  }
  res.end('data: [DONE]\n\n');
}

for (const target of ['copilot', 'grok', 'grok standalone']) test(target + ' CLI discovers the agent and ' +
  (target==='grok standalone'?'scans through MCP':'reviews saved edits through a separate CLI'), async t => {
  const standalone = target === 'grok standalone';
  const host = standalone ? 'grok' : target;
  const root = mkdtempSync(join(tmpdir(), 'cliff-host-'));
  const cwd = join(root, '翻译 #1');
  const home = join(root, 'home');
  t.after(() => rmSync(root, {recursive:true, force:true, maxRetries:5}));
  const installer = join(root, 'kit.mjs');
  execFileSync(process.execPath, [source, 'build', installer], {windowsHide:true});
  if (standalone) {
    // Prove the native terminal works without desktop rules, compatibility loading or a root MCP file.
    const staging = join(root, 'staging');
    execFileSync(process.execPath, [installer, 'install', 'grok', staging], {windowsHide:true});
    mkdirSync(join(cwd, 'projects'), {recursive:true});
    cpSync(join(staging, '.grok'), join(cwd, '.grok'), {recursive:true});
  } else {
    for (const key of ['copilot','grok']) {
      execFileSync(process.execPath, [installer, 'install', key, cwd], {windowsHide:true});
    }
  }
  writeFileSync(join(cwd, sample), '# Hello\n');
  const names = definitionsFor(host).map(tool => tool.name).sort();
  const copilot = host === 'copilot';
  const prompt = promptFor(host).trim();
  let failure, scanned = false, reviews=0;
  const server = createServer(async (req, res) => {
    if (req.method === 'GET') {
      res.writeHead(200, {'Content-Type':'application/json'});
      return res.end('{"data":[]}');
    }
    try {
      let raw = '';
      req.setEncoding('utf8');
      for await (const part of req) raw += part;
      const {tools, messages} = JSON.parse(raw);
      const advertised = tools?.map(t => t.function.name).sort() ?? [];
      if(JSON.stringify(messages).includes('Translate only the assigned items') &&
        !advertised.includes('session_title') && !messages.at(-1).content.includes('<agent_reply>')){
        assert.deepEqual(advertised,[]);
        const target=JSON.stringify(messages).includes('Opposite')?'你好':'再见';
        return reply(res,4,null,JSON.stringify({changes:[{id:'t1',target}]}));
      }
      if(JSON.stringify(messages).includes('Independently review each translation') &&
        !advertised.includes('session_title') && !messages.at(-1).content.includes('<agent_reply>')){
        assert.deepEqual(advertised,[]);
        assert.ok(!JSON.stringify(messages).includes(prompt.slice(0,80)));
        const target=reviews++?'你好':'再见';
        assert.ok(JSON.stringify(messages).includes(target));
        return reply(res,3,null,JSON.stringify({results:[target==='再见'
          ? {id:'t1',decision:'fix',target:'你好',reason:'Opposite'}:{id:'t1',decision:'pass'}]}));
      }
      if (!advertised.includes(copilot ? 'cliff-scan' : 'use_tool')) return reply(res, 0);
      assert.equal(messages.map(m => m.content).join('\n').split(prompt).length, 2);
      const results = messages.filter(m => m.role === 'tool');
      if (copilot) {
        assert.deepEqual(advertised, names.map(n => 'cliff-' + n));
        if (!results.length) return reply(res, 0, ['cliff-scan', {folder:'projects'}]);
      } else {
        assert.ok(advertised.includes('search_tool'));
        assert.ok(advertised.every(n => ['search_tool','use_tool','web_search','web_fetch'].includes(n)));
        if (!results.length) return reply(res, 0, ['search_tool', {query:'cliff__scan', limit:1}]);
        const catalog = JSON.parse(results[0].content).results.find(group => group.server === 'cliff');
        assert.deepEqual(catalog.tools.map(tool => tool.tool_name), ['cliff__scan']);
        if (results.length === 1) {
          return reply(res, 1, ['use_tool', {tool_name:'cliff__scan', tool_input:{folder:'projects'}}]);
        }
      }
      assert.deepEqual(JSON.parse(results.at(-1).content).files.map(file => file.path), [sample]);
      scanned = true;
    } catch (error) {
      failure ??= error;
    }
    reply(res, 2);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const url = 'http://127.0.0.1:' + server.address().port + '/v1';
  // Only the generated test workspace is trusted. Never inherit provider credentials or user settings.
  const env = {PATH:dirname(process.execPath) + delimiter + process.env.PATH, HOME:home, USERPROFILE:home,
    LOCALAPPDATA:home, APPDATA:home, TEMP:root, TMP:root, TMPDIR:root, DO_NOT_TRACK:'1',
    COPILOT_HOME:join(home, '.copilot'), GROK_HOME:join(home,'.grok'), COPILOT_OFFLINE:'true',
    COPILOT_PROVIDER_BASE_URL:url, COPILOT_PROVIDER_TYPE:'openai', COPILOT_PROVIDER_API_KEY:'test',
    COPILOT_MODEL:'local', NO_PROXY:'127.0.0.1,localhost'};
  for (const key of ['SystemRoot','ComSpec','PATHEXT','WINDIR','ProgramFiles','SystemDrive']) {
    if (process.env[key]) env[key] = process.env[key];
  }
  mkdirSync(env.COPILOT_HOME, {recursive:true});
  mkdirSync(env.GROK_HOME, {recursive:true});
  writeFileSync(join(env.COPILOT_HOME, 'config.json'), JSON.stringify({trustedFolders:[cwd]}));
  writeFileSync(join(env.GROK_HOME, 'config.toml'),
    '[model.local]\nmodel="local"\nbase_url="' + url + '"\napi_key="test"\ncontext_window=128000\n');
  const args = copilot
    ? ['--agent','cliff-translator','--disable-builtin-mcps','--excluded-tools=skill,sql,task',
       '--deny-tool=write','--deny-tool=shell','--allow-tool=cliff(scan)']
    : ['.grok/launch.mjs','--trust','--allow','cliff__scan','-m','local'];
  const {stderr} = await execute(copilot ? 'copilot' : process.execPath, [...args,'-p','Use scan on projects'],
    {env, cwd, windowsHide:true, timeout:45000});
  if (failure) throw failure;
  assert.doesNotMatch(stderr, /hook.*error/i);
  assert.ok(scanned, 'The CLI did not return a scan result.');
  assert.equal(readFileSync(join(cwd, sample), 'utf8'), '# Hello\n');
  if(standalone)return;
  const client=new Client({name:'review-integration',version:'1'});
  try {
    const runtime=copilot?'.github':'.grok';
    if(!copilot) {
      // Pin the test provider without changing the installed review command.
      const argv=JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',
        "import {reviewCommand} from './.grok/tools/review.mjs';console.log(reviewCommand('grok'))"],{cwd,env}));
      argv.splice(1,0,'-m','local');
      env.CLIFF_REVIEWER=JSON.stringify(argv);
      env.CLIFF_TRANSLATOR=env.CLIFF_REVIEWER.replace('cliff-reviewer','cliff-translator');
    }
    await client.connect(new StdioClientTransport({cwd,env,command:process.execPath,args:[runtime+'/tools/server.mjs']}));
    const call=async(name,args)=>{
      const out=await client.callTool({name,arguments:{path:sample,...args}});
      if(failure)throw failure;
      if(out.isError)throw Error(out.content[0].text);
      return JSON.parse(out.content[0].text);
    };
    assert.equal((await call('validate')).reviewChannel,'command');
    const result=await call('apply',{path:undefined,tasks:[{path:sample,to:'zh-CN'}]});
    assert.equal(result.files[0].review.channel,'command');
    assert.ok(result.verified);
    assert.equal(reviews,2);
  } finally { await client.close(); }
});
