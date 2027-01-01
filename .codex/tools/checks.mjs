import {digest} from './files.mjs';
import {checkMessage, dynamic, render} from './messages.mjs';
import {held} from './cliff.mjs';
import {requireThat, ToolError} from './errors.mjs';

const key = (version,id,text) => digest(JSON.stringify([version,id,text]));
const maxCandidates=512;
const maxCases=120;

export function indexSamples(doc,samples=[]) {
  const map=new Map();
  for(const {id,cases} of samples) {
    requireThat(!map.has(id) && doc.items.some(row=>row.id===id && row.target && dynamic(row) && !held(row)),
      'Expected a unique saved target for '+id,'INVALID_ARGUMENTS',{id});
    map.set(id,cases);
  }
  return map;
}

// Remember inputs, not a "passed" flag. A dry run or a smaller retry must not
// erase a measured overflow for the same resource, version, ID and candidate.
export class RuntimeChecks {
  #samples=new Map();

  #put(k,args) {
    this.#samples.delete(k);
    if (this.#samples.size>=maxCandidates) this.#samples.delete(this.#samples.keys().next().value);
    this.#samples.set(k,args);
  }

  #merge(k,cases) {
    const unique=new Map();
    for (const input of [...(this.#samples.get(k) ?? []),...cases]) {
      unique.set(JSON.stringify(input,Object.keys(input).sort()),input);
    }
    requireThat(unique.size<=maxCases,'Too many runtime samples for one candidate. Review it separately.',
      'INVALID_ARGUMENTS');
    return [...unique.values()];
  }

  preview(doc,version,item,target,cases) {
    const k=key(version,item.id,target);
    const result=render(item,doc.header.to,target,cases);
    this.#put(k,this.#merge(k,cases));
    return result;
  }

  // Replay supplied and previous cases for all candidates before committing a batch.
  inspect(doc,version,proposed=new Map(),changed=new Set(),saved=new Map()) {
    const errors=[],verified=[];
    let dynamicCount=0, tested=0, caseCount=0;
    for(const item of doc.items) {
      // Existing explicit blanks are preserved in every format. New blank edits are rejected.
      if(item.target===undefined || item.target==='') continue;
      try {
        if(!dynamic(item)) continue;
        dynamicCount++;
        const k=key(version,item.id,item.target);
        const previous=saved.get(item.id) ?? [];
        const args=this.#merge(k,[...previous,...(proposed.get(item.id) ?? [])]);
        if(!args.length){
          checkMessage(item,item.target);
          requireThat(!changed.has(item.id) || item.maxWidth===undefined,
            item.id+': a dynamic width limit requires runtime samples.','SAMPLES_REQUIRED',
            {id:item.id,maxWidth:item.maxWidth});
          continue;
        }
        const result=render(item,doc.header.to,item.target,args);
        this.#put(k,args);
        caseCount+=args.length;
        tested++;
        const failure=result.outputs.findIndex(sample=>sample.fits===false);
        if(failure!==-1){
          const width=result.outputs[failure].width;
          throw new ToolError('WIDTH_OVERFLOW',item.id+': rendered width '+width+
            ' exceeds '+item.maxWidth+' cells.',{id:item.id,width,maxWidth:item.maxWidth,caseIndex:failure});
        }
        verified.push({item,args});
      } catch(error) {
        errors.push({item,error});
      }
    }
    const runtime={dynamic:dynamicCount,tested,caseCount,untested:dynamicCount-tested,
      complete:dynamicCount===0,coverage:dynamicCount?'sampled inputs only':'no dynamic messages'};
    return {errors,runtime,verified};
  }

  approve(doc,version,changes,saved) {
    const samples=new Map(changes.map(c=>[c.id,c.cases]));
    const result=this.inspect(doc,version,samples,new Set(samples.keys()),saved);
    if(result.errors.length){
      const {item,error}=result.errors[0];
      if (samples.has(item.id)) throw error;
      throw new ToolError('VALIDATION_FAILED','Existing message problem at '+item.id+': '+error.message,
        {id:item.id,line:item.line});
    }
    return result;
  }

  carryForward(verified,version){
    for (const {item,args} of verified) this.#put(key(version,item.id,item.target),args);
  }
}
