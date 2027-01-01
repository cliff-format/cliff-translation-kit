import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {exchange} from './tickets.mjs';
import {Server,StdioServerTransport,CallToolRequestSchema,ListToolsRequestSchema} from './vendor/dependencies.mjs';
import {coordinator} from './coordinator.mjs';
import {definitionsFor,argumentsFor,assignmentTool} from './schema.mjs';
import {selectProfile,promptFor} from './profiles.mjs';
import {ToolError,failure} from './errors.mjs';

// Anchor resources to this workspace, independent of the client's process directory.
// Only send the prompt to clients that do not already load it from a file.
const args = process.argv.slice(2);
const profile = selectProfile(args);
const instructions = args.includes('--instructions') ? promptFor(profile) : undefined;
const root=fileURLToPath(new URL('../../',import.meta.url));
const role=args.find(arg=>arg.startsWith('--worker='))?.slice(9);
if(role!==undefined && (!['antigravity-app','copilot'].includes(profile) || !['cliff-draft','cliff-reviewer'].includes(role)))
  throw new Error('Unknown desktop worker.');
const worker=role && {root,role,profile,instance:randomUUID()};
const name=worker && profile==='copilot' ? role.replace('-','_') : 'cliff';
const server = new Server({name,title:name==='cliff'?'CLIFF Translation Kit':role,version:'1.3.0'},{capabilities:{tools:{}},instructions});
const execute=worker ? (_name,args,meta,signal)=>exchange(args,meta,signal,worker) : coordinator(root,server,profile);

const channel=profile==='codex' && process.env.CLIFF_CODEX_CHANNEL;
const ticketOnly=!!worker || channel==='assignment';
const tools = ticketOnly ? [assignmentTool(profile)] : definitionsFor(profile);
if(worker && profile==='antigravity-app') tools[0]._meta={'antigravity/alwaysLoad':true};
if(channel==='coordination') {
  // Desktop children inherit the base prompt. Discover the workflow only with scan.
  tools.find(tool=>tool.name==='scan').description+='\n\n'+promptFor(profile);
}
server.setRequestHandler(ListToolsRequestSchema,()=>({tools}));

// Use the same structured recovery path for schema errors and business rules.
server.setRequestHandler(CallToolRequestSchema,async ({params},{signal})=>{
  try {
    const {args,error,issues}=argumentsFor(params.name,params.arguments,ticketOnly,profile);
    if(error) throw new ToolError('INVALID_ARGUMENTS',error,{issues});
    const result=await execute(params.name,args,params._meta?.['x-codex-turn-metadata'],signal);
    return {content:[{type:'text',text:JSON.stringify(result)}]};
  } catch(error) {
    return {isError:true,content:[{type:'text',text:JSON.stringify(failure(error))}]};
  }
});
await server.connect(new StdioServerTransport());
