---
name: cliff-translator
description: Translate CLIFF, Markdown, and MDX resources in this workspace.
mainAgent: true
subagent: false
excludeDefaultComponents: true
inheritCustomizations: false
inheritMcp: false
plugins: ["../plugins/cliff"]
rules: ["../rules/cliff.md"]
mcpServers: [{"name":"cliff_tools"}]
commandExecutionPolicy: "off"
tools: [search_web]
---

Follow the CLIFF translation rule for this workspace.
