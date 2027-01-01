import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {TranslationService} from '../service.mjs';
import {checkMessage} from '../messages.mjs';
import {Client, StdioClientTransport} from '../vendor/dependencies.mjs';
import {fileURLToPath} from 'node:url';

const scene = 'ui/scene.zh-CN.cliff';
const terms = 'lex/terms.zh-CN.cliff';
const ids = ['room.menu.Item','room.team.Item','room.Gate'].map(s=>'studio.scene.'+s);
const resource = [
  '\uFEFFCLIFF 1.2','namespace: studio','clan: scene','source-language: en-US','target-language: zh-CN',
  'dependency: ["../lex/terms.zh-CN.cliff"]','','[room.menu]','context:: "Permanent selection"',
  'type: label','max-width: 4','emotion::','','<Item>','source: "Lock in"','# keep me','status = initial;',
  '','[room.team]','context: "Last round"','<Item>','source: "Lock in"','status: initial',
  '','[room]','type: dialogue','context: "Voice"','emotion: [urgent]','<Gate>','format: mf2',
  'source: "Hold North Gate, {$name}!"','status: initial',
  '','<Done>','source: "OK"','target: "好"','status: reviewed',
  '','<Blank>','source: "X"','target: ""','status: initial'
].join('\r\n');
const glossary = [
  'CLIFF 1.2','namespace: studio','clan: terms','source-language: en-US','target-language: zh-CN',
  'variant: glossary','','[locations]','type: proper-noun','<Gate>','source: "North Gate"',
  'target: "朔门"','status: final',''
].join('\n');

function fixture(t) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'cliff-translation-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const set=(rel,text) => {
    const name=path.join(root,rel);
    fs.mkdirSync(path.dirname(name),{recursive:true});
    fs.writeFileSync(name,text);
  };
  const get=rel=>fs.readFileSync(path.join(root,rel),'utf8');
  set(scene,resource);
  set(terms,glossary);
  return {root,get,set,s:new TranslationService(root)};
}
const change=(id,target)=>({id,target});
const update=(s,changes,opts={})=>s.apply({path:scene,revision:s.read_batch({path:scene,view:opts.revise?'all':'pending'}).revision,changes,...opts});

test('proper name echoes are scoped to their page, and glossary edits reset verification',async t=>{
  const {s,set,root}=fixture(t);
  const approve=({items})=>({results:items.map(({id})=>({id,decision:'pass'}))});
  s.reviewer=approve;
  set(scene,resource.replace('Hold North Gate, {$name}!','North Gate passed the north gate, {$name}!'));
  assert.equal(s.read_batch({path:scene,limit:2}).echoes,undefined);
  const page=s.read_batch({path:scene,offset:2});
  assert.deepEqual(page.echoes,[{id:ids[2],name:'North Gate',phrase:'north gate',approved:'朔门'}]);
  s.apply({path:scene,revision:page.revision,changes:[
    {id:ids[2],target:'朔门号过了北门，{$name}！',cases:[{name:'林'}]}]});
  s.read_batch({path:scene,view:'all'});
  assert.ok((await s.checkpoint({verify:scene})).readback.verified);
  set(terms,glossary+'\n');
  const after=new TranslationService(root,approve);
  const report=after.validate({path:scene});
  assert.equal(report.readback.verified,false);
  assert.equal(report.readback.stale,true);
  assert.equal(report.runtime.caseCount,1);
  await assert.rejects(after.checkpoint({verify:scene}),{code:'READBACK_REQUIRED'});
  after.read_batch({path:scene,view:'all'});
  assert.ok((await after.checkpoint({verify:scene})).readback.verified);
});

test('walk, inherited metadata, glossary, held states and pagination across writes',t=>{
  const {s,get}=fixture(t);
  assert.equal(s.scan({}).files.length,2);
  const first=s.read_batch({path:scene,limit:1});
  assert.equal(first.pending,3);
  assert.equal(first.held,1);
  assert.equal(first.items[0].id,ids[0]);
  assert.deepEqual(first.items[0].emotion,['objective']);
  assert.equal(s.read_batch({path:scene,view:'held'}).items[0].target,'');
  const result=update(s,[change(ids[0],'锁定')]);
  assert.equal(result.pending,2);
  assert.equal(get(scene),resource.replace('status = initial;','target: "锁定"\r\nstatus = translated;'));
  const next=s.read_batch({path:scene,offset:first.next});
  assert.equal(next.items[0].context,'Voice Last round');
  assert.equal(next.terms[0].target,'朔门');
  const rendered=s.render({path:scene,id:ids[2],target:'{$name}，守住朔门！',cases:[{name:'小林'}]});
  assert.equal(rendered.outputs[0].text,'小林，守住朔门！');
  assert.equal(s.validate({path:scene}).valid,true);
});

