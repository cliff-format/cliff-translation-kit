import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {setTimeout as pause} from 'node:timers/promises';
import {coordinator,dispatch} from '../coordinator.mjs';
import {TranslationService} from '../service.mjs';
import {argumentsFor} from '../schema.mjs';

function workspace(t){
  const root=mkdtempSync(join(tmpdir(),'cliff-coord-'));
  t.after(()=>rmSync(root,{recursive:true,force:true,maxRetries:5}));
  const add=(name,to='zh-CN',size=1,dependency)=>{
    const path=name+'.'+to+'.cliff';
    writeFileSync(join(root,path),['CLIFF 1.2','namespace: demo','clan: '+name,
      'source-language: en-US','target-language: '+to,...(dependency?['dependency: ["'+dependency+'"]']:[]),
      '','[play]','type: label',...Array.from({length:size},(_,i)=>'<E'+i+'>\nsource: "Open"\nstatus: initial\n')].join('\n'));
    return {path};
  };
  return {root,add,read:task=>readFileSync(join(root,task.path),'utf8')};
}
const worker=fn=>Object.assign(fn,{channel:()=> 'sampling'});
const pass=worker(({items})=>({results:items.map(({id})=>({id,decision:'pass'}))}));
const draft=worker(({items,to})=>({changes:items.map(({id})=>({id,target:to==='ja-JP'?'開く':'打开'}))}));

test('adaptive scheduling splits large files, groups shared dependencies and caps in-flight work',async t=>{
  const {root,add}=workspace(t);
  const terms=add('shared'),a=add('a','zh-CN',1,terms.path),b=add('b','zh-CN',1,terms.path);
  const tasks=[a,b,add('long','zh-CN',49),add('other','ja-JP')];
  let active=0,peak=0;
  const log=[];
  const translate=worker(async data=>{
    log.push(data.file);
    peak=Math.max(peak,++active);
    await pause(15);
    active--;
    return draft(data);
  });
  const plan=await dispatch(root,{tasks,dry_run:true},translate,pass);
  assert.equal(plan.lanes,3);
  assert.equal(plan.files[2].split,true);
  assert.equal(log.length,0);
  const result=await dispatch(root,{tasks,parallel:2},translate,pass);
  assert.ok(result.verified,JSON.stringify(result));
  assert.equal(peak,2);
  assert.equal(result.files[2].review.reviewed,49);
  assert.equal(log.filter(x=>x===tasks[2].path).length,4);
  await assert.rejects(dispatch(root,{tasks:[a,a]},draft,pass),{code:'INVALID_ARGUMENTS'});
  await assert.rejects(dispatch(root,{tasks:[a,terms]},draft,pass),{code:'INVALID_ARGUMENTS'});
});

test('runtime overflow returns only that ID to the translator and replays the long sample',async t=>{
  const {root,add,read}=workspace(t);
  const task=add('width','zh-CN',2);
  writeFileSync(join(root,task.path),read(task).replace('source: "Open"','format: mf2\nmax-width: 8\nsource: "{$name}!"'));
  const workerCalls=[];
  const translate=worker(data=>{
    workerCalls.push(data.stage);
    const {id}=data.items[0];
    if(data.stage==='translate')return {changes:[{id,target:'{$name}，欢迎登船',cases:[{name:'小明'}]},
      {id:data.items[1].id,target:'打开'}]};
    assert.equal(data.items.length,1);
    assert.equal(data.items[0].issue.code,'WIDTH_OVERFLOW');
    return {changes:[{id,target:'{$name}！',cases:[{name:'A'}]}]};
  });
  const result=await dispatch(root,{tasks:[task]},translate,pass);
  assert.ok(result.verified,JSON.stringify(result));
  assert.deepEqual(workerCalls,['translate','revise']);
  assert.equal(result.files[0].preflightRepairs,1);
  assert.match(read(task),/name\}！/);
});

