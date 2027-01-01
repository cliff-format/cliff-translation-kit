import {randomUUID} from 'node:crypto';
import {requireThat} from './errors.mjs';

export const PAGE_LIMIT = 11000;
const LIFETIME = 256;

// Bound both character count and UTF-8 payload size for multilingual pages.
export function exceedsPage(value, reserve = 0) {
  const json = JSON.stringify(value);
  return json.length + reserve > PAGE_LIMIT || Buffer.byteLength(json) + reserve > 20 * 1024;
}

function remember(map, key, value) {
  if (map.size >= LIFETIME) map.delete(map.keys().next().value);
  map.set(key,value);
}

function advance(text,start,length) {
  let end=Math.min(text.length,start+length);
  if (end<text.length && /[\uD800-\uDBFF]/.test(text[end-1])) end--;
  return end;
}

// Session-local handles keep both the file version and the exact returned identifiers.
// A restarted MCP connection requires a fresh read instead of guessing page scope.
export class Batches {
  #pages=new Map();
  #pending=new Map();

  verify(revision,version,ids=[]) {
    const batch=this.#pages.get(revision);
    requireThat(batch && version===batch.version,
      'Stale file, dependency or expired batch. Read the current batch again.','STALE_BATCH');
    for (const id of ids) {
      requireThat(batch.ids.has(id),'ID outside the returned batch: '+id,'OUT_OF_BATCH',{id});
    }
  }

  resume(token,version) {
    const cursor=this.#pending.get(token);
    requireThat(cursor && version===cursor.version,
      'Stale continuation. Restart this page.','STALE_BATCH');
    return cursor;
  }

  deliver(payload,version,request,cursor) {
    const token=randomUUID();
    let result={...payload,revision:token};
    if (cursor || exceedsPage(result)) {
      // Stream one oversized logical page. Split its serialized form, never its IDs.
      const {next,...content}=payload;
      const raw=JSON.stringify(content);
      const start=cursor?.start ?? 0;
      let width=9000;
      let end;
      do {
        end=advance(raw,start,width);
        result={fragment:{start,text:raw.slice(start,end),total:raw.length},
          ...(end<raw.length ? {continuation:token} : {revision:token,next})};
        width=Math.floor(width*0.8);
      } while (exceedsPage(result));
      if (end<raw.length) {
        remember(this.#pending,token,{version,request,start:end});
        return result;
      }
    }
    remember(this.#pages,token,{version,ids:new Set(payload.items.map(item=>item.id))});
    return result;
  }
}
