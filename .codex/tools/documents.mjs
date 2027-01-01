import {unified, remarkParse, remarkGfm, remarkMdx, remarkFrontmatter} from './vendor/dependencies.mjs';
import {requireThat} from './files.mjs';

function processor(mdx) {
  const p = unified().use(remarkParse).use(remarkGfm).use(remarkFrontmatter, ['yaml','toml']);
  return (mdx ? p.use(remarkMdx) : p).freeze();
}
const markdown = processor(false);
const components = processor(true);

// Parse only. Never import a project component or evaluate an MDX expression.
export function readProse(file) {
  const hasBOM = file.text.startsWith('\uFEFF') ? 1 : 0;
  const parser = /\.mdx$/i.test(file.rel) ? components : markdown;
  const tree = parser.parse(file.text.slice(hasBOM));
  const segments = [];
  const blocks = new Map();
  const anchors = new Set();
  function visit(node, parent, block) {
    if (['paragraph','heading','tableCell'].includes(node.type)) block=node.position;
    if (['link','definition'].includes(node.type) && node.url?.startsWith('#') && node.url.length>1) {
      anchors.add(node.url);
    }
    if (node.type === 'text') {
      const start = node.position.start.offset + hasBOM;
      const end = node.position.end.offset + hasBOM;
      const source = file.text.slice(start, end);
      // Preserve autolinks, including implicit GFM URLs.
      if (source.trim() && !(parent.type === 'link' && [source, 'mailto:' + source].includes(parent.url))) {
        // Keep inline code, expressions, JSX and neighbouring prose visible but read-only.
        const before = file.text.slice(Math.max(hasBOM,start-180),start).toWellFormed();
        const after = file.text.slice(end,end+180).toWellFormed();
        segments.push({id:'t'+(segments.length+1), source, type:parent.type,
          line:node.position.start.line, context:{before,after}, start, end});
        if(block) {
          const key=block.start.offset+hasBOM;
          if(!blocks.has(key)) blocks.set(key,{start:key,end:block.end.offset+hasBOM,rows:[]});
          blocks.get(key).rows.push(segments.at(-1));
        }
        node.value = null;
      }
    }
    for (const child of node.children ?? []) visit(child, node, block);
  }
  visit(tree);
  const shape = JSON.stringify(tree, (key, value) =>
    ['position', 'data', 'startOffset', 'endOffset'].includes(key) ? undefined : value);
  return {file, shape, items:segments, blocks, anchors:[...anchors], kind:parser === markdown ? 'md' : 'mdx'};
}

// Keep protected nodes at both ends, including a final command or JSX expression.
export function inlinePairs(doc,state) {
  const pairs=new Map();
  for(const {start,end,rows} of doc.blocks?.values()??[]) {
    if(end-start>1800 || (rows.length===1 && rows[0].source.length===end-start))continue;
    const target=doc.file.text.slice(start,end);
    let source=target;
    for(const item of rows.toReversed()) {
      const original=state.originals.get(item.id)??item.source;
      source=source.slice(0,item.start-start)+original+source.slice(item.end-start);
    }
    if(source.length>1800)continue;
    const pair={ids:rows.map(x=>x.id),source,target};
    for(const row of rows)pairs.set(row.id,pair);
  }
  return pairs;
}

export function inlineContext(pairs,items,draft=false) {
  const groups=[...new Set(items.map(row=>pairs.get(row.id)).filter(Boolean))];
  if(!groups.length)return {};
  return {inlinePairs:draft ? groups.map(({ids,source})=>({ids,source})) : groups};
}

// Only ordinary spaces next to inline syntax can yield to CJK punctuation.
export function spanText(item,target) {
  const text=target.trim();
  let leading=item.source.match(/^\s*/u)[0], trailing=item.source.match(/\s*$/u)[0];
  if(/^ +$/.test(leading) && /^[，。！？、；：）》」』】]/u.test(text) &&
      /[)>}`*_~\]]$/.test(item.context.before)) leading='';
  if(/^ +$/.test(trailing) && /[（《「『【]$/u.test(text) &&
      /^[<{\[`*_~]/.test(item.context.after)) trailing='';
  return leading+text+trailing;
}

export function editProse(doc, changes) {
  const {file,items,shape} = doc;
  let next = file.text;
  let count = 0;
  const mismatches = [];
  for (const item of [...items].reverse()) {
    if (!changes.has(item.id)) continue;
    const value = changes.get(item.id);
    requireThat(value.trim() && value.isWellFormed(), 'Empty or invalid text at ' + item.id);
    const leading = item.source.match(/^\s*/u)[0];
    const trailing = item.source.match(/\s*$/u)[0];
    if (value !== leading + value.trim() + trailing && value !== spanText(item,value)) {
      mismatches.push({id:item.id,leading,trailing});
    }
    next = next.slice(0,item.start) + value + next.slice(item.end);
    count++;
  }
  requireThat(count === changes.size, 'Unknown text ID. Request another batch.');
  requireThat(!mismatches.length, 'Preserve exact leading and trailing whitespace for each span.',
    'SPAN_WHITESPACE',{spans:mismatches.reverse().slice(0,20)});
  const parsed = readProse({...file, text:next});
  requireThat(shape === parsed.shape && parsed.items.length === items.length,
    'Markdown structure changed. Preserve code, links, front matter, and MDX syntax.', 'STRUCTURE_CHANGED');
  for (const [i,item] of items.entries()) {
    requireThat(parsed.items[i].source === (changes.get(item.id) ?? item.source),
      'A structural change affected ' + item.id + '. Check whitespace and escapes.', 'STRUCTURE_CHANGED');
  }
  return next;
}
