import {test} from 'node:test';
import assert from 'node:assert/strict';
import native from '../native.cjs';
import dshBridge from '../../../.dsh/reviewer.cjs';
import {independentReviewer,reviewCommand,reviewInstructions} from '../review.mjs';

const data={items:[{id:'a',source:'Start',target:'开始'}]};
const verdict={results:[{id:'a',decision:'pass'}]};
const sampling={getClientCapabilities:()=>({sampling:{}})};

test('Copilot distinguishes unsupported sampling models from permission failures',async ()=>{
  for(const [message,unsupported] of [['host-rethrow: 400 The requested model is not supported.',true],['Permission denied',false]]) {
    const review=independentReviewer({...sampling,createMessage(){throw new Error(message);}},'copilot',{CLIFF_REVIEWER:'off'});
    await assert.rejects(review(data),error=>{
      assert.equal(error.code,'REVIEW_REQUIRED');
      assert.equal(Boolean(error.details.recovery?.includes('native:true')),unsupported);
      return true;
    });
  }
});
const command=JSON.stringify([process.execPath,'-e',`
  let input='';
  process.stdin.on('data',chunk=>input+=chunk).on('end',()=>{
    const {instructions,data}=JSON.parse(input);
    if(!instructions || data.items[0].target!=='开始' || process.env.CLIFF_NATIVE_REVIEW)process.exit(1);
    console.log(JSON.stringify({results:[{id:data.items[0].id,decision:'pass'}]}));
  });`]);

test('DSH Web binds each dispatch to its caller with other sessions still open',async t=>{
  const roots=[{id:'old'},{id:'new'}], handlers={}, calls=[];
  const services={
    agents:{get:id=>roots.find(agent=>agent.id===id),list:()=>roots},
    subagents:{rootOf:agent=>agent, startActivation:async ({parent,agentPreset})=>{
      calls.push([parent.id,agentPreset]);
      return {result:{stopReason:'completed',output:[{type:'text',text:'{}'}]},dispose:async()=>{}};
    }}
  };
  const setting=dshBridge({get:key=>services[key],on:(name,fn)=>{handlers[name]=fn;}});
  t.after(handlers.dispose);
  const run=(agent,next)=>handlers['tools/execute']({
    name:'mcp__cliff__apply',agent,signal:new AbortController().signal
  },next);
  const translate=native.connect('dsh',setting,'cliff-translator');
  const review=native.connect('dsh',setting,'cliff-reviewer');
  await run(roots[1],async ()=>{
    await assert.rejects(run(roots[0],()=>review(data)),/active/);
    await Promise.all([translate(data),translate(data)]);
    await review(data);
  });
  await assert.rejects(review(data),/interrupted/);
  await run(roots[0],()=>review(data));
  assert.deepEqual(calls,[['new','cliff-translator'],['new','cliff-translator'],
    ['new','cliff-reviewer'],['old','cliff-reviewer']]);
});

test('the dedicated native channel wins and cannot downgrade after refusal',async t=>{
  let called=0;
  const bridge=native.bridge('opencode',async payload=>{
    assert.deepEqual(payload,{instructions:reviewInstructions,data});
    if(++called>1) throw Error('Refused');
    return JSON.stringify(verdict);
  });
  t.after(bridge.close);
  let sampled=false;
  const review=independentReviewer({...sampling,createMessage(){sampled=true;}},'opencode',{
    CLIFF_NATIVE_REVIEW:bridge.setting,CLIFF_REVIEWER:command
  });
  assert.equal(review.channel(),'native');
  assert.deepEqual(await review(data),verdict);
  await assert.rejects(review(data),{code:'REVIEW_REQUIRED'});
  assert.equal(sampled,false);
  assert.equal(called,2);
});

test('native bridge rejects wrong profiles, impersonation and cancellation',async t=>{
  let called=0;
  const bridge=native.bridge('dsh',async()=>{called++;return '{}';});
  t.after(bridge.close);
  assert.throws(()=>native.connect('opencode',bridge.setting));
  for(const field of ['client','host']){
    const invalid={...JSON.parse(bridge.setting),[field]:'invalid'};
    await assert.rejects(native.connect('dsh',JSON.stringify(invalid))(data));
  }
  await assert.rejects(native.connect('dsh',bridge.setting)(data,AbortSignal.abort()));
  assert.equal(called,0);
});

test('sampling has no tools or history and wins over the configured CLI',async ()=>{
  let called=false;
  const review=independentReviewer({...sampling,async createMessage(request){
    called=true;
    assert.equal(request.includeContext,'none');
    assert.equal(request.tools,undefined);
    assert.deepEqual(request.messages,[{role:'user',content:{type:'text',text:JSON.stringify(data)}}]);
    return {role:'assistant',content:{type:'text',text:JSON.stringify(verdict)}};
  }},'mcp',{CLIFF_REVIEWER:command});
  assert.equal(review.channel(),'sampling');
  assert.deepEqual(await review(data),verdict);
  assert.ok(called);
});

test('CLI runs through stdin only and discovery never switches providers',async ()=>{
  const server={getClientCapabilities:()=>({})};
  const review=independentReviewer(server,'grok',{CLIFF_REVIEWER:command});
  assert.equal(review.channel(),'command');
  assert.deepEqual(await review(data),verdict);
  assert.equal(reviewCommand('mcp',{PATH:process.env.PATH}),undefined);
  assert.equal(reviewCommand('codex',{...process.env,CLIFF_REVIEWER:'off'}),undefined);
  assert.equal(reviewCommand('codex',{PATH:'.',CODEX_CLI_PATH:'./codex'}),undefined);
  await assert.rejects(independentReviewer(server,'copilot',{CLIFF_REVIEWER:'["relative"]'})(data),{code:'REVIEW_REQUIRED'});
});
