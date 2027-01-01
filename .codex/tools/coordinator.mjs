import {basename,join} from 'node:path';
import {z} from './vendor/dependencies.mjs';
import {requireThat,ToolError,failure} from './errors.mjs';
import {TranslationService} from './service.mjs';
import {independentReviewer,specialist,reviewInstructions,reviewDocument} from './review.mjs';
import {Assignments,exchange} from './tickets.mjs';
import {standards,neighbors,contextBoundary,contextualItem} from './standards.mjs';
import {inlinePairs,inlineContext,spanText} from './documents.mjs';
import {dynamic} from './messages.mjs';
import {digest} from './files.mjs';
import {createServer} from 'node:net';
import {tmpdir} from 'node:os';
import {once} from 'node:events';

export const translateInstructions=[
  'cliff-translator. Translate only the assigned items into data.to.',
  standards,
  'For each dynamic message supply cases as an array of argument objects covering reachable branches, exact selectors, extremes and long names. Include 0, 1 and 2 for plural counters.',
  'On revision verify suggestions against the original and correct confirmed issues. Shorten text for width while keeping samples intact.',
  'Return one JSON object {"changes":[{"id":"exact supplied id","target":"complete target"}]}. Include cases on dynamic items only. Cover each assigned ID exactly once. For an unresolved source error, missing evidence or impossible constraint use {"id":"exact supplied id","blocked":"specific reason or research question"} instead of a target within changes. Complete all independent items.'
].join('\n');

const response=z.strictObject({changes:z.array(z.union([z.strictObject({
  id:z.string().min(1),target:z.string().min(1),
  cases:z.array(z.record(z.string(),z.union([z.string(),z.number().finite(),z.boolean()]))).min(1).max(30).optional()
}),z.strictObject({id:z.string().min(1),blocked:z.string().trim().min(1).max(1000)})]))});

const group=item=>item.id.slice(0,item.id.lastIndexOf('.'));
const key=path=>path.normalize('NFC').toLowerCase();

// A second MCP connection must not start a competing write for this target.
// The lock covers the entire dispatch including every repair and recheck.
async function reserve(plans) {
  const locks=[];
  const release=()=>{for(const lock of locks)lock.close();};
  try {
    for(const p of plans) {
      const name='cliff-write-'+digest(key(p.destination.abs));
      const address=process.platform==='win32'?'\\\\.\\pipe\\'+name:join(tmpdir(),name);
      const lock=createServer(socket=>socket.destroy());
      lock.listen(address);
      await once(lock,'listening');
      lock.unref();
      locks.push(lock);
    }
    return release;
  } catch {
    release();
    throw new ToolError('STALE_BATCH','Unable to reserve an output. Check for another running dispatch.');
  }
}

function chunks(rows,header) {
  const pages=[];
  let page=[],size=0;
  for(const row of rows) {
    const length=JSON.stringify(row).length;
    if(page.length && (page.length>=16 || size+length>10000 || (header && contextBoundary(page,row)) ||
      (page.length>=8 && group(page.at(-1))!==group(row)))) {
      pages.push(page);
      page=[];size=0;
    }
    page.push(row);size+=length;
  }
  if(page.length)pages.push(page);
  return pages;
}

async function translate(worker,data,signal,allowPartial=false) {
  const result=await worker(data,signal);
  if(typeof result?.blocked==='string') throw new ToolError('EDIT_REJECTED',result.blocked);
  const parsed=response.safeParse(result);
  requireThat(parsed.success,'Invalid translation response.','EDIT_REJECTED');
  const changes=new Map(parsed.data.changes.map(c=>[c.id,c]));
  requireThat(changes.size===data.items.length && changes.size===parsed.data.changes.length &&
    data.items.every(row=>changes.has(row.id)),'Unexpected, duplicate or missing translation ID.','OUT_OF_BATCH');
  const ordered=data.items.map(row=>changes.get(row.id));
  const blocked=ordered.find(row=>row.blocked);
  if(blocked && !allowPartial) throw new ToolError('REVIEW_BLOCKED',blocked.blocked,{id:blocked.id});
  if(!data.header) for(const [i,edit] of ordered.entries()) {
    if(edit.blocked)continue;
    edit.target=spanText(data.items[i],edit.target);
  }
  return ordered;
}

