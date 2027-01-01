import assert from 'node:assert/strict';
import {execFile,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';

const installer=fileURLToPath(new URL('../../../cliff-translation-kit.mjs',import.meta.url));
const path='projects/menu.zh-CN.cliff';
function* workflow() {
  const report=yield ['validate',{path}];
  assert.equal(report.reviewChannel,'native');
  const result=yield ['apply',{tasks:[{path}]}];
  assert.ok(result.verified);
  assert.equal(result.translationChannel,'native');
  assert.equal(result.files[0].review.channel,'native');
  assert.equal(result.files[0].review.rounds,2);
}
const host='opencode';
test(host+' CLI delegates only to a tool-free reviewer',async t=>{
  const root=mkdtempSync(join(tmpdir(),'cliff-'+host+'-')),cwd=join(root,'workspace');
  t.after(()=>rmSync(root,{recursive:true,force:true,maxRetries:5}));
  const env={PATH:process.env.PATH,OPENCODE_DISABLE_AUTOUPDATE:'1',OPENCODE_DISABLE_MODELS_FETCH:'1',
    OPENCODE_DISABLE_DEFAULT_PLUGINS:'1',OPENCODE_DISABLE_LSP_DOWNLOAD:'1',DO_NOT_TRACK:'1',
    npm_config_registry:'http://127.0.0.1:1',BUN_CONFIG_REGISTRY:'http://127.0.0.1:1',npm_config_fetch_retries:'0'};
  for(const key of ['SystemRoot','ComSpec','PATHEXT','WINDIR','SystemDrive','ProgramFiles']) if(process.env[key])env[key]=process.env[key];
  for(const key of ['HOME','USERPROFILE','APPDATA','LOCALAPPDATA','TEMP','TMP','TMPDIR','XDG_CACHE_HOME',
    'XDG_CONFIG_HOME','XDG_DATA_HOME','XDG_STATE_HOME']) mkdirSync(env[key]=join(root,key));
  execFileSync(process.execPath,[installer,'install',host,cwd],{env,cwd:root,timeout:15000});
  writeFileSync(join(cwd,path),'CLIFF 1.2\nnamespace: demo\nclan: night\nsource-language: en-US\ntarget-language: zh-CN\n\n[menu]\ntype: prompt\n<Start>\nsource: "Start"\nstatus: initial\n');
  let error,completed=false,index=0,reviews=0;
  const script=workflow(),prefix='cliff_';
  const server=createServer(async(req,res)=>{
    if(req.method!=='POST')return res.end('{"data":[]}');
    let raw='',text='OK',call;
    for await(const chunk of req)raw+=chunk;
    try {
      const {messages,tools=[]}=JSON.parse(raw);
      const names=tools.map(t=>t.function.name);
      const content=messages.map(m=>typeof m.content==='string'?m.content:m.content?.map(x=>x.text).join('')).join('\n');
      const latest=messages.at(-1);
      const last=typeof latest.content==='string'?latest.content:latest.content?.map(x=>x.text).join('');
      if(content.includes('Translate only the assigned items')) {
        assert.deepEqual(names.filter(n=>n!=='invalid'),[]);
        assert.doesNotMatch(content,/TRANSLATOR_ONLY/);
        const payload=JSON.parse(last);
        const {items,stage}=payload.data;
        text=JSON.stringify({changes:[{id:items[0].id,target:stage==='revise'?'开始':'停止'}]});
      } else if(content.includes('Independently review each translation')) {
        assert.deepEqual(names.filter(n=>n!=='invalid'),[]);
        assert.doesNotMatch(content,/TRANSLATOR_ONLY|cliff_read_batch|mcp__cliff__scan/);
        const payload=JSON.parse(last);
        const {id,target}=payload.data.items[0];
        assert.equal(target,reviews++?'开始':'停止');
        text=JSON.stringify({results:[target==='停止'?{id,decision:'fix',reason:'Opposite',target:'开始'}:{id,decision:'pass'}]});
      } else if(names.includes(prefix+'validate') && !error) {
        assert.ok(!names.some(n=>/task|delegate|agent/i.test(n)));
        const result=latest.role==='tool'?JSON.parse(last):undefined;
        if(result?.code) throw Error(JSON.stringify(result));
        const step=script.next(result);
        if(step.done)completed=true;
        else call=step.value;
      }
    } catch(e){ error??=e; }
    res.writeHead(200,{'Content-Type':'text/event-stream'});
    const delta=call?{role:'assistant',tool_calls:[{index:0,id:'call_'+index++,type:'function',
      function:{name:prefix+call[0],arguments:JSON.stringify(call[1])}}]}:{role:'assistant',content:text};
    for(const choice of [{delta,finish_reason:null},{delta:{},finish_reason:call?'tool_calls':'stop'}]){
      res.write('data: '+JSON.stringify({id:'chatcmpl-local',object:'chat.completion.chunk',created:Math.floor(Date.now()/1000),
        model:'fixture',choices:[{index:0,...choice}]})+'\n\n');
    }
    res.end('data: [DONE]\n\n');
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const baseURL='http://127.0.0.1:'+server.address().port+'/v1';
  {
    const file=join(cwd,'.opencode/opencode.json'),config=JSON.parse(readFileSync(file));
    config.provider={test:{npm:'@ai-sdk/openai-compatible',name:'test',options:{baseURL,apiKey:'dummy'},models:{fixture:{name:'fixture'}}}};
    config.enabled_providers=['test'];
    writeFileSync(file,JSON.stringify(config));
  }
  const args=['run',...(process.env.OPENCODE_TEST_ENTRY?['--standalone']:[]),'--agent','cliff','--model','test/fixture','TRANSLATOR_ONLY'];
  const exe=process.env.OPENCODE_TEST_ENTRY||'opencode';
  const run=promisify(execFile)(exe,args,{cwd,env,timeout:45000,windowsHide:true});
  // The Windows desktop sidecar can keep its private server alive after stdout completes.
  let stopped=false;
  if(process.env.OPENCODE_TEST_ENTRY && process.platform==='win32') {
    run.child.stdout.on('data',chunk=>{
      if(completed && chunk.toString().trim()==='OK') stopped=run.child.kill();
    });
  }
  run.child.stdin.end();
  const {stdout,stderr}=await run.catch(e=>{if(stopped && e.signal==='SIGTERM')return e;throw error??Error(e.message+' '+e.stdout?.slice(-500)+' '+e.stderr?.slice(-500));});
  if(error)throw error;
  assert.ok(completed,stdout.slice(-600)+stderr.slice(-800));
  assert.equal(reviews,2);
  assert.match(readFileSync(join(cwd,path),'utf8'),/target: "开始"/);
});
