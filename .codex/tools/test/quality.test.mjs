import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {Client, StdioClientTransport} from '../vendor/dependencies.mjs';
import { TranslationService } from '../service.mjs';
import { checkMessage } from '../messages.mjs';

const file = 'ui.zh-CN.cliff';
const id = 'demo.ui.group.A';
const next = 'demo.ui.group.B';
const options = {path:file};
const approve=({items})=>({results:items.map(({id})=>({id,decision:'pass'}))});
function setup(t, {format='plain', source='Go', width, extra=[], tail=[]}={}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'cliff-quality-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const set = (name, text)=>fs.writeFileSync(path.join(root,name),text);
  const get = (name=file)=>fs.readFileSync(path.join(root,name),'utf8');
  const original = ['CLIFF 1.2','namespace: demo','clan: ui','source-language: en-US',
    'target-language: zh-CN','','[group]','type: label','format: '+format,
    ...(width ? ['max-width: '+width] : []),'<A>','source: '+JSON.stringify(source),
    ...extra,'status: initial',...tail,''].join('\n');
  set(file,original);
  const s = new TranslationService(root,approve);
  const page = s.read_batch({...options,limit:1});
  const save = (target, extra={}) => s.apply({...options,revision:page.revision,
    changes:[{id,target,...extra}]});
  return {s,page,set,get,save,original,root};
}

test('readback follows saved IDs across pages, restarts and revisions',async t=>{
  const {s,root,page,get,set}=setup(t,{tail:['<B>','source: "Stop"','status: initial']});
  const edit=(revision,id,target,revise=false)=>s.apply({...options,revision,changes:[{id,target}],revise});
  assert.equal(edit(page.revision,id,'走').readback.reopened,0);
  const second=s.read_batch(options);
  assert.deepEqual(edit(second.revision,next,'停').readback.missing,[id,next]);
  s.read_batch({...options,view:'all',offset:1});
  const unfinished=s.validate(options).readback;
  assert.deepEqual(unfinished.missing,[id]);
  assert.equal(unfinished.offset,0);
  await assert.rejects(s.checkpoint({verify:file}),{code:'READBACK_REQUIRED'});
  const a=s.read_batch({...options,view:'all',limit:1});
  assert.equal(s.validate(options).readback.complete,true);
  assert.equal(new TranslationService(root).validate(options).readback.complete,false);
  assert.ok((await s.checkpoint({verify:file})).readback.verified);
  assert.ok(new TranslationService(root).validate(options).readback.verified);
  assert.deepEqual(edit(a.revision,id,'去',true).readback.missing,[id]);
  await assert.rejects(s.checkpoint({verify:file}),{code:'READBACK_REQUIRED'});
  set(file,get()+'\n');
  assert.equal(s.validate(options).readback.stale,true);
  await assert.rejects(s.checkpoint({verify:file}),{code:'QA_STATE'});
});

test('runtime cases survive restart, merge on verification and expire with content',async t=>{
  const {s,save,root,get,set}=setup(t,{format:'mf2',source:'Hi {$name}',width:6});
  const target='嗨{$name}';
  save(target,{cases:[{name:'A'}]});
  const other=new TranslationService(root,approve);
  other.read_batch({...options,view:'all'});
  assert.equal(other.validate(options).runtime.caseCount,1);
  other.validate({...options,samples:[{id,cases:[{name:'A'},{name:'小李'}]}]});
  assert.equal(s.validate(options).runtime.caseCount,1);
  assert.equal((await other.checkpoint({verify:file})).runtime.caseCount,2);
  const reviewer=new TranslationService(root);
  assert.equal(reviewer.validate(options).runtime.caseCount,2);
  assert.equal(reviewer.validate({...options,samples:[{id,cases:[{name:'太长了'}]}]}).valid,false);
  await assert.rejects(reviewer.checkpoint({verify:file}),{code:'VALIDATION_FAILED'});
  set(file,get().replace('嗨','嘿'));
  assert.equal(reviewer.validate(options).runtime.tested,0);
});