test('invalid, duplicate, stale, overwide and protected edits keep original bytes',t=>{
  const {s,set,get}=fixture(t);
  const initial=s.read_batch({path:scene});
  const revision=initial.revision;
  for(const bad of [
    change('Item','A'),change(ids[0],'锁定选择'),change(ids[2],'放弃朔门'),
    change(ids[2],'{$other}，守住！'),change('studio.scene.room.Blank','填'),
    change('studio.scene.room.Done','不'),change(ids[0],'')
  ]) assert.throws(()=>update(s,[change(ids[1],'集中！'),bad],{revise:true}));
  assert.throws(()=>update(s,[change(ids[0],'锁'),change(ids[0],'定')]));
  assert.equal(update(s,[change(ids[0],'锁定')],{dry_run:true}).saved,false);
  assert.equal(get(scene),resource);
  const write=()=>s.apply({path:scene,revision,changes:[change(ids[0],'锁定')]});
  set(terms,glossary+'\n');
  assert.throws(write,/Stale/);
  set(terms,glossary);
  set(scene,resource+'\n');
  assert.throws(write,/Stale/);
  assert.equal(get(scene),resource+'\n');
});

test('safe revision, quoting and exact ID behavior',t=>{
  const {s}=fixture(t);
  const plain='a\nb"c\\d';
  update(s,[change(ids[1],plain)]);
  const all=()=>s.read_batch({path:scene,view:'all'}).items;
  assert.equal(all()[1].target,plain);
  assert.throws(()=>update(s,[change(ids[1],'专心')]));
  update(s,[change(ids[1],'专心')],{revise:true});
  assert.equal(all()[1].target,'专心');
});

test('MDX protects front matter, JSX, code, links and expressions and permits a new output',t=>{
  const {s,set,get}=fixture(t);
  const md='---\ntitle: Quick start\n---\n\nimport Key from "./Key"\n\n# Save\n\nPress <Key code="x">Save</Key> {name}. [Docs](/help) '+String.fromCharCode(96)+'npm'+String.fromCharCode(96);
  set('a.mdx',md);
  const batch=s.read_batch({path:'a.mdx'});
  assert.equal(batch.items[0].source,'Save');
  const go=(target,output)=>s.apply({path:'a.mdx',revision:batch.revision,changes:[change('t1',target)],output});
  assert.throws(()=>go('[Save](https://invalid.example)'));
  assert.throws(()=>go('{other}'));
  go('保存','b.mdx');
  assert.equal(get('b.mdx'),md.replace('# Save','# 保存'));
  assert.equal(get('a.mdx'),md);
  assert.throws(()=>go('标题','b.mdx'));
  set('invalid.mdx','<div>open');
  assert.equal(s.validate({path:'invalid.mdx'}).valid,false);
});

test('full-file checks, unknown dependency and cycles',t=>{
  const {s,set}=fixture(t);
  set(scene,resource.replace('status = initial;','status: translated'));
  assert.equal(s.validate({path:scene}).valid,false);
  set(scene,resource.replace('../lex/terms.zh-CN.cliff','absent.cliff'));
  assert.equal(s.validate({path:scene}).valid,false);
  set(scene,resource);
  set(terms,glossary.replace('variant: glossary','variant: glossary\ndependency: ["../ui/scene.zh-CN.cliff"]'));
  assert.throws(()=>s.read_batch({path:scene}),/cycle/);
});

test('hidden files, links, tooling directories and traversal are excluded',t=>{
  const {s,set,root}=fixture(t);
  set('.codex/translator.md','Internal');
  set('AGENTS.md','Internal');
  set('.codex/tools/secret.md','Internal');
  set('.codex/runtime/secret.md','Internal');
  set('tools/help.md','Visible project resource');
  set('a.md','A');
  try {
    fs.linkSync(path.join(root,'a.md'),path.join(root,'b.md'));
    assert.throws(()=>s.read_batch({path:'a.md'}));
  } catch(e) {
    if (!['EPERM','ENOTSUP'].includes(e.code)) throw e;
    t.diagnostic('Host disallows hard links. Checked separately on the local host.');
  }
  for(const bad of ['../outside.md','/a.md','C:/a.md','.codex/translator.md','AGENTS.md',
    '.codex/tools/secret.md','.codex/runtime/secret.md','a.md:foo.md'])
    assert.throws(()=>s.read_batch({path:bad}));
  assert.throws(()=>s.checkpoint({folder:'..',append:'x'}));
  const record=s.checkpoint({folder:'ui',append:'1999-01-02 | ok'});
  assert.equal(s.checkpoint({folder:'ui'}).text,record.timestamp+' | ok\n');
  assert.ok(Math.abs(Date.now() - Date.parse(record.timestamp)) < 10000);
  assert.ok(s.scan({}).files.every(f=>!f.path.startsWith('.') && !/progress|secret|AGENTS/.test(f.path)));
  assert.ok(s.scan({}).files.some(f=>f.path==='tools/help.md'));
});