test('coordinator-supplied wide names survive translation, preflight repair and review',async t=>{
  const {root,add,read}=workspace(t);
  const task=add('alert','en-US');
  writeFileSync(join(root,task.path),read(task).replace('source-language: en-US','source-language: zh-CN')
    .replace('source: "Open"','format: mf2\nmax-width: 36\nsource: "{$name}，换班。"'));
  const id='demo.alert.play.E0';
  const cases=[{name:'甲乙丙丁戊己庚辛'},{name:'ABCDEFGHIJKL'}];
  task.samples=[{id,cases}];
  const translator=worker(({stage,items})=>{
    if(stage==='translate')assert.deepEqual(items[0].requiredCases,cases);
    else assert.equal(items[0].issue.width,40);
    return {changes:[{id,target:stage==='translate'?'{$name}, time to change shifts.':'{$name}, shift change.',cases:[{name:'Li'}]}]};
  });
  const result=await dispatch(root,{tasks:[task]},translator,worker(data=>{
    assert.equal(data.items[0].rendered[0],cases[0].name+', shift change.');
    return pass(data);
  }));
  assert.ok(result.verified,JSON.stringify(result));
  assert.equal(result.files[0].preflightRepairs,1);
  assert.equal(result.files[0].cases,3);
  await assert.rejects(dispatch(root,{tasks:[task]},translator,pass),{code:'INVALID_ARGUMENTS'});
});

test('reviewer receives rendered target grammar and the correction gets independently replayed',async t=>{
  const {root,add,read}=workspace(t);
  const task=add('plural','en-US');
  writeFileSync(join(root,task.path),read(task).replace('source-language: en-US','source-language: zh-CN')
    .replace('source: "Open"','format: mf1\nsource: "{n, plural, =0 {已满} other {还剩 # 个船位}}"'));
  const cases=[{n:0},{n:1},{n:2}];
  const wrong='{n, plural, =0 {Full} other {# berths left}}';
  const right='{n, plural, =0 {Full} one {# berth left} other {# berths left}}';
  const translate=worker(({items:[{id,suggestion}]})=>({changes:[{id,target:suggestion?.target??wrong,cases}]}));
  let passCount=0;
  const review=worker(data=>{
    const {id,rendered}=data.items[0];
    if(++passCount===1) {
      assert.equal(rendered[1],'1 berths left');
      return {results:[{id,decision:'fix',reason:'Singular agreement',target:right}]};
    }
    assert.deepEqual(rendered,['Full','1 berth left','2 berths left']);
    return pass(data);
  });
  const report=await dispatch(root,{tasks:[task]},translate,review);
  assert.ok(report.verified,JSON.stringify(report));
  assert.equal(passCount,2);
});

test('a bad chunk cannot produce a partial file or stop another language',async t=>{
  const {root,add,read}=workspace(t);
  const tasks=[add('large','zh-CN',38),add('jp','ja-JP')];
  const original=read(tasks[0]);
  const broken=worker(data=>data.items[0].id.endsWith('E16')?{changes:[]}:draft(data));
  const result=await dispatch(root,{tasks},broken,pass);
  assert.equal(result.verified,false);
  assert.equal(result.files[0].error.code,'OUT_OF_BATCH');
  assert.equal(read(tasks[0]),original);
  assert.ok(result.files[1].verified);
});

test('a declined reviewer leaves a recoverable draft and no self-approval path',async t=>{
  const {root,add}=workspace(t);
  const task=add('resume');
  const failed=await dispatch(root,{tasks:[task]},draft,worker(()=>{throw Error('Declined');}));
  assert.equal(failed.verified,false);
  const service=new TranslationService(root);
  assert.equal(service.validate(task).readback.verified,false);
  const tasks=[{...task,reviewOnly:true}];
  const resumed=await dispatch(root,{tasks},worker(()=>assert.fail('No new translation')),pass);
  assert.equal(resumed.files[0].count,0);
  assert.equal(resumed.files[0].review.reviewed,1);
  assert.equal(service.validate(task).readback.verified,true);
  await assert.rejects(dispatch(root,{tasks},draft,pass),{code:'QA_STATE'});
});

test('concurrent outside edits invalidate a translation before saving',async t=>{
  const {root,add,read}=workspace(t);
  const task=add('race'),external=read(task)+'\n';
  const changed=worker(data=>{writeFileSync(join(root,task.path),external);return draft(data);});
  const result=await dispatch(root,{tasks:[task]},changed,pass);
  assert.equal(result.files[0].error.code,'STALE_BATCH');
  assert.equal(read(task),external);
});

