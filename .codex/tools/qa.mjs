import path from 'node:path';
import {digest,requireThat} from './files.mjs';
import {z} from './vendor/dependencies.mjs';
import {ToolError} from './errors.mjs';
import {dynamic} from './messages.mjs';

const input=z.record(z.string(),z.union([z.string(),z.number().finite(),z.boolean()]));
const schema=z.strictObject({
  format:z.union([z.literal(1),z.literal(2)]), file:z.string(), version:z.string(),
  review:z.strictObject({
    channel:z.enum(['native','sampling','command']).optional(),
    rounds:z.number().int().positive(), reviewed:z.number().int().positive(),
    revised:z.array(z.string()), completedAt:z.string()
  }).optional(),
  originals:z.array(z.tuple([z.string(),z.string()])).optional(),
  editable:z.array(z.string()).optional(),
  tracked:z.array(z.string()), read:z.array(z.string()), verified:z.boolean(),
  samples:z.array(z.tuple([z.string(),z.array(input).min(1).max(120)]))
});

// Only complete pages returned to the client count. Reads never write project files.
export class QualityLog {
  #pages=new Map();

  constructor(ws) { this.ws=ws; }

  delivered(name,version,items) {
    let page=this.#pages.get(name);
    if (page?.version!==version) {
      page={version,ids:new Set()};
      this.#pages.set(name,page);
    }
    for (const {id} of items) page.ids.add(id);
  }

  open(doc,version,destination=doc.file.rel,create=false) {
    const folder=path.posix.dirname(destination);
    const filename='qa-'+digest(path.posix.basename(destination))+'.json';
    const {rel,old}=this.ws.record(folder,filename,create);
    let data;
    if (old) {
      try { data=schema.parse(JSON.parse(old.text)); }
      catch { throw new ToolError('QA_STATE','Invalid QA record: '+rel); }
    }
    const sameFile=destination===doc.file.rel && data?.file===doc.file.revision;
    const current=sameFile && data.version===version;
    const page=this.#pages.get(destination);
    const read=new Set(current ? data.read : []);
    if (page?.version===version && destination===doc.file.rel) {
      for (const id of page.ids) read.add(id);
    }
    // A dependency change invalidates review. Re-render saved inputs against the file.
    const tracked=new Set(sameFile ? data.tracked : []);
    const editable=new Set(sameFile ? data.editable : []);
    const originals=new Map(sameFile ? data.originals : []);
    const samples=new Map(sameFile ? data.samples : []);
    // Version 1 recorded readback only. Never grandfather it into language approval.
    const review=current && data.format===2 ? data.review : undefined;
    const verified=Boolean(review && data.verified && review.reviewed===tracked.size);
    return {rel,old,tracked,editable,read,samples,originals,verified,review,stale:Boolean(old && !current)};
  }

  summary(doc,state) {
    const {tracked,read,verified,stale}=state;
    const missing=[...tracked].filter(id=>!read.has(id));
    const offset=missing.length ? doc.items.findIndex(row=>row.id===missing[0]) : undefined;
    const complete=tracked.size>0 && !missing.length;
    return {tracked:tracked.size,reopened:tracked.size-missing.length,complete,
      verified:complete && verified,stale,remaining:missing.length,offset,missing:missing.slice(0,8),
      review:state.review && {...state.review,revised:state.review.revised.slice(0,8),revisionCount:state.review.revised.length}};
  }

  commit(doc,version,state,checked,changes,review) {
    const {tracked,read,rel,old}=state;
    if (changes) {
      this.#pages.delete(doc.file.rel);
      for (const id of changes.keys()) {
        tracked.add(id);
        state.editable.add(id);
        read.delete(id);
      }
    }
    const samples=checked.map(({item,args})=>[item.id,args]);
    const record={format:2,file:doc.file.revision,version,tracked:[...tracked],review,
      editable:review ? [] : [...state.editable],
      originals:doc.header ? undefined : [...state.originals],
      read:[...tracked].filter(id=>read.has(id)),verified:Boolean(review),samples};
    try {
      this.ws.save(rel,old,JSON.stringify(record)+'\n',true);
    } catch {
      throw new ToolError('QA_STATE','Destination exists but QA was not recorded. Check '+rel,
        {path:doc.file.rel,saved:Boolean(changes)});
    }
    return this.summary(doc,{tracked,read,verified:record.verified,stale:false,review});
  }

  requireReady(doc,state,checked) {
    const readback=this.summary(doc,state);
    requireThat(readback.tracked,'No current edits recorded for this file.','QA_STATE');
    requireThat(readback.complete,'Reopen every saved edit before verification.','READBACK_REQUIRED',readback);
    const tested=new Set(checked.map(({item})=>item.id));
    if (doc.header) for (const item of doc.items) {
      requireThat(!state.tracked.has(item.id) || !dynamic(item) || tested.has(item.id),
        'No runtime samples for '+item.id,'SAMPLES_REQUIRED',{id:item.id});
    }
    if (!doc.header) for (const id of state.tracked) {
      requireThat(state.originals.has(id),'Missing original text for '+id+'. Start from the original document.',
        'REVIEW_SOURCE_REQUIRED',{id});
    }
  }
}
