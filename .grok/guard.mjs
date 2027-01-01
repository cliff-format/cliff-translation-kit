import {readFileSync} from 'node:fs';
import {basename, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

// Agents Window checks the server identity separately from the tool category.
const {hook_event_name, tool_input, tool_name, mcp_server_name} = JSON.parse(readFileSync(0, 'utf8'));
const tools = ['scan', 'read_batch', 'apply', 'validate', 'render', 'checkpoint', 'glossary'];
const web = ['WebSearch', 'WebFetch', 'Fetch', 'web_search', 'web_fetch'];
const reason = 'Use only the cliff MCP tools and public web research in this workspace.';
const mode = process.argv[2];
if (mode === 'cli') {
  // The TUI resolves use_tool to the qualified name before PreToolUse.
  const allowed = tool_name === 'search_tool' || web.includes(tool_name) ||
    tools.some(name => tool_name === 'cliff__' + name);
  console.log(JSON.stringify(allowed ? {} : {decision:'deny', reason}));
} else {
  // Grok Build 3.37.9 qualifies the server key with the single project root.
  const project = basename(dirname(dirname(fileURLToPath(import.meta.url))));
  const cliff = mcp_server_name === 'cliff' || mcp_server_name === 'project-0-' + project + '-cliff';
  const task = tool_name === 'Task' && ['cliff-draft','cliff-reviewer'].includes(tool_input?.subagent_type ?? tool_input?.subagentType) &&
    typeof tool_input.prompt === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(tool_input.prompt.trim());
  const allowed = mode === 'tool' && (
    (hook_event_name === 'beforeMCPExecution' && cliff && tools.includes(tool_name)) ||
    (hook_event_name === 'preToolUse' && (task || web.includes(tool_name) || tools.some(name => tool_name === 'MCP:' + name)))
  );
  console.log(JSON.stringify(allowed ? {permission:'allow'} : {permission:'deny', agent_message:reason}));
}