test('Codex native tickets reject parent, sibling reuse, other sessions and replay',async t=>{
  const {root,add,read}=workspace(t);
  const file=add('menu');
  const execute=coordinator(root,{getClientCapabilities:()=>({})},'codex');
  const parent={session_id:'S',thread_id:'P',thread_source:'user'};
  const child=id=>({...parent,thread_source:'subagent',parent_thread_id:'P',thread_id:id});
  const start=await execute('apply',{tasks:[file],native:true},parent);
  const {run}=start;
  const poll=()=>execute('checkpoint',{run},parent);
  const claim=(ticket,who,answer)=>execute('checkpoint',{ticket,answer:answer&&JSON.stringify(answer)},who);
  const ticket=start.spawn[0].ticket;
  assert.equal(start.spawn[0].role,'cliff-translator');
  assert.equal(argumentsFor('apply',{path:file.path,changes:[]}).args,undefined);
  await assert.rejects(claim(ticket,parent),{code:'PROTECTED'});
  await assert.rejects(claim(ticket,{...child('x'),session_id:'other'}),{code:'PROTECTED'});
  await assert.rejects(execute('scan',{},child('X')),{code:'PROTECTED'});
  const first=await claim(ticket,child('T'));
  await assert.rejects(claim(ticket,child('X')),{code:'PROTECTED'});
  await claim(ticket,child('T'),draft(first.data));
  await assert.rejects(claim(ticket,child('T')));
  const review=(await poll()).spawn[0];
  assert.equal(review.role,'cliff-reviewer');
  await assert.rejects(claim(review.ticket,child('T')),{code:'PROTECTED'});
  const check=await claim(review.ticket,child('R'));
  await claim(review.ticket,child('R'),{results:[{id:check.data.items[0].id,decision:'fix',target:'建议',reason:'test'}]});
  const revision=(await poll()).spawn[0];
  assert.equal(revision.role,'cliff-translator');
  const next=await claim(revision.ticket,child('T2'));
  assert.equal(next.data.items[0].suggestion.target,'建议');
  await claim(revision.ticket,child('T2'),{changes:[{id:next.data.items[0].id,target:'开启'}]});
  const again=(await poll()).spawn[0];
  const independent=await claim(again.ticket,child('R2'));
  assert.equal(independent.data.items[0].target,'开启');
  assert.equal(independent.data.items[0].suggestion,undefined);
  await claim(again.ticket,child('R2'),pass(independent.data));
  const result=await poll();
  assert.ok(result.verified);
  assert.equal(result.files[0].review.rounds,2);
  assert.match(read(file),/开启/);
  assert.ok(new TranslationService(root).validate(file).readback.verified);
});

test('Codex app-server recognizes only an unambiguous root when thread_source is absent',async t=>{
  const {root,add}=workspace(t);
  const file=add('desktop');
  const execute=coordinator(root,{getClientCapabilities:()=>({})},'codex');
  const parent={session_id:'S',thread_id:'S',turn_id:'A',codex_version:'0.180.0'};
  assert.equal((await execute('validate',file,parent)).nativeDispatch,true);
  for(const change of [{thread_id:'T'},{parent_thread_id:'P'},{agent_name:'/root/child'},
    {subagent_kind:'thread_spawn'},{thread_source:'unknown'},{session_id:null},{turn_id:null},{codex_version:null}]) {
    assert.equal((await execute('validate',file,{...parent,...change})).nativeDispatch,false);
  }
  const {run,spawn}=await execute('apply',{tasks:[file]},parent);
  assert.equal(spawn[0].role,'cliff-translator');
  await assert.rejects(execute('checkpoint',{ticket:spawn[0].ticket},parent),{code:'PROTECTED'});
  await execute('checkpoint',{run,cancel:true},parent);
});

