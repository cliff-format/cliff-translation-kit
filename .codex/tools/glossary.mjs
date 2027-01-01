import path from 'node:path';
import {existsSync} from 'node:fs';
import {isName, GLOSSARY_TYPES} from './vendor/cliff-core/index.js';
import {requireThat} from './files.mjs';
import {readCliff} from './cliff.mjs';
import {ToolError} from './errors.mjs';

const nl = text => text.includes('\r\n') ? '\r\n' : '\n';
const quote = text => {
  requireThat(typeof text === 'string' && text.trim() && text.isWellFormed(),'Expected nonempty term data.');
  return JSON.stringify(text);
};

function appendTerms(original,header,group,terms) {
  requireThat(group.split('.').every(isName),'Invalid group path.');
  const eol = original ? nl(original.file.text) : '\n';
  const text = original?.file.text ?? [
    'CLIFF 1.2','namespace: '+header.namespace,'clan: terms',
    'source-language: '+header.from,'target-language: '+header.to,'variant: glossary',''
  ].join(eol);
  const additions = [];
  for (const t of terms) {
    requireThat(isName(t.id) && GLOSSARY_TYPES.has(t.type),'Expected a term ID and grammatical type.');
    additions.push('<'+t.id+'>', 'source: '+quote(t.source), 'target: '+quote(t.target),
      'type: '+t.type, 'context: '+quote(t.context), 'status: translated', '');
  }
  const lines = text.split('\n');
  const index = lines.findIndex(s=>s.trim().replace(/[,;]$/,'').trimEnd()==='['+group+']');
  if (index < 0) return text + eol + '['+group+']'+eol+eol + additions.join(eol);
  const boundary = lines.findIndex((s,i)=>i>index && /^\s*\[/.test(s));
  const before = boundary < 0 ? text : lines.slice(0,boundary).join('\n')+'\n';
  const after = boundary < 0 ? '' : eol + lines.slice(boundary).join('\n');
  return before + eol + additions.join(eol) + after;
}

function addDependency(doc,relative) {
  const text = doc.file.text;
  const lines = text.split('\n');
  const i = lines.findIndex(s=>/^[ \t]*dependency[ \t]*[:=]/.test(s));
  if (i >= 0) {
    const close = lines[i].lastIndexOf(']');
    requireThat(close >= 0,'Expected a single-line dependency list.');
    const start = lines[i].slice(0,close);
    const join = /[\[,]\s*$/.test(start) ? '' : ', ';
    lines[i] = start + join + quote(relative) + lines[i].slice(close);
  } else {
    const k = lines.findIndex(s=>/^[ \t]*target-language[ \t]*[:=]/.test(s));
    requireThat(k >= 0,'Missing target-language header.');
    lines[k] += '\ndependency: [' + quote(relative) + ']' + (nl(text)==='\r\n' ? '\r' : '');
  }
  const result = lines.join('\n');
  const parsed = readCliff({...doc.file,text:result});
  requireThat(parsed.header.dependency.at(-1) === relative,'Could not verify the glossary link.');
  return result;
}

// Add new IDs only. A linked term file participates in the parent's revision.
export function updateGlossary(ws, doc, deps, args) {
  const {header:h} = doc;
  requireThat(args.authorized && doc.kind==='cliff' && h.version==='1.2',
    'Explicit permission and a CLIFF 1.2 standard document are required.');
  const dest = ws.locate(args.glossary,{create:true});
  requireThat(/\.cliff$/i.test(dest.rel),'Expected a CLIFF glossary path.');
  const relative = path.posix.relative(path.posix.dirname(doc.file.rel),dest.rel);
  const existing = deps.resources.find(r=>r.file.abs===dest.abs);
  if (existsSync(dest.abs)) {
    requireThat(existing?.kind==='glossary' && existing.header.version==='1.2' &&
      h.from===existing.header.from && h.to===existing.header.to,
      'Use a linked CLIFF 1.2 glossary with the same language pair.');
  } else {
    requireThat(path.posix.basename(dest.rel)==='terms.'+h.to+'.cliff',
      'Name a new glossary terms.'+h.to+'.cliff in an existing project directory.');
  }
  const text = appendTerms(existing,h,args.group ?? 'terms',args.terms);
  const checked = readCliff({...dest,text});
  requireThat(checked.items.length===(existing?.items.length ?? 0)+args.terms.length,
    'Unexpected glossary entry count.');
  const parentText = existing ? null : addDependency(doc,relative);
  const result = {glossary:dest.rel,added:args.terms.length,newLink:!!parentText};
  if (args.dry_run) return {...result,saved:false};
  requireThat(ws.read(doc.file.rel).revision===doc.file.revision,'Source changed. Read again.');
  ws.save(dest.rel,existing?.file,text);
  if (parentText) {
    try { ws.save(doc.file.rel,doc.file,parentText); }
    catch (e) { throw new ToolError('CHECK_SAVED','Glossary saved. Check the dependency before retrying. '+e.message); }
  }
  return {...result,saved:true,refresh:'Read the source again for a fresh revision.'};
}
