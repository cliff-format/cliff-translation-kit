import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {Client, StdioClientTransport, z} from '../vendor/dependencies.mjs';
import {definitionsFor} from '../schema.mjs';
import {promptFor} from '../profiles.mjs';
import {standards} from '../standards.mjs';

const source = fileURLToPath(new URL('../../../cliff-translation-kit.mjs', import.meta.url));
const profiles = ['codex', 'antigravity', 'antigravity-app', 'dsh', 'opencode', 'mcp', 'copilot', 'grok','grok-ui','copilot-ui'];
const run = (script, ...args) => execFileSync(process.execPath, [script, ...args],
  {cwd:tmpdir(), encoding:'utf8', windowsHide:true, timeout:15000});

// Launch the installed entry point with the arguments the host would supply.
function endpoint(profile, dir, installer) {
  const read = file => readFileSync(join(dir, file), 'utf8');
  const json = file => JSON.parse(read(file));
  switch (profile) {
    case 'codex': {
      const env = {CODEX_MCP_NODE_PATH:process.execPath};
      return process.platform === 'win32'
        ? {command:join(process.env.SystemRoot, 'System32', 'cmd.exe'), args:['/d', '/c', '.codex\\runtime\\launch.cmd'], env}
        : {command:'./.codex/runtime/launch', args:[], env};
    }
    case 'antigravity': {
      const plugin = '.agents/plugins/cliff';
      const {command, args} = json(plugin + '/mcp_config.json').mcpServers.tools;
      return {command, args:args.map(arg => arg.replace('${PLUGIN_ROOT}', () => join(dir, plugin)))};
    }
    case 'antigravity-app':
      return JSON.parse(read('.agents/agents/cliff-translator.md').match(/^mcpServers: (.*)$/m)[1])[0];
    case 'dsh': {
      const [, command, args] = read('.dsh/cliff.yml').match(/command: (\S+)\s+args: \[(.*)\]/);
      return {command, args:args.split(/,\s*/)};
    }
    case 'copilot-ui':
    case 'copilot':
      return json('.github/mcp.json').mcpServers.cliff;
    case 'grok-ui': {
      const {command,args}=json('.cursor/mcp.json').mcpServers.cliff;
      return {command,args:args.map(arg=>arg.replace('${workspaceFolder}',()=>dir))};
    }
    case 'grok': {
      const config = read('.grok/config.toml');
      const command = JSON.parse(config.match(/^command = (.+)$/m)[1]);
      const args = JSON.parse(config.match(/^args = (.+)$/m)[1]);
      return {command, args};
    }
    case 'opencode': {
      const [command, ...args] = json('.opencode/opencode.json').mcp.cliff.command;
      return {command, args};
    }
    case 'mcp':
      return JSON.parse(run(installer, 'config', profile, dir)).mcpServers.cliff;
  }
}

const folder = 'projects';
const path = folder + '/beacon.zh-CN.cliff';
const glossary = folder + '/terms.zh-CN.cliff';
const fixture = [
  'CLIFF 1.2', 'namespace: demo', 'clan: beacon', 'source-language: en-US', 'target-language: zh-CN',
  '', '[dock]', 'type: label', '', '<Arrival>', 'format: mf2', 'max-width: 30',
  'source: "Welcome to Moon Pier, {$name}!"', 'status: initial',
  '', '<Anchor>', 'source: "Anchor"', 'target: "锚"', 'status: reviewed',
  '', '<Silence>', 'source: "Silent mode"', 'target: ""', 'status: initial', ''
].join('\n');

