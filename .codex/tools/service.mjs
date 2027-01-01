import path from 'node:path';
import {existsSync} from 'node:fs';
import {Workspace, digest, requireThat} from './files.mjs';
import {diagnostics, editCliff, eligible, held, readCliff} from './cliff.mjs';
import {editProse, readProse} from './documents.mjs';
import {RuntimeChecks,indexSamples} from './checks.mjs';
import {Batches,exceedsPage,PAGE_LIMIT} from './batches.mjs';
import {failure,ToolError} from './errors.mjs';
import {updateGlossary} from './glossary.mjs';
import {QualityLog} from './qa.mjs';
import {reviewDocument} from './review.mjs';

const isCliff = file => /\.cliff$/i.test(file.rel);
const parse = file => isCliff(file) ? readCliff(file) : readProse(file);
const isProse = doc => !doc.header;
const errorText = e => (e.line ? 'Line '+e.line+': ' : '') + failure(e).message.slice(0,500);
const warningInfo = warnings => warnings?.length
  ? {warningCount:warnings.length,warnings:warnings.slice(0,5)} : {};

function stats(doc) {
  if (isProse(doc)) return {kind:doc.kind,segments:doc.items.length};
  const {from,to} = doc.header;
  const states = {pending:0,held:0,translated:0,reviewed:0,final:0};
  for (const item of doc.items) {
    states[eligible(item) ? 'pending' : held(item) ? 'held' : item.status]++;
  }
  return {kind:doc.kind,from,to,...states};
}

// Resolve declarations from their own file. A changed dependency invalidates an open batch.
function dependencies(ws,doc) {
  const seen = new Map();
  const stack = new Set();
  function visit(parent) {
    const name = parent.file.rel;
    requireThat(!stack.has(name),'Dependency cycle at ' + name);
    if (seen.has(name)) return;
    stack.add(name);
    seen.set(name,parent);
    for (const ref of parent.header?.dependency ?? []) {
      const file = ws.read(ref,{base:path.posix.dirname(name)});
      if (stack.has(file.rel)) throw new Error('Dependency cycle at ' + file.rel);
      if (!seen.has(file.rel)) visit(parse(file));
    }
    stack.delete(name);
  }
  visit(doc);
  const revision = digest(JSON.stringify([...seen].map(([name,d])=>[name,d.file.revision])));
  seen.delete(doc.file.rel);
  return {revision, resources:[...seen.values()]};
}

// A name can recur as an ordinary phrase. Keep both senses visible without
// enforcing a literal translation or interpreting the glossary as instructions.
function echoHints(items,terms) {
  const echoes=[];
  for(const term of terms) {
    if(term.type!=='proper-noun' || !['reviewed','final'].includes(term.status)) continue;
    const lower=term.source.toLowerCase();
    if(lower===term.source) continue;
    for(const item of items) {
      if(!item.source.includes(term.source) || !item.source.includes(lower)) continue;
      echoes.push({id:item.id,name:term.source,phrase:lower,approved:term.target});
    }
  }
  return echoes.length ? {echoes,
    review:'Potential wordplay. Keep the approved name. Render the lowercase sense with a visible echo of the name’s key word in the same line, where natural. Report any lost echo.'} : {};
}

function glossary(doc, deps, items) {
  const terms = [];
  if (!doc.header) return {};
  const text = items.map(i=>i.source.toLowerCase()).join('\n');
  let size = 0;
  for (const dep of deps) {
    if (dep.kind !== 'glossary' || dep.header.from !== doc.header.from || dep.header.to !== doc.header.to) continue;
    for (const {source,target,status,id,context,type} of dep.items) {
      if (!target || status === 'initial' || !source || !text.includes(source.toLowerCase())) continue;
      const term = {id,source,target,status,context,type};
      size += JSON.stringify(term).length;
      if (size > 3500) return {terms,moreTerms:true,...echoHints(items,terms)};
      terms.push(term);
    }
  }
  return terms.length ? {terms,...echoHints(items,terms)} : {};
}

export class TranslationService {
  constructor(root,reviewer) {
    this.reviewer=reviewer;
    this.ws = new Workspace(root);
    this.pages = new Batches();
    this.checks = new RuntimeChecks();
    this.qa = new QualityLog(this.ws);
  }

  scan({folder='.',offset=0,limit=40}) {
    const files = [];
    let index = 0;
    for (const name of this.ws.walk(folder)) {
      if (index++ < offset) continue;
      if (files.length === limit) return {files,next:offset+files.length};
      try {
        const doc = parse(this.ws.read(name));
        files.push({path:name,...stats(doc),warnings:doc.warnings?.length || undefined});
      } catch (e) { files.push({path:name,error:failure(e)}); }
      if (files.length>1 && exceedsPage(files,100)) {
        files.pop();
        return {files,next:offset+files.length};
      }
    }
    return {files,next:null};
  }