test('verification needs samples for edited dynamic messages without width limits',async t=>{
  const {s,save}=setup(t,{format:'mf2',source:'Hi {$name}'});
  save('嗨{$name}');
  s.read_batch({...options,view:'all'});
  await assert.rejects(s.checkpoint({verify:file}),{code:'SAMPLES_REQUIRED'});
  s.validate({...options,samples:[{id,cases:[{name:'小李'}]}]});
  assert.ok((await s.checkpoint({verify:file})).readback.verified);
});

test('MD and MDX preserve span boundaries atomically and flag local anchor risks',t=>{
  for (const ext of ['md','mdx']) {
    const {s,get,set,root}=setup(t);
    const path='guide.'+ext;
    const source='# Start\n\nChoose **here** now. [Start](#start)\n';
    set(path,source);
    const {revision,items}=s.read_batch({path});
    const changes=items.map(({id,source})=>({id,target:source.replace('Start','开始')}));
    changes[1].target='选择';
    changes[3].target='。';
    for (const dry_run of [true,false]) {
      assert.throws(()=>s.apply({path,revision,changes,dry_run}),e=>
        e.code==='SPAN_WHITESPACE' && e.details.spans.length===2);
      assert.equal(get(path),source);
    }
    changes[1].target='选择 ';
    changes[3].target=' 。 ';
    assert.equal(s.apply({path,revision,changes,dry_run:true}).saved,false);
    assert.ok(!fs.existsSync(root+'/.translation'));
    assert.ok(s.apply({path,revision,changes}).saved);
    assert.equal(s.validate({path}).issues[0].category,'anchor');
    assert.match(get(path),/选择 \*\*here\*\* 。 /);
  }
});

test('unreadable QA records block edits without modifying translations',t=>{
  const {s,root,get,save}=setup(t);
  save('走');
  const before=get();
  const dir=path.join(root,'.translation');
  fs.writeFileSync(path.join(dir,fs.readdirSync(dir)[0]),'invalid');
  const {revision}=s.read_batch({...options,view:'all'});
  assert.equal(s.validate(options).valid,false);
  assert.throws(()=>s.apply({...options,revision,changes:[{id,target:'去'}],revise:true}),{code:'QA_STATE'});
  assert.equal(get(),before);
});

test('a read-only audit cannot write private QA data or follow a redirected record',async t=>{
  const {s,root,save,get}=setup(t);
  const dir=path.join(root,'.translation');
  s.validate(options);
  assert.ok(!fs.existsSync(dir));
  save('走');
  const record=path.join(dir,fs.readdirSync(dir)[0]);
  const before=fs.readFileSync(record,'utf8');
  s.read_batch({...options,view:'all'});
  assert.ok(s.validate(options).readback.complete);
  assert.equal(fs.readFileSync(record,'utf8'),before);
  assert.throws(()=>s.read_batch({path:'.translation/'+path.basename(record)}));
  const original=get();
  const hidden=path.join(root,'private');
  fs.renameSync(dir,hidden);
  try { fs.symlinkSync(hidden,dir,process.platform==='win32'?'junction':'dir'); }
  catch(e) {
    if (['EPERM','ENOTSUP','EACCES'].includes(e.code)) return t.diagnostic('Link creation unavailable');
    throw e;
  }
  assert.equal(s.validate(options).valid,false);
  await assert.rejects(s.checkpoint({verify:file}));
  assert.equal(get(),original);
});

test('MF1 protects each select branch and leaves the source file intact',t=>{
  const source = '{role, select, admin {Hello {name}} other {Guest}}';
  const {save,original,get} = setup(t,{format:'mf1',source});
  assert.throws(()=>save('{role, select, admin {管理员} other {访客 {name}}}'),{code:'MESSAGE_MISMATCH'});
  assert.equal(get(),original);
  assert.ok(save('{role, select, other {访客} admin {管理员 {name}}}').saved);
});

