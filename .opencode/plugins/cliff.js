import {readFileSync} from 'node:fs';
import native from '../../.codex/tools/native.cjs';

export const CliffPrompt = async ({client}={}) => {
  const prompt = readFileSync(new URL('../translator.md', import.meta.url), 'utf8').trim();
  const parents=new Map(), models=new Map();
  let channel;
  return {
    config: async config=>{
      const server=config.mcp?.cliff;
      const roles=['cliff-translator','cliff-reviewer'].map(name=>config.agent?.[name]);
      if(!client?.session?.create || !client.session.prompt || !client.session.delete ||
        server?.type!=='local' || roles.some(role=>role?.mode!=='subagent' || role.permission?.['*']!=='deny' ||
        Object.keys(role.permission).length!==1)) return;
      channel??=native.bridge('opencode',async (payload,signal,role)=>{
        const [parentID]=parents.values();
        const model=models.get(parentID);
        if(parents.size!==1 || !parentID || !model) throw Error('Missing review parent');
        const {data:child}=await client.session.create({body:{parentID,title:role}});
        if(!child?.id || child.parentID!==parentID || child.id===parentID) throw Error('Missing child');
        const path={id:child.id};
        try {
          signal.throwIfAborted();
          const {data}=await client.session.prompt({path,signal,body:{
            agent:role,model,parts:[{type:'text',text:JSON.stringify(payload)}]
          }});
          if(data?.info?.error || data?.info?.agent!==role || data.parts.some(p=>p.type==='tool'))
            throw Error('Invalid reviewer response');
          return data.parts.filter(p=>p.type==='text').map(p=>p.text).join('');
        } finally { await client.session.delete({path}); }
      });
      server.environment={...server.environment,CLIFF_NATIVE_REVIEW:channel.setting};
    },
    'chat.params': async ({sessionID,agent,model})=>{
      if(agent==='cliff') models.set(sessionID,{providerID:model.providerID,modelID:model.id});
    },
    'tool.execute.before': async ({tool,sessionID,callID})=>{
      if(tool==='cliff_apply') parents.set(callID,sessionID);
    },
    'tool.execute.after': async ({callID})=>{parents.delete(callID);},
    event: async ({event})=>{
      if(event.type==='session.deleted') models.delete(event.properties.info.id);
      if(event.type==='server.instance.disposed') channel?.close();
    },
    'experimental.chat.system.transform': async (_input, output) => {
      // OpenCode appends coding context to the primary prompt. Leave other agents alone.
      if (prompt && output.system[0]?.startsWith(prompt)) output.system[0] = prompt;
    }
  };
};

// OpenCode 2 uses domain hooks and one default plugin definition.
export default {
  id:'cliff.translation',
  server:CliffPrompt,
  async setup(ctx) {
    const models=new Map(), calls=new Map();
    const channel=native.bridge('opencode',async (payload,signal,role)=>{
      const [{parentID,model}={}]=calls.values();
      if(calls.size!==1 || !parentID || !model) throw Error('Missing review parent');
      const {data}=await ctx.agent.get({agentID:role});
      const rules=data.permissions;
      const deny=rules.findLastIndex(r=>r.action==='*' && r.resource==='*' && r.effect==='deny');
      if(data.mode!=='subagent' || deny<0 || rules.slice(deny).some(r=>r.effect!=='deny'))
        throw Error('Specialists require tool-free permissions');
      signal.throwIfAborted();
      const child=await ctx.session.create({parentID,agent:role,title:role,model});
      if(!child?.id || child.id===parentID || child.parentID!==parentID) throw Error('Missing child');
      try {
        signal.throwIfAborted();
        // prompt enqueues a turn. generate waits for one isolated response.
        const result=await ctx.session.generate({sessionID:child.id,agent:role,model,
          prompt:JSON.stringify(payload)},{signal});
        signal.throwIfAborted();
        return result.text;
      } finally {await ctx.session.remove({sessionID:child.id});}
    });
    await ctx.mcp.transform(servers=>{
      const server=servers.get('cliff');
      if(server?.type==='local') servers.set('cliff',{...server,
        environment:{...server.environment,CLIFF_NATIVE_REVIEW:channel.setting}});
    });
    await ctx.session.hook('context',({sessionID,agent,model})=>{
      if(agent==='cliff') {
        models.delete(sessionID);
        models.set(sessionID,{...model});
        if(models.size>128) models.delete(models.keys().next().value);
      }
    });
    await ctx.tool.hook('execute.before',({tool,agent,sessionID,id})=>{
      if(tool==='cliff_apply' && agent==='cliff') calls.set(id,{parentID:sessionID,model:models.get(sessionID)});
    });
    await ctx.tool.hook('execute.after',({tool,id,sessionID})=>{
      if(tool==='cliff_apply' && calls.get(id)?.parentID===sessionID) calls.delete(id);
    });
    return channel.close;
  }
};