async function translate(client, dir, runTask, workers) {
  const channel=runTask?'native':'sampling';
  async function dispatch(args) {
    if(!runTask) return call('apply',args);
    let state=await call('apply',{...args,native:true});
    for(let step=0; !state.done && step<12; step++) {
      if(!workers) assert.match(state.next,/Task/);
      for(const entry of state.spawn) {
        const {prompt:ticket,agent_type:role}=workers?entry:{prompt:entry.ticket,agent_type:entry.role};
        const worker=workers?.[role]??client;
        const {data,instructions,role:assigned}=await call('checkpoint',{ticket},undefined,worker);
        assert.equal(assigned,role);
        assert.equal(role,data.stage?'cliff-draft':'cliff-reviewer');
        const answer=runTask(data,instructions);
        assert.deepEqual(await call('checkpoint',{ticket,answer},undefined,worker),{submitted:true});
      }
      state=await call('checkpoint',{run:state.run});
    }
    assert.equal(state.done,true);
    return state;
  }
  async function call(name, args, error, connection=client) {
    const result = await connection.callTool({name, arguments:args});
    const raw = result.content[0].text;
    assert.equal(Boolean(result.isError), Boolean(error), name + ' ' + raw);
    const data = JSON.parse(raw);
    if (error) assert.equal(data.code, error);
    return data;
  }

  const {files} = await call('scan', {folder});
  assert.deepEqual(files.map(f => [f.path, f.pending, f.reviewed, f.held]), [[path, 1, 1, 1]]);
  const first = await call('read_batch', {path});
  const term = {id:'MoonPier', source:'Moon Pier', target:'月影码头', type:'proper-noun', context:'Harbor landmark'};
  const linked = await call('glossary', {path, glossary, revision:first.revision, authorized:true, terms:[term]});
  assert.ok(linked.saved && linked.newLink && linked.added === 1);
  const wrong=await call('read_batch',{path:glossary,view:'all'});
  const stale=await call('glossary',{path,glossary,revision:wrong.revision,authorized:true,terms:[term]},'STALE_BATCH');
  assert.equal(stale.path,path);
  assert.ok(stale.recovery.includes(path));

  await call('apply',{path,revision:first.revision,changes:[{id:first.items[0].id,target:'绕过'}]},'INVALID_ARGUMENTS');
  await call('apply',{tasks:[{path,ids:['demo.beacon.dock.Anchor'],revise:true}]},'PROTECTED');
  await call('checkpoint',{verify:path},'INVALID_ARGUMENTS');
  const source='projects/source.mdx',output='projects/translated.mdx';
  writeFileSync(join(dir,source),'Choose {label} now.');
  const tasks=[{path,samples:[{id:first.items[0].id,cases:[{name:'月影一号'}]}]},
    {path:source,output,to:'zh-CN'}];
  const plan=await call('apply',{tasks,dry_run:true});
  assert.ok(plan.preview);
  const report=await dispatch({tasks,brief:'Ferry UI'});
  assert.equal(report.translationChannel,channel);
  assert.equal(report.reviewChannel,channel);
  assert.ok(report.verified,JSON.stringify(report));
  assert.equal(report.files[0].review.rounds,2);
  assert.equal(report.files[0].review.revisionCount,1);
  assert.equal(report.files[0].held,1);
  assert.equal(report.files[0].cases,3);
  assert.match(readFileSync(join(dir,path),'utf8'),/欢迎抵达月影码头/);
  assert.equal(readFileSync(join(dir,output),'utf8'),'选择 {label} 立即。');
  assert.equal(readFileSync(join(dir,source),'utf8'),'Choose {label} now.');
  const uncertain='projects/labels.md',copy='projects/labels.zh-CN.md';
  writeFileSync(join(dir,uncertain),'# Crane\n\nOpen\n');
  const partial=await dispatch({tasks:[{path:uncertain,to:'zh-CN',output:copy}],brief:'Image missing'});
  assert.equal(partial.verified,false);
  assert.equal(partial.files[0].savedVerified,true);
  assert.equal(partial.files[0].review.reviewed,1);
  assert.equal(readFileSync(join(dir,copy),'utf8'),'# Crane\n\n打开\n');
  const [question]=partial.files[0].blocked;
  const resumed=await dispatch({tasks:[{path:copy,to:'zh-CN',ids:[question.id]}],brief:'Confirmed bird'});
  assert.ok(resumed.verified,JSON.stringify(resumed));
  assert.equal(readFileSync(join(dir,copy),'utf8'),'# 鹤\n\n打开\n');
  assert.equal(readFileSync(join(dir,uncertain),'utf8'),'# Crane\n\nOpen\n');
  return call('checkpoint',{folder,append:'Verified Arrival'});
}