test('MF1 plural adaptation preserves exact cases and arguments',()=>{
  const row={id:'x',format:'mf1',source:'{n, plural, =0 {none} one {# unit} other {# units}}'};
  checkMessage(row,'{n, plural, =0 {无} other {# 个}}');
  assert.throws(()=>checkMessage(row,'{n, plural, other {# 个}}'));
  assert.throws(()=>checkMessage(row,'{a, plural, =0 {无} other {# 个}}'));
});

test('term creation, dependency, protected ID and stale glossary revision',t=>{
  const {s,set,get}=fixture(t);
  set(scene,resource.replace('dependency: ["../lex/terms.zh-CN.cliff"]\r\n',''));
  const source=s.read_batch({path:scene});
  const base={path:scene,revision:source.revision,authorized:true,glossary:'ui/terms.zh-CN.cliff',
    terms:[{id:'North',source:'North Gate',target:'朔门',type:'proper-noun',context:'Location'}]};
  assert.throws(()=>s.glossary({...base,authorized:false}));
  assert.equal(s.glossary({...base,dry_run:true}).saved,false);
  assert.equal(s.glossary(base).saved,true);
  assert.ok(get(scene).includes('dependency: ["terms.zh-CN.cliff"]\r\n'));
  const fresh=s.read_batch({path:scene});
  assert.equal(fresh.terms[0].target,'朔门');
  assert.throws(()=>s.glossary(base),/current batch/);
  assert.throws(()=>s.glossary({...base,revision:fresh.revision}));
  assert.equal(s.glossary({...base,revision:fresh.revision,
    terms:[{...base.terms[0],id:'South',source:'South Gate',target:'南门'}]}).added,1);
  assert.equal(s.read_batch({path:base.glossary}).items.length,2);
});

test('large documents return small intact batches across multiple languages',t=>{
  const {s,set}=fixture(t);
  const entries=Array.from({length:1000},(_,i)=>'<k'+i+'>\nsource: "Press button '+i+'"\nstatus: initial').join('\n\n');
  for(const locale of ['ja-JP','fr-FR']){
    const f='many.'+locale+'.cliff';
    set(f,'CLIFF 1.2\nnamespace: studio\nclan: many\nsource-language: en-US\ntarget-language: '+locale+'\n\n[items]\ntype: label\n'+entries);
    const first=s.read_batch({path:f});
    assert.equal(first.items.length,20);
    assert.equal(first.pending,1000);
    assert.equal(first.next,20);
    assert.equal(s.read_batch({path:f,offset:first.next}).items[0].id,'studio.many.items.k20');
  }
});

test('relocated MCP uses its own resources without samples or installed packages',async t=>{
  const {root,set}=fixture(t);
  const copy=path.join(root,'中文 workspace #1');
  const dir=path.join(copy,'.codex','tools');
  fs.cpSync(fileURLToPath(new URL('../',import.meta.url)),dir,{
    recursive:true,
    filter:file=>!['test','node_modules'].includes(path.basename(file))
  });
  set('中文 workspace #1/.codex/translator.md','Private');
  set('中文 workspace #1/ui/scene.zh-CN.cliff',resource);
  set('中文 workspace #1/lex/terms.zh-CN.cliff',glossary);
  const client=new Client({name:'test',version:'1'});
  const transport=new StdioClientTransport({command:process.execPath,
    cwd:os.tmpdir(),args:['--no-global-search-paths',path.join(dir,'server.mjs')]});
  await client.connect(transport);
  t.after(()=>client.close());
  const list=await client.listTools();
  for(const name of ['scan','read_batch','apply','render','validate','checkpoint','glossary'])
    assert.ok(list.tools.some(tool=>tool.name===name));
  const ok=await client.callTool({name:'scan',arguments:{}});
  assert.deepEqual(JSON.parse(ok.content[0].text).files.map(f=>f.path),[terms,scene]);
  const read=await client.callTool({name:'read_batch',arguments:{path:scene}});
  assert.equal(JSON.parse(read.content[0].text).pending,3);
  const bad=await client.callTool({name:'read_batch',arguments:{path:'../README.md'}});
  assert.equal(bad.isError,true);
});