test('MF1 checks nested branches, exact cases, offsets, formats and locale-specific categories',()=>{
  const item = {id,format:'mf1',source:'{n, plural, =0 {None} one {{name}: # item} other {{name}: # items}}'};
  checkMessage(item,'{n, plural, =0 {无} other {# 个，{name}}}');
  for (const value of ['{n, plural, =0 {{name}} other {# 个}}',
    '{n, plural, offset:1 =0 {无} other {{name} # 个}}','{n, plural, other {{name} # 个}}']) {
    assert.throws(()=>checkMessage(item,value));
  }
  item.source = '{role, select, a {{n, plural, =0 {{who}} other {#}}} other {Guest}}';
  assert.throws(()=>checkMessage(item,'{role, select, a {{n, plural, =0 {无} other {# {who}}}} other {访客}}'));
  item.source = '{amount, number, ::currency/USD}';
  assert.throws(()=>checkMessage(item,'{amount, number, ::currency/EUR}'));
});

test('MF2 locks numeric precision, handles option order, and permits text reordering',t=>{
  const source = 'Score: {$amount :number minimumFractionDigits=2 maximumFractionDigits=2}';
  const {s,save,original,get} = setup(t,{format:'mf2',source});
  assert.throws(()=>save('分数：{$amount :number maximumFractionDigits=0}'),{code:'MESSAGE_MISMATCH'});
  assert.equal(get(),original);
  save('分数：{$amount :number maximumFractionDigits=2 minimumFractionDigits=2}');
  const r = s.render({...options,id,cases:[{amount:1.75}]});
  assert.equal(r.outputs[0].text,'分数：1.75');
});

test('MF2 checks declarations, markup, string selectors, numeric variants and branch inputs',()=>{
  const item = {id,format:'mf2',source:'.input {$role :string}\n.match $role\none {{Hi {$who}}}\n* {{Guest}}'};
  assert.throws(()=>checkMessage(item,item.source.replace('one {{Hi','two {{Hi')));
  assert.throws(()=>checkMessage(item,item.source.replace('Hi {$who}','Hi').replace('Guest','Guest {$who}')));
  item.source = '.input {$n :number}\n.match $n\n0 {{Zero}}\none {{One}}\n* {{{$n} units}}';
  checkMessage(item,'.input {$n :number}\n.match $n\n0 {{无}}\n* {{{$n} 个}}');
  assert.throws(()=>checkMessage(item,item.source.replace('0 {{','2 {{')));
  item.source = '.local $a = {$n :number maximumFractionDigits=2}\n{{value: {$a}}}';
  assert.throws(()=>checkMessage(item,item.source.replace('Digits=2','Digits=0')));
  item.source = '{#link href=|a|}Click{/link}';
  assert.throws(()=>checkMessage(item,'{#link href=|b|}点此{/link}'));
  checkMessage({...item,source:'{$a} then {$b}'},'{$b} 之前是 {$a}');
});

test('dynamic width requires evidence and retains known failures even if smaller inputs are supplied',t=>{
  const {s,save,get,original}=setup(t,{format:'mf2',source:'Hi {$name}',width:4});
  const target='你好{$name}';
  assert.throws(()=>save(target),{code:'SAMPLES_REQUIRED'});
  const res=s.render({...options,id,target,cases:[{name:'小林'}]});
  assert.equal(res.outputs[0].fits,false);
  assert.throws(()=>save(target),{code:'WIDTH_OVERFLOW'});
  assert.throws(()=>save(target,{cases:[{name:''}]}),{code:'WIDTH_OVERFLOW'});
  assert.throws(()=>save('嗨{$name}',{cases:[{name:'小林'}]}),{code:'WIDTH_OVERFLOW'});
  assert.equal(get(),original);
  assert.ok(save('{$name}',{cases:[{name:'小林'}]}).saved);
  const report=s.validate(options);
  assert.equal(report.valid,true);
  assert.equal(report.runtime.complete,false);
  const check=s.validate({...options,samples:[{id,cases:[{name:'很长的名字'}]}]});
  assert.equal(check.valid,false);
  assert.equal(s.validate(options).valid,false);
});