// A single FIFO covers translation, repair and review. Each slot runs one
// specialist, including when a large document has been split across agents.
function pool(max,signal) {
  const queue=[];
  let active=0;
  function pump() {
    while(active<max && queue.length) {
      active++;
      const {run,resolve,reject}=queue.shift();
      Promise.resolve().then(()=>{signal?.throwIfAborted();return run();})
        .then(resolve,reject).finally(()=>{active--;pump();});
    }
  }
  return run=>new Promise((resolve,reject)=>{queue.push({run,resolve,reject});pump();});
}

function layout(service,tasks) {
  const plans=tasks.map(task=>{
    const plan=service.prepare(task);
    const required=new Map();
    for(const {id,cases} of task.samples??[]) {
      requireThat(!required.has(id) && plan.rows.some(row=>row.id===id && dynamic(row)),
        'Supply one sample set per assigned dynamic ID.','INVALID_ARGUMENTS',{id});
      required.set(id,cases);
    }
    return {...plan,required};
  });
  const targets=new Set();
  for(const plan of plans) {
    const dest=key(plan.destination.abs);
    requireThat(!targets.has(dest),'Multiple tasks target the same file.','INVALID_ARGUMENTS');
    targets.add(dest);
    plan.pages=chunks(plan.rows,plan.doc.header);
    plan.large=plan.pages.length>2;
  }
  for(const plan of plans) {
    requireThat(!plan.resources.some(r=>targets.has(key(r.file.abs))) &&
      !(plan.output && targets.has(key(plan.doc.file.abs))),
      'A source or dependency would change during this run. Separate the tasks.','INVALID_ARGUMENTS');
  }
  // Linked resources and matching UI labels share a lane, even across page splits.
  const locales=new Map(),lanes=[];
  for(const p of plans) {
    const list=locales.get(p.locale)??[];
    list.push(p);locales.set(p.locale,list);
  }
  for(const list of locales.values()) {
    const large=list.reduce((n,p)=>n+p.pages.length,0)>2;
    const phrases=new Set(),prose=new Set();
    if(large)for(const p of list)if(!p.doc.header)for(const row of p.doc.items)
      prose.add((p.state.originals.get(row.id)??row.source).trim());
    if(prose.size)for(const p of list)if(p.doc.header)for(const resource of [p.doc,...p.resources])
      for(const row of resource.items)if(shareable(resource,row) && prose.has(row.source.trim()))phrases.add(row.source.trim());
    const groups=[];
    for(const p of list) {
      const links=new Set(p.resources.map(r=>key(r.file.abs)));
      if(large && phrases.size)for(const resource of [p.doc,...p.resources])for(const row of resource.items) {
        if(resource.header && !shareable(resource,row))continue;
        const text=(resource.header ? row.source : p.state.originals.get(row.id)??row.source)?.trim();
        if(text && phrases.has(text))links.add('term:'+text);
      }
      const joined=groups.filter(g=>!large || [...links].some(id=>g.links.has(id)));
      const lane={links,files:[p]};
      for(const other of joined) {
        groups.splice(groups.indexOf(other),1);
        lane.files.unshift(...other.files);
        for(const id of other.links) links.add(id);
      }
      groups.push(lane);
    }
    lanes.push(...groups.map(g=>g.files.sort((a,b)=>Number(!!b.doc.header)-Number(!!a.doc.header))));
  }
  return {plans,lanes,locales:[...locales.keys()]};
}

function shareable(resource,row) {
  return resource.header && row.source && (resource.kind==='glossary' || ['label','proper-noun'].includes(row.type));
}

