import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {TranslationService} from '../service.mjs';
import {checkedReview,independentReviewer} from '../review.mjs';

const pass=({items})=>({results:items.map(({id})=>({id,decision:'pass'}))});
const fix=(id,target)=>({results:[{id,target,decision:'fix',reason:'Wrong meaning'}]});

function setup(t,reviewer,source='Choose',path='help.mdx') {
  const root=mkdtempSync(join(tmpdir(),'cliff-review-'));
  t.after(()=>rmSync(root,{recursive:true,force:true,maxRetries:4}));
  const service=new TranslationService(root,reviewer);
  const read=()=>readFileSync(join(root,path),'utf8');
  const set=value=>writeFileSync(join(root,path),value);
  set(source);
  const edit=(target,cases)=>{
    const {revision,items}=service.read_batch({path,view:'all'});
    service.apply({path,revision,changes:[{id:items[0].id,target,cases}]});
    service.read_batch({path,view:'all'});
  };
  const verify=()=>service.checkpoint({verify:path,append:'Approved'});
  return {root,service,read,set,edit,verify,path};
}

test('ordinary progress and technical validation cannot certify a missing reviewer',async t=>{
  const {service,edit,path,verify,read}=setup(t);
  edit('选择');
  service.checkpoint({append:'Done'});
  await assert.rejects(verify(),{code:'REVIEW_REQUIRED'});
  assert.equal(read(),'选择');
  const report=service.validate({path});
  assert.ok(report.valid && report.readback.complete && !report.readback.verified);
  assert.doesNotMatch(service.checkpoint({}).text,/Approved/);
});

test('reject missing, duplicate, foreign, malformed, blocked and unchanged verdicts',async t=>{
  for(const results of [[],[{id:'t1',decision:'pass'},{id:'t1',decision:'pass'}],
    [{id:'t1',decision:'fix',target:'错误'}],[{id:'t2',decision:'pass'}],
    [{id:'t1',decision:'block',reason:'Ambiguous'}],fix('t1','选择').results]) {
    const {service,edit,path,verify,read}=setup(t,()=>({results}));
    edit('选择');
    await assert.rejects(verify(),e=>['REVIEW_BLOCKED','REVIEW_REQUIRED'].includes(e.code));
    assert.equal(read(),'选择');
    assert.equal(service.validate({path}).readback.verified,false);
    assert.equal(service.checkpoint({}).text,'');
  }
});

test('in-place prose keeps the original across a restart and every automatic correction',async t=>{
  const {root,edit,path,read}=setup(t);
  edit('取消');
  const targets=[];
  const s=new TranslationService(root,({items:[row]})=>{
    assert.equal(row.source,'Choose');
    assert.equal(row.target,read());
    targets.push(row.target);
    return row.target==='取消' ? fix(row.id,'选择') : pass({items:[row]});
  });
  s.read_batch({path});
  const {readback}=await s.checkpoint({verify:path});
  assert.deepEqual(targets,['取消','选择']);
  assert.ok(readback.verified);
  assert.deepEqual(readback.review.revised,['t1']);
  assert.equal(new TranslationService(root).validate({path}).readback.review.rounds,2);
});

test('old technical-only verification is invalid and absent prose originals fail closed',async t=>{
  const {root,edit,path}=setup(t);
  edit('选择');
  const dir=join(root,'.translation');
  const state=join(dir,readdirSync(dir)[0]);
  const qa=JSON.parse(readFileSync(state,'utf8'));
  delete qa.originals;
  writeFileSync(state,JSON.stringify({...qa,format:1,verified:true,read:qa.tracked}));
  const upgraded=new TranslationService(root,pass);
  assert.equal(upgraded.validate({path}).readback.verified,false);
  await assert.rejects(upgraded.checkpoint({verify:path}),{code:'REVIEW_SOURCE_REQUIRED'});
});

test('reject concurrent changes instead of overwriting them',async t=>{
  const {edit,verify,set,read}=setup(t,async ()=>{
    set('External edit');
    return fix('t1','选择');
  });
  edit('取消');
  await assert.rejects(verify(),{code:'STALE_BATCH'});
  assert.equal(read(),'External edit');
});

test('previously accepted entries remain read-only during later delivery',async t=>{
  const {service,path,edit,verify,read}=setup(t,pass,'Choose\n\nWait');
  edit('选择');
  await verify();
  const page=service.read_batch({path});
  service.apply({path,revision:page.revision,changes:[{id:'t2',target:'等待'}]});
  service.read_batch({path});
  service.reviewer=({items})=>{
    assert.deepEqual(items.map(x=>x.editable),[false,true]);
    return {results:[...fix('t1','重写').results,{id:'t2',decision:'pass'}]};
  };
  await assert.rejects(verify(),{code:'PROTECTED'});
  assert.equal(read(),'选择\n\n等待');
});

