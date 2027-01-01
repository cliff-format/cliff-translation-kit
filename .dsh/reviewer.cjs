const {bridge}=require('../.codex/tools/native.cjs');

module.exports=ctx=>{
  // Web keeps idle sessions alive. The shared MCP connection serves one apply at a time.
  let active;
  ctx.on('tools/execute',async (exec,next)=>{
    if(exec.name!=='mcp__cliff__apply') return next();
    if(active) throw Error('Another CLIFF dispatch is active.');
    active=exec;
    try {return await next();}
    finally {active=undefined;}
  });
  const channel=bridge('dsh',async (payload,signal,role)=>{
    const runtime=ctx.get('subagents');
    const parent=active?.agent;
    if(!parent || active.signal.aborted || ctx.get('agents').get(parent.id)!==parent ||
        runtime.rootOf(parent)!==parent) throw Error('Missing active CLIFF parent');
    const child=await runtime.startActivation({
      parent,provider:'spawn',agentPreset:role,maxDepth:1,
      label:role,delivery:'caller',signal,
      prompt:[{type:'text',text:JSON.stringify(payload)}]
    });
    const stop=()=>child.dispose().catch(()=>{});
    signal.addEventListener('abort',stop,{once:true});
    try {
      const result=await child.result;
      if(result.stopReason!=='completed') throw Error('Review incomplete');
      return result.output.filter(x=>x.type==='text').map(x=>x.text).join('');
    } finally {
      signal.removeEventListener('abort',stop);
      await child.dispose();
    }
  });
  ctx.on('dispose',channel.close);
  return channel.setting;
};