function rememberTerms(saved,shared) {
  for(const resource of [saved.doc,...saved.resources]) {
    if(resource.header?.from!==saved.doc.header.from || resource.header?.to!==saved.locale)continue;
    for(const row of resource.items) {
      const {id,type,source,target,status}=row;
      if(!target || !shareable(resource,row))continue;
      if(!['reviewed','final'].includes(status) &&
        !(resource===saved.doc && saved.report.readback.verified && saved.state.tracked.has(id)))continue;
      const text=source.trim();
      if(!shared.has(text))shared.set(text,new Map());
      shared.get(text).set(resource.file.rel+'#'+id,{id,type,source,target,from:resource.header.from});
    }
  }
}

export async function dispatch(root,{tasks,parallel=4,brief,dry_run,audit},translator,reviewer,signal) {
  const service=new TranslationService(root);
  if(audit)requireThat(tasks.every(t=>!t.output&&!t.revise&&!t.reviewOnly&&!t.ids&&!t.samples),
    'Read-only audits require whole existing files.','INVALID_ARGUMENTS');
  const {plans,lanes,locales}=layout(service,tasks);
  const summary={locales,lanes:lanes.length,parallel,translationChannel:translator.channel(),reviewChannel:reviewer.channel()};
  if(dry_run)return {...summary,preview:true,files:plans.map(p=>({path:p.destination.rel,to:p.locale,
    count:p.rows.length,pages:p.pages.length,split:p.large}))};
  requireThat(reviewer.channel()!=='unavailable' && (audit || translator.channel()!=='unavailable'),
    'A dedicated translator or reviewer is unavailable. Configure CLIFF_TRANSLATOR and CLIFF_REVIEWER.','REVIEW_REQUIRED');
  const schedule=pool(parallel,signal);
  async function run(p,shared) {
    const {doc,locale:to,destination:{rel:path}}=p;
    const withBrief=data=>brief ? {...data,brief} : data;
    const sourceLocale=basename(doc.file.rel).match(/\.([a-z]{2,3}(?:-[a-z0-9]{2,8})+)\.mdx?$/i)?.[1];
    const references=items=>{
      if(doc.header || !shared.size)return {};
      const matches=new Set(items.map(i=>i.source.trim()));
      const terms=[];
      let size=0;
      for(const source of matches)for(const term of shared.get(source)?.values()??[]) {
        if(sourceLocale && sourceLocale.toLowerCase()!==to.toLowerCase() &&
          term.from.toLowerCase()!==sourceLocale.toLowerCase())continue;
        size+=JSON.stringify(term).length;
        if(size>3500)return {sharedTerms:terms,moreTerms:true};
        terms.push(term);
      }
      return terms.length ? {sharedTerms:terms} : {};
    };
    const review=Object.assign(data=>schedule(()=>reviewer(data.sourceOnly?data:withBrief({...data,to,...references(data.items)}),signal)),{channel:reviewer.channel,profile:reviewer.profile});
    const local=new TranslationService(root,review);
    const base={to,file:basename(path),kind:doc.kind,header:doc.header};
    if(audit) {
      const tracked=doc.header?new Set(doc.items.filter(r=>r.target).map(r=>r.id)):p.state.tracked;
      requireThat(tracked.size && (doc.header || [...tracked].every(id=>p.state.originals.has(id))),
        'No original and translated pairs to audit.','REVIEW_SOURCE_REQUIRED');
      const findings=[];
      await reviewDocument({doc,state:{...p.state,tracked,editable:new Set()},runtime:p.report.runtime,
        reviewer:review,terms:p.terminology,signal,findings});
      requireThat(local.prepare({path,to}).revision===p.revision,'File changed during audit.','STALE_BATCH');
      return {path,to,audited:tracked.size,passed:!findings.length,findings,pending:p.report.pending,held:p.report.held};
    }
    let preflightRepairs=0;
    const repair=async ({doc:current,state,changes,terms})=>{
      const rows=current.items.filter(row=>changes.has(row.id)).map(row=>{
        const item=contextualItem(row);
        if(!current.header){item.target=row.source;item.source=state.originals.get(row.id);}
        return {...item,suggestion:changes.get(row.id),cases:state.samples.get(row.id)};
      });
      const edits=[];
      const pairs=inlinePairs(current,state);
      for(const items of chunks(rows,current.header)) {
        const data={...base,stage:'revise',items,...neighbors(current,state,items),...terms(items),
          ...references(items),...inlineContext(pairs,items)};
        edits.push(...await schedule(()=>translate(translator,withBrief(data),signal)));
      }
      return edits;
    };
    const blocked=[];
    if(p.rows.length) {
      const pairs=inlinePairs(doc,p.state);
      const draft=page=>{
        const items=page.map(contextualItem);
        for(const item of items) if(p.required.has(item.id))item.requiredCases=p.required.get(item.id);
        if(!doc.header && p.revise) for(const item of items) {
          const original=p.state.originals.get(item.id);
          if(original!=null){item.target=item.source;item.source=original;}
        }
        const data={...base,stage:p.revise?'revise':'translate',items,...p.terminology(items),
          ...neighbors(doc,p.state,items),...references(items),...inlineContext(pairs,items,!p.revise)};
        return schedule(()=>translate(translator,withBrief(data),signal,true));
      };
      const edits=[];
      if(p.large) {
        // Offer every language its first slot before queuing later pages.
        const first=draft(p.pages[0]);
        await Promise.resolve();
        const parts=await Promise.allSettled([first,...p.pages.slice(1).map(draft)]);
        for(const part of parts) {
          if(part.status==='rejected')throw part.reason;
          edits.push(...part.value);
        }
      } else for(const page of p.pages) edits.push(...await draft(page));
      // Keep the original snapshot and relative order for all accepted IDs.
      const rows=p.rows.filter((row,i)=>{
        if(!edits[i].blocked)return true;
        blocked.push(edits[i]);
        return false;
      });
      const plan={...p,rows};
      const ready=edits.filter(edit=>!edit.blocked);
      // Host constraints take precedence over a specialist's choice of examples.
      for(const edit of ready) {
        const required=p.required.get(edit.id);
        if(required)edit.cases=[...required,...(edit.cases??[])];
      }
      // Retry only a rejected ID. Keep the failing samples so the retry cannot
      // sidestep a measured overflow by choosing a shorter argument.
      while(ready.length) {
        signal?.throwIfAborted();
        try {
          const missing=ready.findIndex((e,i)=>dynamic(rows[i]) && !e.cases);
          if(missing>=0) throw new ToolError('SAMPLES_REQUIRED','Supply representative cases.',{id:ready[missing].id});
          local.saveAssignment(plan,ready,true);
          break;
        } catch(error) {
          const issue=failure(error);
          const i=ready.findIndex(e=>e.id===issue.id);
          if(preflightRepairs>=2 || i<0 || !['WIDTH_OVERFLOW','SAMPLES_REQUIRED','MESSAGE_MISMATCH','MESSAGE_SYNTAX'].includes(issue.code))throw error;
          const item={...contextualItem(rows[i]),...ready[i],issue};
          const data={...base,stage:'revise',items:[item],...neighbors(doc,p.state,[item]),...p.terminology([item])};
          const [retry]=await schedule(()=>translate(translator,withBrief(data),signal,true));
          if(retry.blocked) {
            blocked.push(retry);
            rows.splice(i,1);
            ready.splice(i,1);
          } else {
            if(ready[i].cases)retry.cases=ready[i].cases;
            ready[i]=retry;
          }
          preflightRepairs++;
        }
      }
      if(!ready.length)return {path,to,blocked,count:0,verified:false,unchanged:true,
        pending:p.report.pending,held:p.report.held};
      local.saveAssignment(plan,ready);
    } else if(!p.state.tracked.size || p.report.readback.verified) {
      return {path,to,unchanged:true,verified:p.report.readback.verified,held:p.report.held,pending:p.report.pending};
    }
    const result=await local.accept(path,signal,repair);
    const {pending,held,readback}=local.validate({path});
    requireThat(readback?.verified,'Saved version changed after review.','STALE_BATCH');
    return {path,to,count:p.rows.length-blocked.length,pending,held,preflightRepairs,
      ...(blocked.length?{blocked,savedVerified:result.readback.verified}:{}),
      verified:!blocked.length && result.readback.verified,review:result.readback.review,
      cases:result.runtime?.caseCount,warnings:result.warnings};
  }
  const release=audit?()=>{}:await reserve(plans);
  try {
    await Promise.all(lanes.map(async lane=>{
      const shared=new Map();
      for(const p of lane) {
        try {
          p.result=await run(p,shared);
          if(!p.doc.header || !lane.some(other=>!other.doc.header))continue;
          rememberTerms(service.prepare({path:p.destination.rel}),shared);
        }
        catch(e) {p.result={path:p.destination.rel,to:p.locale,verified:false,error:failure(e)};}
      }
    }));
  } finally {release();}
  const files=plans.map(p=>p.result);
  if(audit)return {...summary,audit:true,passed:files.every(f=>f.passed),files};
  return {...summary,verified:files.every(f=>!f.blocked && (f.verified || (f.unchanged && !f.pending))),files};
}

