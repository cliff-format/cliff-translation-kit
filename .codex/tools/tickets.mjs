import {randomBytes,randomUUID} from 'node:crypto';
import native from './native.cjs';
import {checkedReview,copilotReviewPrompt} from './review.mjs';
import {failure,requireThat,ToolError} from './errors.mjs';

const token=()=>randomBytes(12).toString('base64url');
const prefix=role=>role==='cliff-draft'?'d_':'r_';

// Each Codex thread has its own MCP process. The host supplies thread metadata
// outside tool arguments. Only a direct child can claim a one-use assignment.
export async function exchange({ticket,answer,offset},meta,signal,desktop) {
  if(desktop) {
    if(desktop.profile==='copilot') requireThat(ticket.startsWith(prefix(desktop.role)),
      'Dispatch the original task to its specified agent_type.','PROTECTED');
    return sendTicket(desktopKey(desktop.root,desktop.role,ticket,desktop.profile),
      {child:desktop.instance,role:desktop.role,answer,offset},signal);
  }
  requireThat(meta?.thread_source==='subagent' && meta.thread_id && meta.parent_thread_id &&
    meta.thread_id!==meta.parent_thread_id,'Only a direct specialist can use a ticket.','PROTECTED');
  return sendTicket(ticket,{session:meta.session_id,parent:meta.parent_thread_id,
    child:meta.thread_id,answer,offset},signal);
}

// Desktop MCP servers have distinct role configurations but no Codex thread metadata.
const desktopKey=(root,role,ticket,profile='antigravity-app')=>JSON.stringify([profile,root,role,ticket]);

async function sendTicket(token,payload,signal) {
  const send=native.connect('codex',JSON.stringify(native.ticketKey(token)),'ticket');
  try {
    const reply=JSON.parse(await send(payload,signal));
    requireThat(!reply.error,reply.error,'PROTECTED');
    return reply;
  } catch(e) {
    if(e instanceof ToolError) throw e;
    throw new ToolError('STALE_BATCH','Assignment expired or its coordinator disconnected.');
  }
}