test('Codex desktop project chats created by the app tool dispatch separate native specialists',async t=>{
  const {root,add}=workspace(t);
  const file=add('sidebar');
  const execute=coordinator(root,{getClientCapabilities:()=>({})},'codex');
  const parent={session_id:'S',thread_id:'S',turn_id:'A',codex_version:'0.180.0-alpha.5.1',
    thread_source:'agent_created_thread',turn_trigger:'app_tool_create_thread'};
  assert.equal((await execute('validate',file,parent)).nativeDispatch,true);
  for(const change of [{thread_id:'T'},{parent_thread_id:'P'},{agent_name:'/root/child'},
    {subagent_kind:'thread_spawn'},{thread_source:'unknown'},{turn_id:null},{codex_version:null}]) {
    assert.equal((await execute('validate',file,{...parent,...change})).nativeDispatch,false);
  }
  const followup={...parent,turn_id:'B',turn_trigger:'app_tool_send_message'};
  const start=await execute('apply',{tasks:[file]},followup);
  const poll=()=>execute('checkpoint',{run:start.run},followup);
  async function complete(task,role,worker) {
    assert.equal(task.role,role);
    const child={session_id:'S',thread_source:'subagent',parent_thread_id:'S',thread_id:role};
    const args={ticket:task.ticket};
    await assert.rejects(execute('checkpoint',args,followup),{code:'PROTECTED'});
    const {data}=await execute('checkpoint',args,child);
    await execute('checkpoint',{...args,answer:JSON.stringify(worker(data))},child);
  }
  await complete(start.spawn[0],'cliff-translator',draft);
  await complete((await poll()).spawn[0],'cliff-reviewer',pass);
  const result=await poll();
  assert.equal(result.translationChannel,'native');
  assert.equal(result.reviewChannel,'native');
  assert.equal(result.verified,true);
});

test('a blocked sense leaves only its own ID pending and new evidence reaches both specialists',async t=>{
  const {root,add,read}=workspace(t);
  const file=add('sense','zh-CN',3);
  const id='demo.sense.play.E1';
  const partial=worker(data=>({changes:draft(data).changes.map(row=>row.id===id?
    {id,blocked:'Which control?'}:row)}));
  const first=await dispatch(root,{tasks:[file]},partial,pass);
  assert.equal(first.verified,false);
  assert.equal(first.files[0].savedVerified,true);
  assert.equal(first.files[0].review.reviewed,2);
  assert.equal(first.files[0].pending,1);
  assert.deepEqual(first.files[0].blocked,[{id,blocked:'Which control?'}]);
  const brief='Approved control label, not a shop sign.';
  const second=await dispatch(root,{tasks:[{...file,ids:[id]}],brief},worker(data=>{
    assert.equal(data.brief,brief);
    assert.deepEqual(data.items.map(i=>i.id),[id]);
    return draft(data);
  }),worker(data=>{
    assert.equal(data.brief,brief);
    return pass(data);
  }));
  assert.ok(second.verified,JSON.stringify(second));
  assert.equal(second.files[0].pending,0);
  assert.equal(read(file).match(/status: translated/g).length,3);
});

test('fully blocked work cannot pass or create a prose output',async t=>{
  const {root}=workspace(t);
  const path='missing.md',output='out.md';
  writeFileSync(join(root,path),'# Crane\n');
  const result=await dispatch(root,{tasks:[{path,to:'zh-CN',output}]},
    worker(({items})=>({changes:items.map(({id})=>({id,blocked:'Missing image'}))})),
    worker(()=>assert.fail()));
  assert.equal(result.verified,false);
  assert.equal(result.files[0].blocked.length,1);
  assert.throws(()=>readFileSync(join(root,output)),{code:'ENOENT'});
});

test('specialist prose drafts preserve document boundaries and the reviewer sees original neighbors',async t=>{
  const {root,read}=workspace(t);
  const file={path:'manual.mdx',to:'zh-CN'};
  const original=Array.from({length:18},(_,i)=>'Step '+i).join('\n\n')+'\n';
  writeFileSync(join(root,file.path),original);
  const contexts=[];
  const result=await dispatch(root,{tasks:[file]},worker(({items})=>({
    changes:items.map(({id,source})=>({id,target:'  '+source.replace('Step','步骤')+'  '}))
  })),worker(data=>{
    assert.equal(data.senseCheck,undefined);
    contexts.push([data.before,data.after]);
    return pass(data);
  }));
  assert.ok(result.verified,JSON.stringify(result));
  assert.equal(read(file),original.replaceAll('Step','步骤'));
  assert.deepEqual(contexts,[[undefined,'Step 16'],['Step 15',undefined]]);
});

