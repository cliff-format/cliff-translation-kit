// Probe only the version. A failed candidate leaves MCP stdin untouched.
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 14)) process.exitCode = 1;