test('installed profiles support a complete synthetic translation over stdio', async t => {
  const temp = mkdtempSync(join(tmpdir(), 'cliff-workflow-'));
  t.after(() => rmSync(temp, {recursive:true, force:true, maxRetries:5}));
  const installer = join(temp, 'install.mjs');
  run(source, 'build', installer);
  for (const profile of profiles) {
    await t.test(profile, async sub => {
      const dir = join(temp, '翻译 # ' + profile);
      const adapter=profile.replace(/-ui$/,'');
      run(installer, 'install', adapter, dir);
      writeFileSync(join(dir, path), fixture);
      const client = new Client({name:'workflow-test', version:'1'},{capabilities:{sampling:{}}});
      const requests=[];
      client.setRequestHandler(z.object({method:z.literal('sampling/createMessage'),params:z.any()}),({params})=>{
        assert.notEqual(profile,'copilot-ui','Native dispatch must skip sampling');
        assert.equal(params.includeContext,'none');
        assert.equal(params.messages.length,1);
        assert.equal(params.tools,undefined);
        const text=simulate(JSON.parse(params.messages[0].content.text),params.systemPrompt);
        return {model:'isolated-test',role:'assistant',content:{type:'text',text}};
      });
      function simulate(data,instructions) {
        const {items}=data;
        assert.ok(['Ferry UI','Image missing','Confirmed bird'].includes(data.brief));
        assert.ok(instructions.includes(standards));
        requests.push(data);
        let value;
        if(data.stage) {
          assert.match(instructions,/cliff-translator/);
          if(data.brief==='Image missing') {
            value={changes:items.map(({source,id})=>source==='Crane'?{id,blocked:'Bird or machine?'}:{id,target:' 打开 '})};
          } else if(data.brief==='Confirmed bird') {
            assert.equal(items.length,1);
            assert.equal(items[0].source,'Crane');
            value={changes:[{id:items[0].id,target:'鹤'}]};
          } else if(data.kind==='cliff'){
            assert.equal(data.terms[0].target,'月影码头');
            const target=data.stage==='translate'?'欢迎来到月影码头，{$name}！':items[0].suggestion.target;
            value={changes:[{id:items[0].id,target,cases:[{name:'Lina'},{name:'小舟'}]}]};
          }else value={changes:items.map(({id},i)=>({id,target:i?' 立即。':'选择 '}))};
        } else {
          assert.match(instructions,/Independently review/);
            if(data.kind==='cliff')assert.ok(items[0].rendered.some(s=>s.includes('月影一号')));
            if(data.kind==='mdx')assert.deepEqual(data.inlinePairs,[{ids:['t1','t2'],
              source:'Choose {label} now.',target:'选择 {label} 立即。'}]);
          value={results:items.map(({id,target})=>target.startsWith('欢迎来到')
            ? {id,decision:'fix',reason:'Use arrival terminology',target:target.replace('来到','抵达')}
            : {id,decision:'pass'})};
        }
        return JSON.stringify(value);
      }
      sub.after(()=>client.close());
      await client.connect(new StdioClientTransport({cwd:dir, ...endpoint(profile, dir, installer)}));
      assert.equal(client.getServerVersion().name, 'cliff');
      assert.equal(client.getServerVersion().title, 'CLIFF Translation Kit');
      assert.deepEqual(await client.listTools(), {tools:definitionsFor(adapter)});
      assert.equal(client.getInstructions(), profile === 'mcp' ? promptFor('mcp') : undefined);
      let workers;
      if(profile==='copilot-ui') {
        workers={};
        const servers=JSON.parse(readFileSync(join(dir,'.github/mcp.json'),'utf8')).mcpServers;
        for(const role of ['cliff-draft','cliff-reviewer']) {
          const worker=workers[role]=new Client({name:role,version:'1'});
          sub.after(()=>worker.close());
          await worker.connect(new StdioClientTransport({cwd:dir,...servers[role.replace('-','_')]}));
        }
      }
      await translate(client,dir,profile.endsWith('-ui')?simulate:undefined,workers);
      assert.equal(requests.length,10);
      assert.deepEqual(requests.slice(-4).map(r=>r.brief),['Image missing','Image missing','Confirmed bird','Confirmed bird']);
      await client.close();
      const connection=endpoint(profile,dir,installer);
      const review=new Client({name:'no-channel',version:'1'});
      sub.after(()=>review.close());
      const env={...connection.env,CLIFF_REVIEWER:'off',CLIFF_TRANSLATOR:'off'};
      await review.connect(new StdioClientTransport({cwd:dir,...connection,env}));
      const result=await review.callTool({name:'validate',arguments:{path}});
      const report=JSON.parse(result.content[0].text);
      assert.equal(report.reviewChannel,'unavailable');
      assert.equal(report.readback.review.channel,profile.endsWith('-ui')?'native':'sampling');
      assert.ok(report.readback.verified);
      const task={tasks:[{path:'projects/source.mdx',to:'zh-CN'}]};
      const blocked=await review.callTool({name:'apply',arguments:task});
      assert.equal(JSON.parse(blocked.content[0].text).code,'REVIEW_REQUIRED');
      await review.close();
      const program=`
        let input='';
        process.stdin.on('data',chunk=>input+=chunk).on('end',()=>{
          const {instructions,data}=JSON.parse(input);
          if(!instructions || data.items.length!==2)process.exit(1);
          const value=data.stage ? {changes:data.items.map(({id},i)=>({id,target:i?' 立即。':'选择 '}))}
            : {results:data.items.map(({id})=>({id,decision:'pass'}))};
          console.log(JSON.stringify(value));
        });`;
      const cli=new Client({name:'command-review',version:'1'});
      sub.after(()=>cli.close());
      const command=JSON.stringify([process.execPath,'-e',program]);
      await cli.connect(new StdioClientTransport({cwd:dir,...connection,
        env:{...env,CLIFF_TRANSLATOR:command,CLIFF_REVIEWER:command}}));
      const accepted=await cli.callTool({name:'apply',arguments:task});
      const summary=JSON.parse(accepted.content[0].text);
      assert.ok(summary.verified,accepted.content[0].text);
      assert.equal(summary.translationChannel,'command');
      assert.equal(summary.files[0].review.channel,'command');
    });
  }
});