test('MF1 applies inline samples atomically and replays prior sample arguments',t=>{
  const {s,get,save,original}=setup(t,{format:'mf1',source:'{n, plural, one {# gift} other {# gifts}}',width:4});
  const target='{n, plural, other {# 件}}';
  assert.throws(()=>save(target,{cases:[{n:999}]}),{code:'WIDTH_OVERFLOW'});
  assert.equal(get(),original);
  s.render({...options,id,target:'{n, plural, other {#}}',cases:[{n:999}]});
  assert.ok(save('{n, plural, other {#}}').saved);
});

test('blank initial targets are held consistently, never translated',t=>{
  for (const format of ['plain','mf1','mf2']) {
    const {s,page,get,original}=setup(t,{format,extra:['target: ""']});
    assert.equal(s.validate(options).errors,0);
    assert.equal(page.held,1);
    assert.equal(page.items.length,0);
    const held=s.read_batch({...options,view:'held'});
    assert.throws(()=>s.apply({...options,revision:held.revision,changes:[{id,target:'a'}]}));
    assert.equal(get(),original);
  }
});

test('batch revision binds the actual page including on dry run',t=>{
  const {s,page,get,original}=setup(t,{tail:['<B>','source: "Second"','status: initial']});
  const second=s.read_batch({...options,offset:page.next});
  assert.notEqual(page.revision,second.revision);
  for(const dry_run of [true,false]){
    assert.throws(()=>s.apply({...options,revision:page.revision,dry_run,changes:[{id:next,target:'二'}]}),
      {code:'OUT_OF_BATCH'});
  }
  assert.equal(get(),original);
  assert.ok(s.apply({...options,revision:second.revision,changes:[{id:next,target:'二'}]}).saved);
});

test('validate and save agree about unchanged broken message arguments',t=>{
  const {s,page,get,original}=setup(t,{tail:['<B>','format: mf2','source: "Hi {$user}"','target: "你好 {$other}"','status: reviewed']});
  assert.equal(s.validate(options).valid,false);
  for(const dry_run of [true,false]){
    assert.throws(()=>s.apply({...options,revision:page.revision,dry_run,changes:[{id,target:'走'}]}));
  }
  assert.equal(get(),original);
});

test('MDX includes surrounding expressions without treating them as editable text',t=>{
  const {s,set,get}=setup(t);
  const read=button=>{
    set('help.mdx','Click {'+button+'} to continue.');
    return s.read_batch({path:'help.mdx'});
  };
  const a=read('saveButton'), b=read('deleteButton');
  assert.notDeepEqual(a.items,b.items);
  assert.match(JSON.stringify(b.items),/\{deleteButton\}/);
  assert.throws(()=>s.apply({path:'help.mdx',revision:b.revision,
    changes:[{id:'t1',target:'点击 {saveButton}'}]}));
  assert.equal(get('help.mdx'),'Click {deleteButton} to continue.');
});

test('oversized units and inherited context are reconstructed losslessly before write',t=>{
  for(const longSource of [false,true]){
    const text=('测试🌏再试"\\\n').repeat(9000);
    const {s,page,save}=setup(t,{source:longSource?text:'Go',
      extra:longSource?[]:['context: '+JSON.stringify(text)]});
    assert.equal(page.revision,undefined);
    assert.throws(()=>save('译文'));
    let part=page,raw='',count=0;
    for (;;) {
      assert.ok(JSON.stringify(part).length<=11000);
      assert.ok(Buffer.byteLength(JSON.stringify(part))<=20*1024);
      assert.ok(part.fragment.text.isWellFormed());
      raw+=part.fragment.text;
      assert.ok(++count<100);
      if(!part.continuation) break;
      part=s.read_batch({...options,continuation:part.continuation});
    }
    assert.equal(JSON.parse(raw).items[0][longSource?'source':'context'],text);
    assert.ok(s.apply({...options,revision:part.revision,changes:[{id,target:'译文'}]}).saved);
    let saved=s.read_batch({...options,view:'all'});
    assert.ok(saved.continuation);
    assert.equal(s.validate(options).readback.complete,false);
    while (saved.continuation) saved=s.read_batch({...options,continuation:saved.continuation});
    assert.equal(s.validate(options).readback.complete,true);
  }
});