test('cancelling native work invalidates outstanding tickets without saving',async t=>{
  const {root,add,read}=workspace(t);
  const task=add('cancel'),before=read(task);
  const parent={session_id:'S',thread_id:'P',thread_source:'user'};
  const execute=coordinator(root,{getClientCapabilities:()=>({})},'codex');
  const {run}=await execute('apply',{tasks:[task],native:true},parent);
  await assert.rejects(dispatch(root,{tasks:[task]},draft,pass),{code:'STALE_BATCH'});
  const result=await execute('checkpoint',{run,cancel:true},parent);
  assert.ok(result.done && !result.verified);
  assert.equal(before,read(task));
  assert.ok((await dispatch(root,{tasks:[task]},draft,pass)).verified);
});

test('prose uses accepted UI labels in either task order and sees whole sentences during repair',async t=>{
  const {root,add,read}=workspace(t);
  const ui=add('buttons'), guide={path:'guide.mdx',to:'zh-CN'};
  const original='Press <Key>Open</Key>.\n\nRead [help](/guide) before using `--reset`';
  writeFileSync(join(root,guide.path),original);
  let rounds=0,repairs=0;
  const translate=worker(data=>{
    if(data.header)return draft(data);
    assert.equal(data.inlinePairs.at(-1).source,original.split('\n\n')[1]);
    if(data.stage==='revise'){
      repairs++;
      assert.match(data.inlinePairs[0].target,/使用 .*阅读/);
      return {changes:data.items.map(({id,suggestion})=>({id,target:suggestion.target}))};
    }
    assert.equal(data.sharedTerms[0].target,'打开');
    const words=['按','打开','。','使用','帮助','再阅读'];
    return {changes:data.items.map(({id},i)=>({id,target:words[i]}))};
  });
  const review=worker(data=>{
    if(data.header)return pass(data);
    assert.equal(data.sharedTerms[0].target,'打开');
    const pair=data.inlinePairs.at(-1);
    assert.equal(pair.source,original.split('\n\n')[1]);
    if(++rounds===1){
      const fixes={t4:'先阅读',t6:'，再使用'};
      return {results:data.items.map(({id})=>fixes[id]?
        {id,decision:'fix',reason:'Swapped objects',target:fixes[id]}:{id,decision:'pass'})};
    }
    assert.equal(pair.target,'先阅读 [帮助](/guide)，再使用 `--reset`');
    return pass(data);
  });
  const result=await dispatch(root,{tasks:[guide,ui]},translate,review);
  assert.ok(result.verified,JSON.stringify(result));
  assert.equal(repairs,1);
  assert.equal(rounds,2);
  assert.equal(read(guide),'按 <Key>打开</Key>。\n\n先阅读 [帮助](/guide)，再使用 `--reset`');
});

test('read-only language audit never dispatches translation or persists a verdict',async t=>{
  const {root,add,read}=workspace(t);
  const task=add('audit');
  writeFileSync(join(root,task.path),read(task).replace('status: initial','target: "打开"\nstatus: translated'));
  const before=read(task);
  const result=await dispatch(root,{tasks:[task],audit:true},worker(()=>assert.fail()),worker(data=>{
    assert.equal(data.items[0].editable,false);
    return pass(data);
  }));
  assert.ok(result.passed);
  assert.equal(result.verified,undefined);
  assert.equal(before,read(task));
  assert.equal(new TranslationService(root).validate(task).readback.verified,false);
});

test('a read-only audit reports all blocked pairs across pages without writes',async t=>{
  const {root,add,read}=workspace(t);
  const task=add('audit','zh-CN',18);
  const before=read(task).replaceAll('status: initial','target: "关闭"\nstatus: translated');
  writeFileSync(join(root,task.path),before);
  const result=await dispatch(root,{tasks:[task],audit:true},worker(()=>assert.fail()),worker(({items})=>({
    results:items.map(({id})=>({id,decision:'block',reason:'Reversed action'}))
  })));
  assert.equal(result.passed,false);
  assert.equal(result.files[0].findings.length,18);
  assert.equal(result.files[0].audited,18);
  assert.equal(before,read(task));
});

