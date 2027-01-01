# CLIFF Translation Kit 的 Codex 适配

本目录可单独作为 Codex 翻译环境使用。提示词、配置、工具和解析库都在本目录。将外层文件夹作为独立项目打开。

## 工具加载

主会话和子代理共用简短的 [session.md](session.md)。主会话发现 `cliff.scan` 时加载完整的 [translator.md](translator.md)。派发时传递任务单 UUID 和用户授权的本地提交范围。子代理按角色配置搜索 `assignment checkpoint`，限定返回一项，再从任务单读取本次所需的标准、数据和输出格式。

`assignment` 服务只发布 `checkpoint`，参数为 `ticket`、`offset` 和 `answer`。Codex 的工具搜索控制进入上下文的内容。服务端另行验证父子线程和任务单归属。宿主提供的工具搜索、模型查询、网页搜索和个人指令仍可能出现。

[模型目录](catalog.json)使用 V1 子代理和 `deferred_mcp_resource_tools`。在支持工具搜索的 Codex 中，主会话需要派发任务时通过 `tool_search` 查找 `spawn_agent`、`wait_agent` 和 `close_agent`。MCP 资源工具也按需加载。联网搜索和模型查询仍可直接调用。更新配置后，请新建会话。

## 开始翻译

1. 在目标电脑上安装并登录支持本地 MCP 的 Codex。工作区默认使用 GPT-6 Luna Low，翻译和审校子代理也使用 Low。账号需要有该模型的使用权限。
2. 整体复制工作区，或解压便携包。确认外层文件夹里有 `.codex/config.toml`。macOS 和 Linux 的文件管理器可能隐藏以点开头的目录。
3. 将资源放入同级的 `projects` 目录，例如 `projects/demo`。使用已有项目时，保留其目录结构、术语表和隐藏的 `.translation` 进度目录。
4. 在 Codex 中打开包含 `.codex` 的**外层文件夹**。确认副本来源可信后，按 Codex 提示信任新路径。新建会话，发送翻译要求。

Codex 桌面端和 CLI 会从已信任项目的 [`.codex/agents/`](https://learn.chatgpt.com/docs/agent-configuration/subagents) 自动加载角色。无需复制到用户目录或修改全局配置。安装时已打开的会话请重新创建。首次使用可先做只读检查。主会话按[调度规范](translator.md)工作。工作区提供 [cliff-translator](agents/cliff-translator.toml) 和 [cliff-reviewer](agents/cliff-reviewer.toml) 两个专职角色。主会话使用 `apply` 提交文件列表，按返回的任务单派发子代理，再用 `checkpoint` 跟踪进度。子代理直接领取和提交任务，主会话无权提交译文或审校结论。

当前版本依赖 Codex 传递的父子线程信息。工具校验所属会话、父线程、领取线程和任务范围，不能仅凭 TOML 限制整个宿主的角色列表。主会话按任务单指定 `agent_type`。若缺少任一自定义角色，或原生派发不可用，按[配置说明](tools/README.md#配置独立审校器)使用 Sampling 或独立 CLI。子代理和 CLI 均消耗账号额度。

> 请用 CLIFF 的 scan 工具清点 projects/demo，按目标语言汇总待译数、待确认数和文件错误。只读检查。

交互式 CLI 在工作区根目录运行 `codex`。使用 `codex exec` 批量处理已信任的非 Git 工作区时，若客户端要求检查 Git 仓库，可加 `--skip-git-repo-check`。这个参数只跳过 Git 检查，仍需[信任项目](https://developers.openai.com/codex/config-basic/)才能加载项目配置。

若 CLI 提示未信任工作区，项目级配置和工具可能未加载。请先检查工作区来源和配置，再按客户端提示处理信任。非交互任务还需要允许 `apply` 和 `checkpoint` 执行调度、写回及验收。若工具缺失或写入未获批准，保留未验收状态，重新连接后按[工具说明](tools/README.md#回读与交付)继续。

开始翻译时可以这样说。

> 翻译 projects/demo 下所有已声明目标语言的 CLIFF 资源。逐批写回并校验，保留已审内容与显式空值。按语言汇总结果，列出待确认项。

工作区优先复用 Codex 自带的 Node.js，也可使用系统 Node.js 22.14 及以上版本。如果两者都不可用，请[安装 Node.js](https://nodejs.org/) 并重启 Codex。使用已有工具无需运行 npm 命令。模型推理和实时网页查证仍需相应的网络及账号权限。

## 迁移和备份

- **只带走翻译环境**。复制完整 `.codex` 到一个新建的空目录。将该目录作为独立工作区打开。避免覆盖已有开发项目的配置。
- **连同工作一起迁移**。复制整个工作区，包含 `projects` 下的原稿、译文、术语表和进度。工作区不包含 Codex 登录信息、信任记录或聊天记录。换机后新建会话，要求从项目的进度记录继续。
- **跨系统迁移**。从 Windows 向 macOS 或 Linux 传输时优先使用带执行权限的 `.tar.gz` 包。保留 `.codex/runtime/launch` 的 LF 换行和 Unix 可执行权限。原工作区里的 `samples` 仅供试用。

## 目录和故障排查

| 文件 | 作用 |
| --- | --- |
| [config.toml](config.toml) | 配置模型、原生网页搜索、项目功能和 MCP 服务。 |
| [translator.md](translator.md) | 主会话调度规则和子代理领取任务的步骤。 |
| [tools/coordinator.mjs](tools/coordinator.mjs) | 按语言、依赖和文本长度调度任务，统一写回和验收。 |
| [tools/profiles/codex.json](tools/profiles/codex.json) | 按需加载的七个翻译工具及其参数说明。 |
| [catalog.json](catalog.json) | 工作区使用的模型能力配置。 |
| [tools/README.md](tools/README.md) | 七个工具的用法、编辑规则和错误处理。 |
| [tools/schema.mjs](tools/schema.mjs) | 模型按需加载的工具描述及字段约束。 |
| [runtime/README.md](runtime/README.md) | Node.js 查找顺序、版本要求和故障排查。 |

如果工具未出现，确认打开了正确的外层目录，当前路径已受信任，且本地 MCP 受允许。改动配置或移动目录后新建会话。原版 Codex 的[项目配置](https://developers.openai.com/codex/config-basic/)和 [MCP 说明](https://developers.openai.com/codex/mcp/)介绍了相关设置。

如果 Unix 系统报告权限不足，优先重新解压原始归档到允许执行程序的本地目录。若已确认副本完整可信，且仅缺少执行权限，也可以在工作区根目录运行一次以下命令。

```sh
chmod +x .codex/runtime/launch
```