test('CJK batches stay within the direct MCP byte limit without dropping units',t=>{
  const text='字符'.repeat(1300);
  const tail=['B','C'].flatMap(key=>['<'+key+'>','source: "'+text+'"','status: initial']);
  const {s}=setup(t,{source:text,tail});
  const page=s.read_batch(options);
  assert.deepEqual(page.items.map(item=>item.id),[id,next]);
  assert.ok(Buffer.byteLength(JSON.stringify(page))<=20*1024);
  const last=s.read_batch({...options,offset:page.next});
  assert.equal(last.items[0].source,text);
  assert.equal(last.items[0].id,'demo.ui.group.C');
  assert.equal(last.next,null);

  const large=setup(t,{source:text.repeat(3)});
  assert.ok(large.page.continuation);
  const end=large.s.read_batch({...options,continuation:large.page.continuation});
  for(const part of [large.page,end]) assert.ok(Buffer.byteLength(JSON.stringify(part))<=20*1024);
  assert.equal(JSON.parse(large.page.fragment.text+end.fragment.text).items[0].source,text.repeat(3));
  assert.ok(end.revision);
});

test('localized plural adaptation preserves unique inputs and allows spelling out one',()=>{
  const item={id,format:'mf1',source:'{n, plural, other {# 页}}'};
  checkMessage(item,'{n, plural, one {One page} other {# pages}}');
  item.source='{n, plural, one {Page {title}} other {# pages}}';
  assert.throws(()=>checkMessage(item,'{n, plural, other {# 页}}'),{code:'MESSAGE_MISMATCH'});
});

test('a saved static overflow and a sampled dynamic failure are both actionable',t=>{
  const {s,set,original}=setup(t,{width:4});
  set(file,original.replace('status: initial','target: "按钮过长"\nstatus: translated'));
  const result=s.validate(options);
  assert.equal(result.valid,false);
  assert.ok(result.issues.some(i=>i.code==='WIDTH_OVERFLOW' && i.recovery));
});

test('oversized continuations expire when the underlying input changes',t=>{
  const {s,set,page,original}=setup(t,{source:'x'.repeat(30000)});
  assert.ok(page.continuation);
  set(file,original+'\n');
  assert.throws(()=>s.read_batch({...options,continuation:page.continuation}),{code:'STALE_BATCH'});
});

test('checkpoint pagination preserves surrogate pairs and original order',t=>{
  const {s}=setup(t);
  const text='🌙'.repeat(5200);
  const {timestamp}=s.checkpoint({append:text});
  let value='',offset=0;
  do{
    const part=s.checkpoint({offset});
    assert.ok(part.text.isWellFormed());
    value+=part.text;
    offset=part.next;
  } while(offset!==null);
  assert.equal(value,timestamp+' | '+text+'\n');
});

test('MCP exposes documented schemas for seven tools and actionable argument errors',async t=>{
  const c=new Client({name:'quality',version:'1'});
  await c.connect(new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL('../server.mjs',import.meta.url))]}));
  t.after(()=>c.close());
  const {tools}=await c.listTools();
  assert.equal(tools.length,7);
  function check(schema){
    for (const [key,p] of Object.entries(schema.properties??{})){
      assert.ok(p.description,key);
      check(p);
    }
    if(schema.items)check(schema.items);
  }
  for(const tool of tools)check(tool.inputSchema);
  for(const [name,args] of [['read_batch',{path:'samples/ui.en-US.cliff',limit:0}],['scan',{folder:'..'}]]){
    const res=await c.callTool({name,arguments:args});
    assert.ok(res.isError);
    const error=JSON.parse(res.content[0].text);
    assert.ok(error.code && error.message && error.recovery);
  }
});
