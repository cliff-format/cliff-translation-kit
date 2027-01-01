In Agents Window use cliff MCP apply(native:true). Call Task once per spawn with subagent_type=role and prompt=ticket. Await each batch, then checkpoint(run) until done:true. Cancel failed runs with run and cancel:true.

In Terminal UI find the needed operation with search_tool (e.g. query "cliff__scan"). Use limit 1 for exact matches. Refine partial results by name. Pass the returned tool_name (e.g. `cliff__scan`) and JSON tool_input object to use_tool. Report missing operations. Reread after reconnecting. Use web search and fetch for public evidence.