function codexParent(meta) {
  if(!meta?.session_id || !meta.thread_id || meta.parent_thread_id || meta.subagent_kind) return false;
  if(meta.thread_source==='user') return true;
  // A chat created by the desktop app tool is a new root. Apply the same
  // identity checks as for app-server roots without an explicit source.
  if(meta.thread_source!=null && meta.thread_source!=='agent_created_thread') return false;
  return meta.thread_id===meta.session_id && !!meta.turn_id && !!meta.codex_version &&
    (meta.agent_name==null || meta.agent_name==='/root');
}

export function coordinator(root,server,profile) {
  const sharedHost=profile==='grok' || profile==='copilot';
  const reviewer=independentReviewer(server,profile);
  const translator=specialist(server,profile,'cliff-translator',translateInstructions);
  const service=new TranslationService(root,reviewer);
  const children=new Set();
  const desktop=profile==='antigravity-app';
  let job,busy=false;
  return async (name,args,meta,signal)=>{
    const codex=profile==='codex';
    if(codex && meta?.thread_source==='subagent') {
      requireThat(name==='checkpoint' && args.ticket,'Specialists may only use their assignment ticket.','PROTECTED');
      return exchange(args,meta,signal);
    }
    if(name==='checkpoint') {
      if(profile==='grok' && args.ticket) {
        requireThat(job?.shared && Object.keys(args).every(key=>['ticket','offset','answer'].includes(key)),
          'Use only the current assignment ticket.','PROTECTED');
        return job.submit(args);
      }
      requireThat(!args.ticket && args.answer===undefined,'Coordinator cannot claim or submit work.','PROTECTED');
      if(args.run) {
        requireThat(job && job.run===args.run && (desktop || sharedHost || (job.owner.thread_id===meta?.thread_id &&
          job.owner.session_id===meta.session_id)),'Unknown coordinator run.','STALE_BATCH');
        if(args.cancel)job.cancel();
        return job.status();
      }
      requireThat(!args.cancel,'Specify a run to cancel.','INVALID_ARGUMENTS');
    }
    const nativeDispatch=desktop || sharedHost || (codex && codexParent(meta));
    if(name==='validate') return {...service.validate(args),translationChannel:translator.channel(),
      reviewChannel:reviewer.channel(),nativeDispatch};
    if(name==='apply' || name==='glossary') requireThat(!busy && (!job || job.result),'Another dispatch is active.','STALE_BATCH');
    if(name!=='apply') return service[name](args,signal);
    if(nativeDispatch && (desktop || sharedHost ? args.native===true : args.native!==false) && !args.dry_run) {
      job=new Assignments(meta,children,desktop || profile==='copilot' ? root : undefined,sharedHost ? profile : undefined);
      const current=job;
      current.start(()=>dispatch(root,args,current.worker('cliff-translator',translateInstructions),
        current.worker('cliff-reviewer',reviewInstructions),current.signal));
      return current.status();
    }
    busy=true;
    try {return await dispatch(root,args,translator,reviewer,signal);}
    finally {busy=false;}
  };
}
