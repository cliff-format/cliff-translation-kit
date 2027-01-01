# Node.js 启动方式

翻译工作区只包含启动器和工具依赖。启动器在本机寻找 **Node.js 22.14 或更高版本**，不安装软件，不修改系统环境变量。每次启动都重新检查候选路径和版本，Codex 更新后通常无需调整工作区。

## 查找顺序

1. 优先读取 Codex 提供的 `CODEX_MCP_NODE_PATH`。工作区通过 [MCP 的 env_vars 配置](https://developers.openai.com/codex/mcp/) 将运行时路径转交给本地服务。Node REPL、Shell 和浏览器工具均可保持关闭。
2. 如果该路径缺失或版本不合适，检查 Codex 的其他运行时路径和本地缓存。该做法参考了 OpenAI 的 [Windows 启动器](https://github.com/openai/codex-security/blob/main/plugins/codex-security/scripts/launch_codex_security_mcp.cmd)和 [macOS、Linux 启动器](https://github.com/openai/codex-security/blob/main/plugins/codex-security/scripts/launch_codex_security_mcp)。不同客户端可提供不同的运行环境。
3. 最后检查系统 `PATH` 中的 Node.js。仅安装独立 Codex CLI 的环境也能通过这种方式使用工具。

Windows 使用 [launch.cmd](launch.cmd)。macOS 和 Linux 使用 [launch](launch) 和系统的 `/bin/sh`。两者都会先执行 [check.cjs](check.cjs) 确认版本，保留标准输入和标准输出供 MCP 通信。工具入口是 [server.mjs](../tools/server.mjs)。

## 启动失败

- 如果 Codex 提示未找到兼容的 Node.js，请从 [Node.js 官网](https://nodejs.org/) 安装支持的 LTS 版本，完全退出并重启 Codex。确认可在新终端运行 `node --version`，再打开工作区并新建会话。
- 如果 Windows 上的桌面运行时不可执行，启动器会尝试其他候选路径。系统 Node.js 也可用作后备。
- 如果 macOS 或 Linux 上的启动文件缺少执行位，在工作区根目录执行 `chmod +x .codex/runtime/launch`，或重新解压原始归档。