export class Assignments {
  #pending=new Map();
  #children;
  #cancel=new AbortController();
  #notify;
  // Shared hosts use one MCP process. Its opaque ticket conveys access to one assignment.
  #handlers=new Map();
  submit({ticket,answer,offset}) {
    const handle=this.#handlers.get(ticket);
    requireThat(handle,'Unknown or expired assignment.','STALE_BATCH');
    const reply=JSON.parse(handle({child:ticket,answer,offset}));
    requireThat(!reply.error,reply.error,'PROTECTED');
    return reply;
  }
  constructor(owner,children=new Set(),desktopRoot,sharedHost) {
    this.shared=sharedHost==='grok';
    this.sharedHost=sharedHost;
    this.owner=owner;
    this.desktopRoot=desktopRoot;
    this.#children=children;
    this.run=sharedHost==='copilot'?token():randomUUID();
  }
  get signal(){return this.#cancel.signal;}
  cancel(){this.#cancel.abort();}
  worker(role,instructions) {
    const request=data=>new Promise((resolve,reject)=>{
      this.signal.throwIfAborted();
      const agent=(this.desktopRoot || this.shared) && role==='cliff-translator' ? 'cliff-draft' : role;
      const copilot=this.sharedHost==='copilot';
      const ticket=copilot?prefix(agent)+token():randomUUID();
      const task={ticket,role:agent,to:data.to??data.header?.to,file:data.file};
      const stop=error=>{
        this.#pending.delete(ticket);
        this.signal.removeEventListener('abort',abort);
        clearTimeout(timer);
        this.#handlers.delete(ticket);
        pipe?.close();
        if(error) reject(error);
      };
      const abort=()=>stop(new ToolError('REVIEW_REQUIRED','Specialist cancelled or timed out.'));
      const contextual=copilot && agent==='cliff-reviewer';
      const encoded=JSON.stringify({role:agent,instructions:contextual?copilotReviewPrompt(data,instructions):instructions,data});
      let position=0;
      const handle=({session,parent,child,role:worker,answer,offset=0})=>{
        const authorized=this.shared || (this.desktopRoot ? worker===agent :
          session===this.owner.session_id && parent===this.owner.thread_id);
        if(!this.#pending.has(ticket) || !authorized ||
           !child || child===parent || (task.child ? task.child!==child : (!this.desktopRoot && this.#children.has(child))))
          return JSON.stringify({error:'Use a fresh direct child of the issuing coordinator for each assignment.'});
        if(answer===undefined) {
          task.child=child;
          // Desktop reuses a role server across independent agent invocations.
          if(!this.desktopRoot && !this.shared) this.#children.add(child);
          if(encoded.length<=(copilot?16000:10000)){position=encoded.length;return encoded;}
          if(offset>position || offset>=encoded.length)return JSON.stringify({error:'Read fragments in order.'});
          let end=Math.min(offset+7000,encoded.length);
          if(/[\uD800-\uDBFF]/.test(encoded[end-1]))end--;
          position=Math.max(position,end);
          return JSON.stringify({fragment:encoded.slice(offset,end),next:end<encoded.length?end:null,
            instruction:'Call checkpoint with the same ticket and offset=next until null. Join fragments exactly and parse JSON before answering.'});
        }
        if(task.child!==child || position!==encoded.length) return JSON.stringify({error:'Read the entire ticket first.'});
        try {
          const value=JSON.parse(answer);
          if(copilot && !Array.isArray(value?.[agent==='cliff-draft'?'changes':'results']))
            return JSON.stringify({error:'Use the assigned role response format.'});
          const result=contextual?checkedReview(data,value):value;
          stop();
          resolve(result);
          return '{"submitted":true}';
        } catch(error) {
          return JSON.stringify({error:error instanceof ToolError ? error.message : 'Submit one complete JSON string.'});
        }
      };
      if(this.shared) this.#handlers.set(ticket,handle);
      const pipe=this.shared ? null : native.bridge('codex',handle,this.desktopRoot ? desktopKey(this.desktopRoot,agent,ticket,this.sharedHost) : ticket);
      const timer=setTimeout(abort,600000);
      timer.unref();
      this.signal.addEventListener('abort',abort,{once:true});
      this.#pending.set(ticket,task);
      this.#notify?.();
    });
    return Object.assign(request,{channel:()=> 'native',profile:this.sharedHost});
  }
  start(work) {
    Promise.resolve().then(work).then(result=>{this.result=result;},error=>{
      this.result={verified:false,error:failure(error)};
    }).finally(()=>{this.cancel();this.#notify?.();});
  }
  async status() {
    if(!this.result && !this.#pending.size) await new Promise(resolve=>{
      const timer=setTimeout(resolve,1000);
      this.#notify=()=>{clearTimeout(timer);resolve();};
    });
    if(this.result) return {run:this.run,done:true,...this.result};
    const tasks=[...this.#pending.values()];
    const spawn=tasks.filter(t=>!t.child);
    const state={run:this.run,done:false,active:tasks.length-spawn.length};
    if(this.sharedHost==='copilot') return {...state,spawn:spawn.map(({role,ticket})=>({
      agent_type:role,prompt:ticket,description:role==='cliff-draft'?'Translate batch':'Review batch'
    }))};
    return {...state,spawn,next:this.shared
        ? 'Use Task with subagent_type=role and prompt=ticket for each spawn. Wait, then call cliff checkpoint with run until done. Cancel on failure.'
        : this.desktopRoot
        ? 'Use invoke_subagent once per spawn with the exact role and ticket. Wait, then call cliff_tools checkpoint with run. On LOADING retry each unclaimed ticket once.'
        : 'Send each fresh child its ticket and the user-authorized scope for local assignment.checkpoint. Wait for submissions, then call cliff checkpoint with run.'};
  }
}
