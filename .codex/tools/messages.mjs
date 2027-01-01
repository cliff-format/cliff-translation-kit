import {parseMF1, mf1ToMessage, MessageFormat, parseMessage, validate} from './vendor/dependencies.mjs';
import {displayWidth, prepareMf2} from './vendor/cliff-core/index.js';
import {requireThat, ToolError} from './errors.mjs';

// Preserve all non-prose data. Named options may appear in a different order.
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    const entries = value instanceof Map ? [...value.entries()] : Object.entries(value);
    return Object.fromEntries(entries.sort(([a],[b])=>a.localeCompare(b))
      .map(([key,v])=>[key,canonical(v)]));
  }
  return value;
}
const keyOf = value => JSON.stringify(canonical(value));
const category = /^(zero|one|two|few|many|other)$/;
const numeric = /^-?\d+(?:\.\d+)?$/;

function same(original, candidate, branch, field) {
  requireThat(keyOf(original) === keyOf(candidate),
    branch + ': changed ' + field, 'MESSAGE_MISMATCH', {
      branch:branch.slice(0,180), expected:keyOf(original).slice(0,400),
      received:keyOf(candidate).slice(0,400)
    });
}

function mf1Nodes(tokens) {
  const inline = [];
  const selects = [];
  for (const token of tokens) {
    if (token.type === 'content') continue;
    if (token.cases) {
      const key = keyOf([token.type,token.arg,token.pluralOffset ?? 0]);
      selects.push({key,token});
    } else {
      const options = token.param?.map(p=>p.type === 'content' ? p.value.trim() : mf1Nodes([p]).inline);
      inline.push(keyOf([token.type,token.arg,token.key,options]));
    }
  }
  return {inline:inline.sort(),selects:selects.sort((a,b)=>a.key.localeCompare(b.key))};
}

function mf1Inputs(tokens, inputs = new Set()) {
  for (const token of tokens) {
    if (token.arg) inputs.add(token.arg);
    if (token.param) mf1Inputs(token.param, inputs);
    for (const variant of token.cases ?? []) mf1Inputs(variant.tokens, inputs);
  }
  return [...inputs].sort();
}

function compareMF1(source, target, branch, allowLiteralNumber = false) {
  const a = mf1Nodes(source), b = mf1Nodes(target);
  if (allowLiteralNumber) {
    // A newly introduced singular form can spell out "one" instead of using #.
    const number=keyOf(['octothorpe',undefined,undefined,undefined]);
    if (!b.inline.includes(number)) a.inline=a.inline.filter(x=>x!==number);
  }
  same(a.inline,b.inline,branch,'arguments, formatting or plural #');
  same(a.selects.map(s=>s.key),b.selects.map(s=>s.key),branch,'selectors or plural offsets');
  for (const [i,{token:original}] of a.selects.entries()) {
    const translated = b.selects[i].token;
    const label = branch + ' / ' + original.arg;
    const cases = token => new Map(token.cases.map(v=>[v.key,v.tokens]));
    const left = cases(original), right = cases(translated);
    requireThat(left.size === original.cases.length && right.size === translated.cases.length,
      label + ': duplicate selector key','MESSAGE_MISMATCH');
    const required = map => [...map.keys()].filter(k =>
      original.type === 'select' || k === 'other' || !category.test(k)).sort();
    same(required(left),required(right),label,'required branch keys');
    // Newly needed plural forms inherit the fallback contract. Literal select keys never do.
    for (const [key,body] of right) {
      const ref = left.get(key) ?? left.get('other');
      requireThat(ref,label+': missing fallback for '+key,'MESSAGE_MISMATCH');
      compareMF1(ref,body,label+'='+key,!left.has(key) && ['one','two','zero'].includes(key));
    }
  }
}

function mf2Pattern(pattern) {
  const markup = [], expressions = [];
  for (const part of pattern) {
    if (typeof part === 'string') continue;
    if (part.type === 'markup') markup.push(part);
    else expressions.push(keyOf(part));
  }
  return {markup,expressions:expressions.sort()};
}

