import * as cliff from './vendor/cliff-core/index.js';
import {requireThat} from './files.mjs';
import {checkMessage} from './messages.mjs';
import {failure, ToolError} from './errors.mjs';

const detail = ({line,category,message}) => ({line,category,message:message.slice(0,360)});

export function readCliff(file) {
  const doc = cliff.parse(file.text, {path:file.rel});
  const {header:h,groups} = doc;
  const lookup = new Map(groups.map(group => [group.path,group]));
  const items = [];
  const seen = new Set();
  for (const group of groups) {
    for (const e of group.entries) {
      const id = cliff.canonicalId(h.namespace,h.clan,group.path,e.id);
      requireThat(!seen.has(id), 'Duplicate canonical ID ' + id);
      seen.add(id);
      const resolved = cliff.resolveEntry(doc,group,e,lookup);
      items.push({id,line:e.line,source:e.source,target:e.target,status:e.status,...resolved,
        reference:e.reference.length ? e.reference : undefined});
    }
  }
  const warnings = cliff.validateDocument(doc,{checkWidth:true}).map(detail);
  return {file,items,warnings,kind:h.variant === 'glossary' ? 'glossary' : 'cliff',
    header:{version:doc.specVersion,from:h.sourceLanguage,to:h.targetLanguage,
      namespace:h.namespace,clan:h.clan,title:h.title,info:h.info,standard:h.standard,
      dependency:h.dependency.length ? h.dependency : undefined}};
}

export function diagnostics(file, layout) {
  return cliff.validate(file.text, {path:file.rel,checkWidth:true,checkLayout:layout}).map(issue => {
    const result = detail(issue);
    if (issue.message.includes('exceeds max-width')) {
      return {...result, error:true, ...failure(new ToolError('WIDTH_OVERFLOW',result.message))};
    }
    if (cliff.isAdvisory(issue)) return {...result, error:false};
    return {...result,error:true,code:'CLIFF_INVALID',
      recovery:'Correct the reported source problem at this line before editing. Preserve the original if unresolved.'};
  });
}

export const eligible = item => item.status === 'initial' && item.target === undefined;
export const held = item => item.status === 'initial' && item.target !== undefined;

export function editCliff(resource, changes, revise = false) {
  const {file,items} = resource;
  const lines = file.text.split('\n');
  const eol = file.text.includes('\r\n') ? '\r\n' : '\n';
  const touched = new Set();
  // Entry line numbers come from the strict parser. Leave every other byte intact.
  for (let n = 0; n < items.length; n++) {
    const entry = items[n];
    if (!changes.has(entry.id)) continue;
    const value = changes.get(entry.id);
    requireThat(eligible(entry) || (revise && entry.status === 'translated'),
      'Protected or held entry: ' + entry.id, 'PROTECTED', {id:entry.id});
    checkMessage(entry,value);
    const end = items[n+1]?.line - 1 || lines.length;
    let found = false;
    for (let i = entry.line; i < end; i++) {
      const line = lines[i];
      if (entry.status === 'translated') {
        const old = /^([ \t]*target[ \t]*[:=][ \t]*)"(?:\\.|[^"\\])*"([ \t]*[,;]?[ \t]*\r?)$/.exec(line);
        if (!old) continue;
        requireThat(!/^\s*"/.test(lines[i+1] ?? ''), 'Manual review needed for a continued target.');
        lines[i] = old[1] + JSON.stringify(value) + old[2];
      } else {
        const m = /^([ \t]*)(status[ \t]*[:=][ \t]*)initial([ \t]*[,;]?[ \t]*\r?)$/.exec(line);
        if (!m) continue;
        const newline = line.endsWith('\r') ? '\r\n' : i === lines.length-1 ? eol : '\n';
        lines[i] = m[1] + 'target: ' + JSON.stringify(value) + newline
          + m[1] + m[2] + 'translated' + m[3];
      }
      found = true;
      touched.add(entry.line);
      break;
    }
    requireThat(found, 'Could not safely patch ' + entry.id);
  }
  requireThat(touched.size === changes.size, 'Expected exact full IDs returned by read_batch.');
  const next = lines.join('\n');
  const after = readCliff({...file,text:next});
  requireThat(after.items.length === items.length, 'Entry count changed.');
  const updatedLines = new Set();
  for (const [i,before] of items.entries()) {
    const afterItem = after.items[i];
    const expected = {...before,line:afterItem.line};
    if (changes.has(before.id)) {
      expected.target = changes.get(before.id);
      expected.status = 'translated';
      updatedLines.add(afterItem.line);
    }
    requireThat(JSON.stringify(expected) === JSON.stringify(afterItem),
      'Unexpected change at ' + before.id);
  }
  for (const issue of after.warnings) {
    requireThat(!updatedLines.has(issue.line) || !issue.message.includes('exceeds max-width'),
      issue.message, 'WIDTH_OVERFLOW');
  }
  return {text:next,warnings:after.warnings,document:after};
}
