import {readFileSync} from 'node:fs';
import {z} from './vendor/dependencies.mjs';
import {GLOSSARY_TYPES} from './vendor/cliff-core/index.js';

// Profiles share content limits and access hints.
const text=z.string().min(1);
const limit=z.number().int().min(1).max(100);
const offset=z.number().int().nonnegative().optional();
const flag=z.boolean().optional();
const cases=z.array(z.record(z.string(),z.union([z.string(),z.number().finite(),z.boolean()]))).min(1).max(30);
const samples=z.array(z.strictObject({id:text,cases})).min(1).max(100).optional();
const schema = {
  scan:z.strictObject({folder:text.optional(), offset, limit:limit.optional()}),
  read_batch:z.strictObject({
    path:text, view:z.enum(['pending','all','held']).optional(), offset, limit:limit.optional(), continuation:text.optional()
  }),
  apply:z.strictObject({
    tasks:z.array(z.strictObject({path:text,to:text.optional(),output:text.optional(),
      ids:z.array(text).min(1).max(100).optional(),revise:flag,reviewOnly:flag,samples})).min(1).max(64),
    brief:text.max(6000).optional(),parallel:z.number().int().min(1).max(6).optional(),native:flag,dry_run:flag,audit:flag
  }),
  validate:z.strictObject({
    path:text, layout:flag, offset, samples
  }),
  render:z.strictObject({path:text, id:text, target:text.optional(), cases}),
  checkpoint:z.strictObject({folder:text.optional(), name:text.optional(), append:text.optional(), offset,
    run:z.string().uuid().optional(),cancel:flag,ticket:z.string().uuid().optional(),answer:text.max(1024*1024).optional()}),
  glossary:z.strictObject({
    path:text, revision:text, glossary:text, authorized:z.boolean(), group:text.optional(), dry_run:flag,
    terms:z.array(z.strictObject({
      id:text, source:text, target:text, type:z.enum([...GLOSSARY_TYPES]), context:text
    })).min(1).max(50)
  })
};

const assignment = schema.checkpoint.pick({ticket:true,offset:true,answer:true}).required({ticket:true});

const copilotAssignment=assignment.extend({ticket:z.string().regex(/^[dr]_[A-Za-z0-9_-]{16}$/)});
const copilotParent=schema.checkpoint.omit({ticket:true,answer:true}).extend({
  run:z.string().regex(/^[A-Za-z0-9_-]{16}$/).optional()
});

export function assignmentTool(profile) {
  const {$schema,...inputSchema}=z.toJSONSchema(profile==='copilot'?copilotAssignment:assignment,{target:'draft-7'});
  return {name:'checkpoint',inputSchema,
    description:'Local IPC to the issuing coordinator. Claim with ticket alone. Join fragments verbatim via offset=next until null. Submit the same ticket with serialized JSON in answer.'};
}

const shapes = Object.entries(schema).map(([name,validator]) => {
  const {$schema,...inputSchema}=z.toJSONSchema(validator,{target:'draft-7'});
  const write=['apply','checkpoint','glossary'].includes(name);
  return {name,inputSchema,annotations:{readOnlyHint:!write,destructiveHint:write,openWorldHint:false}};
});

function nonempty(value, key) {
  if (typeof value !== 'string' || !value.trim()) throw new Error('Missing CLIFF description for ' + key);
  return value;
}

// Resolve fields against the schema itself. No profile can override types or permissions.
export function definitionsFor(profile) {
  if (!/^[a-z]+(?:-[a-z]+)*$/.test(profile)) throw new Error('Invalid CLIFF profile');
  const help=JSON.parse(readFileSync(new URL('./profiles/' + profile + '.json', import.meta.url),'utf8'));
  if (Object.keys(help).length !== shapes.length) throw new Error('Unexpected tool count in ' + profile);
  return structuredClone(shapes).map(tool => {
    const {name,inputSchema}=tool;
    if (profile === 'antigravity-app' && name === 'scan') tool._meta={'antigravity/alwaysLoad':true};
    if(profile==='copilot' && name==='checkpoint')
      inputSchema.properties=z.toJSONSchema(copilotParent,{target:'draft-7'}).properties;
    const entry=help[name];
    tool.description=nonempty(entry?.description, profile + '/' + name);
    for (const [path, text] of Object.entries(entry.fields ?? {})) {
      let node=inputSchema;
      for (const part of path.split('.')) {
        const array=part.endsWith('[]');
        const key=array ? part.slice(0,-2) : part;
        node=node.properties && Object.hasOwn(node.properties,key) ? node.properties[key] : undefined;
        if (array) node=node?.items;
        if (!node) throw new Error('Unknown CLIFF field ' + profile + '/' + name + '.' + path);
      }
      node.description=nonempty(text, name + '.' + path);
    }
    return tool;
  });
}

export function argumentsFor(name,values,ticketOnly=false,profile) {
  if(ticketOnly && name!=='checkpoint') return {error:'Expected assignment checkpoint.'};
  if (!Object.hasOwn(schema,name)) return {error:'Unknown CLIFF tool.'};
  const parser=profile==='copilot' && name==='checkpoint'
    ? (ticketOnly?copilotAssignment:copilotParent) : (ticketOnly?assignment:schema[name]);
  const result=parser.safeParse(values ?? {});
  if (result.success) return {args:result.data};
  const issues=result.error.issues.slice(0,5).map(i=>({
    field:i.path.join('.') || 'arguments',message:i.message.slice(0,240)
  }));
  return {error:issues.map(i=>i.field+' — '+i.message).join(', '),issues};
}