test('review corrections respect span edges, structure and sampled dynamic widths',async t=>{
  for(const target of ['点击','**点击** ']) {
    const {edit,verify,read}=setup(t,()=>fix('t1',target),'Click {button}');
    edit('选择 ');
    await assert.rejects(verify(),e=>['SPAN_WHITESPACE','STRUCTURE_CHANGED'].includes(e.code));
    assert.equal(read(),'选择 {button}');
  }
  const source=['CLIFF 1.2','namespace: demo','clan: game','source-language: en-US','target-language: zh-CN',
    '','[menu]','type: label','<Hello>','format: mf2','max-width: 6','source: "Hi {$name}"','status: initial',''].join('\n');
  const {edit,verify,read}=setup(t,({items})=>fix(items[0].id,'你好{$name}'),source,'game.zh-CN.cliff');
  edit('嗨{$name}',[{name:'小李'}]);
  const before=read();
  await assert.rejects(verify(),{code:'WIDTH_OVERFLOW'});
  assert.equal(read(),before);
});

test('a repeated disagreement stops after three reviews without claiming delivery',async t=>{
  let calls=0;
  const {edit,verify,service,path}=setup(t,()=>fix('t1',++calls%2?'选定':'选择'));
  edit('选择');
  await assert.rejects(verify(),{code:'REVIEW_BLOCKED'});
  assert.equal(calls,3);
  assert.equal(service.validate({path}).readback.verified,false);
  assert.equal(service.checkpoint({}).text,'');
});

test('review uses the complete scope and never commits a partial multi-page decision',async t=>{
  let pages=0;
  const {service,path,read}=setup(t,request=>{
    pages++;
    const res=pass(request);
    if(pages===1) res.results[0]=fix('t1','改').results[0];
    else res.results=[];
    return res;
  },Array.from({length:17},(_,i)=>'Part '+i).join('\n\n'));
  const {revision,items}=service.read_batch({path});
  service.apply({path,revision,changes:items.map(({id})=>({id,target:'译文'}))});
  service.read_batch({path});
  const before=read();
  await assert.rejects(service.checkpoint({verify:path}),{code:'REVIEW_REQUIRED'});
  assert.equal(pages,2);
  assert.equal(read(),before);
});

test('declined or truncated host review never falls back to another service',async ()=>{
  for(const answer of [null,{role:'assistant',stopReason:'maxTokens',content:{type:'text',text:'{}'}}]) {
    const review=independentReviewer({getClientCapabilities:()=>({sampling:{}}),createMessage:async ()=>{
      if(!answer) throw new Error('Declined');
      return answer;
    }});
    await assert.rejects(review({}),{code:'REVIEW_REQUIRED'});
  }
});

test('Copilot sampling requests local evidence only for distinct senses', async ()=>{
  const id='demo.door.Open';
  const data={items:[{id}],senseCheck:{ids:[id]}};
  let row={id,decision:'pass'}, prompt;
  const reviewer=independentReviewer({
    getClientCapabilities:()=>({sampling:{}}),
    createMessage:async req=>{
      prompt=req.systemPrompt;
      return {role:'assistant',content:{type:'text',text:JSON.stringify({results:[row]})}};
    }
  },'copilot');
  const ordinary={results:[row]};
  assert.deepEqual(await reviewer({items:data.items}),ordinary);
  assert.doesNotMatch(prompt,/senseCheck.ids/);
  await assert.rejects(reviewer(data),{code:'REVIEW_REQUIRED'});
  assert.match(prompt,/senseCheck.ids/);
  row={...row,sense:{cue:'door',intent:'open door',effect:'open door'}};
  assert.deepEqual(await reviewer(data),ordinary);
  const correction={id,decision:'fix',target:'打开',reason:'Action expected'};
  row={...correction,sense:row.sense};
  assert.deepEqual(await reviewer(data),{results:[correction]});
  row={...correction,unauthorized:true};
  await assert.rejects(reviewer(data),{code:'REVIEW_REQUIRED'});
});

test('Copilot rejects a contextual pass that quotes the translation as its effect',()=>{
  const id='demo.road.State';
  const data={items:[{id,target:'打开！',editable:false}],senseCheck:{ids:[id]}};
  const sense={cue:'Road conditions after repairs',
    intent:'Report that traffic can pass',effect:'打开！'};
  const answer={results:[{id,decision:'pass',sense}]};
  assert.throws(()=>checkedReview(data,answer),{code:'REVIEW_REQUIRED'});
  const block={results:[{id,decision:'block',reason:'The text gives a command instead of describing road status.'}]};
  assert.deepEqual(checkedReview(data,block),block);
});