test('long tickets require the child to retrieve every fragment before answering',async t=>{
  const {root,add,read}=workspace(t);
  const task=add('large');
  writeFileSync(join(root,task.path),read(task).replace('type: label','type: label\ncontext: "'+'文'.repeat(15500)+'"'));
  const parent={session_id:'S',thread_id:'P',thread_source:'user'};
  const child={...parent,thread_id:'T',thread_source:'subagent',parent_thread_id:'P'};
  const execute=coordinator(root,{getClientCapabilities:()=>({})},'codex');
  const {run,spawn}=await execute('apply',{tasks:[task],native:true},parent);
  const {ticket}=spawn[0];
  let page=await execute('checkpoint',{ticket},child);
  await assert.rejects(execute('checkpoint',{ticket,answer:'{}'},child),{code:'PROTECTED'});
  let text=page.fragment;
  while(page.next!==null) {
    page=await execute('checkpoint',{ticket,offset:page.next},child);
    text+=page.fragment;
  }
  assert.ok(JSON.parse(text).data.items[0].context.includes('文'.repeat(15500)));
  await execute('checkpoint',{run,cancel:true},parent);
});

test('distinct uses of the same text stay separate during translation and review',async t=>{
  const {root,add,read}=workspace(t), task=add('station');
  writeFileSync(join(root,task.path),read(task).replace('[play]', '[play]\ncontext: "Door control"')+
    '\n[prices]\ntype: label\ncontext: "Market opening price"\n<Value>\nsource: "Open"\nstatus: initial\n'+
    '\n[weather]\ntype: dialogue\ncontext: "A road is clear"\n<Report>\nsource: "Open"\nstatus: initial\n');
  const senses=new Map([['Door control','打开'],['Market opening price','开盘价'],['A road is clear','通车了']]);
  const seen=[];
  const brief='Use British market conventions for pricing.';
  const inspect=data=>{
    assert.deepEqual(data.senseCheck.ids,data.items.map(row=>row.id));
    assert.equal(data.before,undefined);
    assert.equal(data.after,undefined);
    assert.equal(data.brief,brief);
    assert.ok(Object.keys(data).indexOf('items')<Object.keys(data).indexOf('brief'));
    return data;
  };
  const translate=worker(data=>{
    const {items}=inspect(data);
    assert.equal(items.length,1);
    return {changes:items.map(({id,context})=>({id,target:senses.get(context)}))};
  });
  const review=worker(data=>{
    const {items}=inspect(data);
    assert.equal(items.length,1);
    const [item]=items;
    assert.equal(item.target,senses.get(item.context));
    seen.push(item.context);
    return pass({items});
  });
  const result=await dispatch(root,{tasks:[task],brief},translate,review);
  assert.ok(result.verified,JSON.stringify(result));
  assert.deepEqual(seen,[...senses.keys()]);
});

test('Grok desktop shared MCP dispatches single-use draft and review tickets without a CLI',async t=>{
  const {root,add}=workspace(t);
  const file=add('grok');
  const execute=coordinator(root,{},'grok');
  const checkpoint=args=>execute('checkpoint',args);
  const start=await execute('apply',{tasks:[file],native:true});
  assert.match(start.next,/Task/);
  const {run}=start;
  async function complete({ticket,role},expected,worker){
    assert.equal(role,expected);
    await assert.rejects(checkpoint({ticket,run}),{code:'PROTECTED'});
    await assert.rejects(checkpoint({ticket,answer:'{}'}),{code:'PROTECTED'});
    const assignment=await checkpoint({ticket});
    assert.equal(assignment.role,role);
    assert.deepEqual(await checkpoint({ticket,answer:JSON.stringify(worker(assignment.data))}),{submitted:true});
    await assert.rejects(checkpoint({ticket}),{code:'STALE_BATCH'});
  }
  await complete(start.spawn[0],'cliff-draft',draft);
  await complete((await checkpoint({run})).spawn[0],'cliff-reviewer',pass);
  const result=await checkpoint({run});
  assert.equal(result.translationChannel,'native');
  assert.equal(result.reviewChannel,'native');
  assert.equal(result.verified,true);
  const retry=await execute('apply',{tasks:[add('cancel')],native:true});
  await checkpoint({run:retry.run,cancel:true});
  await assert.rejects(checkpoint({ticket:retry.spawn[0].ticket}),{code:'STALE_BATCH'});
});