function compareMF2(source, target, id) {
  const parse = text => parseMessage(prepareMf2(text));
  const a = parse(source), b = parse(target);
  same([...validate(a).variables].sort(),[...validate(b).variables].sort(),id,'input variables');
  same(a.declarations,b.declarations,id,'declarations or formatter options');
  same(a.type,b.type,id,'message kind');
  if (a.type !== 'select') {
    same(mf2Pattern(a.pattern),mf2Pattern(b.pattern),id,'arguments, markup or formatter options');
    return;
  }
  same(a.selectors,b.selectors,id,'selector list');
  const numberSelectors = a.selectors.map(ref => {
    const decl = a.declarations.find(d=>d.name===ref.name);
    return ['number','integer'].includes(decl?.value.functionRef?.name);
  });
  const variants = ast => new Map(ast.variants.map(v=>[keyOf(v.keys),v]));
  const left = variants(a), right = variants(b);
  const optional = (k,i) => numberSelectors[i] && k.type==='literal' && category.test(k.value);
  const mandatory = map => [...map].filter(([,v])=>!v.keys.some(optional)).map(([k])=>k).sort();
  same(mandatory(left),mandatory(right),id,'exact selector cases or fallback');
  // Match numeric plural adaptations only on numeric axes, keeping other conditions intact.
  for (const [k,v] of right) {
    const ref = left.get(k) ?? a.variants.find(o=>o.keys.every((x,i)=>
      keyOf(x)===keyOf(v.keys[i]) || (x.type==='*' && optional(v.keys[i],i))));
    requireThat(ref,id+': unmatched selector branch '+k,'MESSAGE_MISMATCH');
    same(mf2Pattern(ref.value),mf2Pattern(v.value),id+' / '+k,'branch inputs, markup or options');
  }
  for (const [i,number] of numberSelectors.entries()) {
    if (!number) continue;
    const exact = ast => [...new Set(ast.variants.map(v=>v.keys[i].value)
      .filter(x=>x !== undefined && numeric.test(x)))].sort();
    same(exact(a),exact(b),id,'numeric branches');
  }
}

export const dynamic = item => item.format === 'mf1' || item.format === 'mf2';
const widthOf = text => text.split(/\r\n?|\n/).reduce((n,line)=>Math.max(n,displayWidth(line)),0);

export function checkMessage(item,target) {
  const {id,format,source,maxWidth} = item;
  requireThat(typeof target==='string' && target.trim() && target.isWellFormed(),
    id+': expected nonempty, well-formed text.','INVALID_ARGUMENTS',{id});
  if (!dynamic(item)) {
    if (maxWidth !== undefined) {
      const width=widthOf(target);
      requireThat(width<=maxWidth,id+': width '+width+' exceeds '+maxWidth,
        'WIDTH_OVERFLOW',{id,width,maxWidth});
    }
    return;
  }
  try {
    if (format==='mf1') {
      const original=parseMF1(source), candidate=parseMF1(target);
      same(mf1Inputs(original),mf1Inputs(candidate),id,'input variables');
      compareMF1(original,candidate,id);
    } else compareMF2(source,target,id);
  } catch (error) {
    if (error instanceof ToolError) {
      error.details.id=id;
      throw error;
    }
    throw new ToolError('MESSAGE_SYNTAX',id+': '+error.message,{id});
  }
}

export function render(item,locale,text,cases) {
  checkMessage(item,text);
  const options = {bidiIsolation:'none'};
  let index = -1;
  try {
    const runtime = item.format==='mf1' ? mf1ToMessage(locale,text,options)
      : item.format==='mf2' ? new MessageFormat(locale,prepareMf2(text),options) : null;
    const outputs = cases.map((args,i)=>{
      index=i;
      const value=runtime ? runtime.format(args,e=>{throw e;}) : text;
      const width=widthOf(value);
      return {text:value,width,fits:item.maxWidth===undefined ? undefined : width<=item.maxWidth};
    });
    return {id:item.id,locale,outputs,coverage:'supplied cases only'};
  } catch (error) {
    throw new ToolError('RENDER_FAILED',item.id+': '+error.message,{id:item.id,caseIndex:index});
  }
}