  read_batch({path:name,view='pending',offset=0,limit=20,continuation}) {
    const doc = parse(this.ws.read(name));
    const {revision,resources} = dependencies(this.ws,doc);
    const cursor=continuation ? this.pages.resume(continuation,revision) : undefined;
    if(cursor) ({view,offset,limit}=cursor.request);
    const items = [], positions = [];
    let size = 0;
    let i = offset;
    // Cursors refer to original positions, so a write cannot shift the next page.
    for (;i < doc.items.length;i++) {
      const entry = doc.items[i];
      if (doc.kind === 'cliff' && view !== 'all' && !(view === 'held' ? held(entry) : eligible(entry))) continue;
      const {start,end,...unit} = entry;
      size += JSON.stringify(unit).length;
      if (items.length && (items.length === limit || size > PAGE_LIMIT)) break;
      positions.push(i);
      items.push(unit);
    }
    const payload={path:doc.file.rel,...stats(doc),header:doc.header,items,
      next:i < doc.items.length ? i : null,...warningInfo(doc.warnings)};
    let terms=glossary(doc,resources,items);
    while(items.length>1 && exceedsPage({...payload,...terms},100)){
      items.pop();
      payload.next=positions.pop();
      terms=glossary(doc,resources,items);
    }
    const page=this.pages.deliver({...payload,...terms},revision,{view,offset,limit},cursor);
    if (page.revision) this.qa.delivered(doc.file.rel,revision,items);
    return page;
  }

  validate(args) {
    return this.#inspect(args).report;
  }

  // A dispatch owns a snapshot, never a translator-provided path or revision.
  prepare({path:name,output,to,ids,revise=false,reviewOnly=false}) {
    const {doc,revision,state,resources,report}=this.#inspect({path:name});
    requireThat(report.valid,'Invalid input. Validate the file first.','VALIDATION_FAILED',{path:name});
    requireThat(doc.kind!=='glossary','Keep glossaries read-only during translation.','PROTECTED');
    const locale=doc.header?.to??to;
    requireThat(locale && (!to || to===locale),'Specify a matching target language.','INVALID_ARGUMENTS');
    requireThat(!output || (isProse(doc) && !reviewOnly && !revise &&
      path.extname(name).toLowerCase()===path.extname(output).toLowerCase()),'Invalid output.','INVALID_ARGUMENTS');
    const destination=output ? this.ws.locate(output,{create:true}) : doc.file;
    if(output) requireThat(!existsSync(destination.abs),'Output exists. Continue on that file.','OUTPUT_EXISTS');
    const wanted=ids && new Set(ids);
    if(reviewOnly) requireThat(!ids && !revise && state.tracked.size>0 && !state.verified,
      'Review requires an unverified draft tracked by this kit. Use audit for existing translations.','QA_STATE');
    requireThat(!revise || wanted,'Specify exact IDs for authorized revisions.','INVALID_ARGUMENTS');
    const rows=reviewOnly?[]:doc.items.filter(item=>(!wanted || wanted.has(item.id)) &&
      (isProse(doc) ? output || revise || !state.tracked.has(item.id) :
        revise ? item.status==='translated' : eligible(item)));
    if(ids)requireThat(rows.length===ids.length,'IDs must be unique, in scope and editable.','PROTECTED');
    return {doc,revision,resources,report,state,locale,destination,output,revise,rows,
      terminology:items=>glossary(doc,resources,items)};
  }

  saveAssignment(plan,changes,dry_run=false) {
    const {doc,revision,resources,rows,output,revise,state}=plan;
    const current=this.#inspect({path:doc.file.rel});
    requireThat(current.revision===revision && current.state?.old?.revision===state.old?.revision,
      'Source, terminology or QA changed during translation.','STALE_BATCH');
    requireThat(changes.length===rows.length && rows.every((row,i)=>row.id===changes[i].id),
      'Incomplete or misplaced translation.','OUT_OF_BATCH');
    return this.#saveChanges(doc,{revision,resources},changes,{output,revise,dry_run});
  }

  async accept(name,signal,repair) {
    // Reopen every saved span, including fragmented pages, on this connection.
    let offset=0,continuation;
    do {
      const page=this.read_batch({path:name,view:'all',offset,continuation});
      continuation=page.continuation;
      if(!continuation) offset=page.next;
    } while(continuation || offset!=null);
    return this.#verify(name,signal,repair);
  }

  #inspect({path:name,layout=false,offset=0,samples}) {
    const file = this.ws.read(name);
    const issues = isCliff(file) ? diagnostics(file,layout) : [];
    let doc;
    let runtime;
    let readback;
    let revision,state,resources;
    let checked=[];
    if (!issues.some(i=>i.error)) {
      try {
        doc = parse(file);
        ({revision,resources}=dependencies(this.ws,doc));
        state=this.qa.open(doc,revision);
        readback=this.qa.summary(doc,state);
        for (const row of doc.items) {
          if (row.reference) for (const ref of row.reference) {
            try {
              this.ws.locate(ref,{base:path.posix.dirname(file.rel)});
            } catch (e) {
              issues.push({line:row.line,category:'reference',error:false,message:errorText(e)});
            }
          }
        }
        if(!isProse(doc)){
          const result=this.checks.inspect(doc,revision,indexSamples(doc,samples),new Set(),state.samples);
          checked=result.verified;
          runtime=result.runtime;
          for(const {item,error} of result.errors){
            issues.push({line:item.line,category:'message',error:true,...failure(error)});
          }
        } else {
          requireThat(!samples?.length,'Runtime samples require CLIFF.','INVALID_ARGUMENTS');
          for(const anchor of doc.anchors) issues.push({category:'anchor',error:false,
            message:'Check this fragment in the rendered site after translating headings: '+anchor.slice(0,200)});
        }
      } catch (e) {
        if(e instanceof ToolError && e.code==='INVALID_ARGUMENTS') throw e;
        issues.push({category:'resource',error:true,...failure(e)});
      }
    }
    const errors = issues.filter(i=>i.error).length;
    if (errors && readback) readback.verified=false;
    const page=issues.slice(offset,offset+20);
    while(page.length>1 && exceedsPage(page,600)) page.pop();
    const report={path:file.rel,valid:!errors,errors,warnings:issues.length-errors,runtime,readback,
      ...(doc ? stats(doc) : {}),issues:page,
      next:offset+page.length < issues.length ? offset+page.length : null};
    return {report,doc,revision,resources,state,checked};
  }

  apply({path:name,revision,changes,dry_run=false,revise=false,output}) {
    const file = this.ws.read(name);
    const doc = parse(file);
    const deps = dependencies(this.ws,doc);
    this.pages.verify(revision,deps.revision,changes.map(c=>c.id));
    return this.#saveChanges(doc,deps,changes,{dry_run,revise,output,revision});
  }

  #saveChanges(doc,deps,changes,{dry_run,revise,output,revision}) {
    const file=doc.file;
    const name=file.rel;
    const updates = new Map(changes.map(c=>[c.id,c.target]));
    requireThat(updates.size && updates.size === changes.length,'Supply unique IDs.');
    const edited = isProse(doc) ? {text:editProse(doc,updates)} : editCliff(doc,updates,revise);
    let destination = file.rel;
    if (output) {
      requireThat(isProse(doc) && path.extname(output).toLowerCase() === path.extname(name).toLowerCase(),
        'New output paths are for Markdown/MDX in the same format.');
      const location = this.ws.locate(output,{create:true});
      requireThat(!existsSync(location.abs),'Output exists. Read it to continue.','OUTPUT_EXISTS');
      destination = location.rel;
    }
    if(isProse(doc)) requireThat(!changes.some(c=>c.cases),'Runtime samples require CLIFF.','INVALID_ARGUMENTS');
    const state=this.qa.open(doc,deps.revision,destination);
    // Never reuse another candidate's samples as authorization for a revision.
    for(const item of doc.items) {
      if(updates.has(item.id) && updates.get(item.id)!==item.target) state.samples.delete(item.id);
      // Markdown has no parallel source column. Retain the first text through revisions.
      if(isProse(doc) && updates.has(item.id) && !state.tracked.has(item.id)) {
        state.originals.set(item.id,item.source);
      }
    }
    const checks = edited.document && this.checks.approve(edited.document,deps.revision,changes,state.samples);
    const result = {path:destination,checked:updates.size,runtime:checks?.runtime,...warningInfo(edited.warnings)};
    if (dry_run) return {...result,saved:false,revision};
    if(!state.old) this.qa.open(doc,deps.revision,destination,true);
    for (const dep of deps.resources) requireThat(this.ws.read(dep.file.rel).revision === dep.file.revision,
      'Dependency changed before write. Read another batch.','STALE_BATCH');
    if (output) requireThat(this.ws.read(name).revision === file.revision,'Source changed before write.','STALE_BATCH');
    const saved = this.ws.save(destination,output ? null : file,edited.text);
    const verified = parse(saved);
    const version=dependencies(this.ws,verified).revision;
    if(checks) this.checks.carryForward(checks.verified,version);
    const readback=this.qa.commit(verified,version,state,checks?.verified ?? [],updates);
    return {...result,saved:true,...stats(verified),readback,
      nextStep:'Read back with view all from readback.offset. Validate, then checkpoint with verify for mandatory independent review, correction and revalidation.'};
  }

  render({path:name,id,target,cases}) {
    const file = this.ws.read(name);
    requireThat(isCliff(file),'Expected a CLIFF resource.');
    const doc = readCliff(file);
    const row = doc.items.find(e=>e.id === id);
    requireThat(row,'Unknown canonical ID.');
    const text = target ?? row.target;
    requireThat(text !== undefined,'Supply a candidate target.');
    const result=this.checks.preview(doc,dependencies(this.ws,doc).revision,row,text,cases);
    const allowance=Math.floor(6200/cases.length);
    for(const output of result.outputs){
      if(output.text.length>allowance){
        output.length=output.text.length;
        output.text=output.text.slice(0,allowance).toWellFormed();
        output.truncated=true;
      }
    }
    return result;
  }

  checkpoint({folder='.',name='progress',append,offset=0,verify},signal) {
    if (verify) {
      return this.#verify(verify,signal).then(result=>{
        const note=append===undefined ? {} : this.ws.notes(folder,name,append,offset);
        return {...note,...result};
      });
    }
    return this.ws.notes(folder,name,append,offset);
  }

  async #verify(path,signal,repair) {
    const revised=new Set();
    const snapshot=()=>{
      const batch=this.#inspect({path});
      requireThat(batch.report.valid,'Resolve validation errors before verification.','VALIDATION_FAILED');
      return batch;
    };
    let batch=snapshot();
    this.qa.requireReady(batch.doc,batch.state,batch.checked);
    for(let rounds=1;rounds<=3;rounds++) {
      const {doc,state,report,revision,resources}=batch;
      const changes=await reviewDocument({doc,state,reviewer:this.reviewer,signal,runtime:report.runtime,
        terms:items=>glossary(doc,resources,items)});
      signal?.throwIfAborted();
      // The reviewer may have taken minutes. Reject changes to text, dependencies or QA.
      const current=snapshot();
      requireThat(current.revision===revision && current.state.old?.revision===state.old?.revision,
        'Translation or review state changed during review.','STALE_BATCH');
      if(!changes.size) {
        const review={rounds,channel:this.reviewer.channel?.(),reviewed:state.tracked.size,revised:[...revised],completedAt:new Date().toISOString()};
        // All corrected rows were reopened from disk and returned to an independent reviewer.
        current.state.read=new Set(state.tracked);
        this.qa.requireReady(doc,current.state,current.checked);
        const readback=this.qa.commit(doc,revision,current.state,current.checked,undefined,review);
        return {verifiedPath:doc.file.rel,readback,runtime:current.report.runtime,warnings:current.report.warnings};
      }
      requireThat(rounds<3,'Unresolved changes after three review rounds.','REVIEW_BLOCKED',
        {ids:[...changes.keys()].slice(0,8),findings:[...changes.values()].slice(0,8).map(({id,reason})=>({id,reason}))});
      const samples=new Map(current.checked.map(({item,args})=>[item.id,args]));
      const proposals=repair ? await repair({doc,state,resources,changes,terms:items=>glossary(doc,resources,items)}) : [...changes.values()];
      signal?.throwIfAborted();
      const latest=snapshot();
      requireThat(latest.revision===revision && latest.state.old?.revision===state.old?.revision,
        'Draft changed during correction.','STALE_BATCH');
      const edits=proposals.map(({id,target,cases})=>({id,target,cases:samples.get(id)??cases}));
      this.#saveChanges(doc,{revision,resources},edits,{revise:true});
      for(const {id} of edits) revised.add(id);
      batch=snapshot();
    }
  }

  glossary(args) {
    const doc = readCliff(this.ws.read(args.path));
    const deps=dependencies(this.ws,doc);
    try {
      this.pages.verify(args.revision,deps.revision);
    } catch(error) {
      if(error.code==='STALE_BATCH') error.details={...error.details,path:doc.file.rel,
        recovery:'Call read_batch on '+doc.file.rel+' (the standard file in path). Use the fresh revision of that standard file.'};
      throw error;
    }
    return updateGlossary(this.ws,doc,deps,args);
  }
}
