# CLIFF Translation Kit 的 MCP 工具

打开翻译工作区，在新会话中指定工作区内的资源目录。首次使用建议用副本检查项目约定。

> 翻译 projects/demo 下所有已经声明目标语言的 CLIFF 文件。先清点，再分批翻译并写回。保留已审内容和显式空值。把需人工确认的条目按语言列出。

如果需要新增术语表、修订已有译文或生成 Markdown 副本，可以像下面这样说明授权和输出路径。

> 允许为 projects/demo 下的简体中文资源新建术语表并关联依赖。将 help.en-US.mdx 的中文译文写到同目录的 help.zh-CN.mdx，保留英文原件。

## 工具

主会话负责清点和调度。专职翻译代理提供初译与修订，独立审校代理提交结论。MCP 服务负责版本检查、写入、回读和验收。下表省略客户端前缀，路径相对于工作区。

| 名称 | 用途 |
| --- | --- |
| `scan` | 分页枚举目录中的语言、文件角色、状态统计和解析错误。 |
| `read_batch` | 完整解析文件，返回一批单位及其修订标识。CLIFF 默认筛选缺少目标的初始条目。用 `view=all` 查看已有译文，`view=held` 查看已有目标的初始条目。 |
| `apply` | 提交跨语言任务列表。用 `dry_run` 预览，用 `audit` 只读审校。 |
| `validate` | 检查语法、依赖、引用、宽度和消息参数。文件布局默认仅提示，`layout=true` 时强制检查。 |
| `render` | 用样例参数渲染纯文本、MF1 或 MF2。结果只覆盖提供的样例。 |
| `glossary` | 经明确授权，向已关联的同语言对术语表追加新 ID，或新建 `terms.<目标语言>.cliff` 并关联标准文件。操作后重读批次。 |
| `checkpoint` | 读取或追加进度记录。Codex 主会话查询运行状态，子代理领取并提交单次任务。 |

## 编辑规则

- MCP 的 `apply` 只接受调度参数。旧版的 `apply.changes` 和 `checkpoint.verify` 已停用。翻译代理不得指定写入位置。服务校验每批完整 ID、原始文件、术语依赖和验收记录，再统一写入。
- 如果单条文本、继承上下文或文件头过长，`read_batch` 返回 `fragment.text`。继续发送同一 `path` 和上次的 `continuation`。将各段原样连接，再按 JSON 读取完整页面。最后一段才发放该页的 `revision` 和 `next`。分段期间文件变化时，从原页重新开始。每条译文仍须一次提交完整内容。
- 严格解析 CLIFF，保留声明、继承操作、注释和文件顺序。仅填充没有 `target` 的 `initial`。明确授权修订时才传 `revise=true`，仅支持单行双引号的 `translated` 目标。已审、已定稿和待确认条目受保护。
- 术语匹配以依赖关系、语言对和源文子串为依据。检查冲突或词形变化时单独读取术语表。普通写回不修改术语表依赖。术语表和源文件分别保存，如果第二次保存失败，先核对两个文件再继续。
- Markdown 和 MDX 仅替换语法树中的可见文本。每段的 `context.before` 和 `context.after` 提供只读的邻接内容，可区分按钮变量和代码。提交对应 `source` 的译文即可。原始文件头、导入、代码、链接地址、组件和表达式保持原样。工具不执行文档代码。站点自动生成的锚点及运行时行为需在实际项目核对。
- 路径限制在工作区。隐藏目录、符号链接、共享硬链接、工具目录、工作区根目录的 `README.md` 和代理指令均排除。项目子目录中的 `README.md` 仍可翻译。进度记录使用单独的受限接口。
- `apply` 在保存前复查版本并替换同目录文件。多个客户端同时编辑同一文件仍有竞争风险。跨文件操作不提供事务保证。动态宽度、特定运行时函数及未覆盖的分支需要另行验证。

## 回读与交付

当用户指定输入边界时，在翻译或修订任务中传入 `tasks[].samples`。每个动态 ID 提供一组参数。例如，`[{"id":"game.ui.shift.Alert","cases":[{"name":"甲乙丙丁戊己庚辛"},{"name":"ABCDEFGHIJKL"}]}]` 同时检查 8 个汉字和 12 个拉丁字母。这些样例与译者的样例一起重放。只读审校和恢复草稿使用已保存的样例。

调度时用 `brief` 传递用户要求、受众、人物关系、文风、术语依据、文化背景和运行时样例范围。初译、返修和独立审校均采用[同一套专业规范](standards.mjs)。对需要考证的用语，主会话只检索公开关键词，记录来源、日期及对译法的影响。无法确认时保留原文。

译者可以在 `changes` 中为有疑问的条目返回 `{"id":"原 ID","blocked":"原因或待查问题"}`。每个 ID 必须出现一次。工具保留这些条目并继续审校其他译文。检查 `files[].blocked` 和 `verified`。`savedVerified` 只表示已保存部分通过验收。全部受阻时不新建输出。取得可靠依据后，把证据写进 `brief`，只重派原先受阻的 ID。只读审校的 `findings` 列出各项问题及原因。

将同一批次的路径放入一次 `apply`，最多 64 个任务。以下示例把两种语言的 CLIFF 资源和一份文档交给调度器。

```json
{
  "tasks": [
    {"path":"projects/demo/menu.zh-CN.cliff"},
    {"path":"projects/demo/menu.ja-JP.cliff"},
    {"path":"projects/demo/help.mdx","to":"zh-CN","output":"projects/demo/help.zh-CN.mdx"}
  ],
  "brief":"保留角色称呼。中文界面统一使用“船位”。",
  "parallel":4
}
```

- `dry_run:true` 只返回计划，不调用模型。按语言和共享依赖分组，每页最多 16 项，以约一万字符为拆分参考。单个条目保持完整。超过两页的文件可并行分批，前后文随批次提供。同一文件的各批次全部成功后统一写入。并发数可设为 1 至 6。
- CLIFF 以头部为准。Markdown 和 MDX 必须提供 `to`。续译时使用已保存的目标路径，省略 `output`，跳过已记录条目。局部处理用 `ids` 限定范围。授权改译必须同时提供 `revise:true` 和具体 ID。
- `audit:true` 仅读取原文和已有非空译文对，不写入验收结果。任务中的 `reviewOnly:true` 用于恢复本套件已保存的未验收草稿，可以触发修订和写回。核对 `review.reviewed`，不要把文件中所有旧译文计入本轮已审校数。
- 可识别的 Codex 主线程默认使用原生派发。若无法启动子代理或缺少任一专职角色，传 `native:false` 使用后备通道。主会话为 `spawn` 中每个任务启动独立的指定角色，完成后向 `checkpoint` 传入 `run`。重复到 `done:true`。中止时传 `run` 和 `cancel:true`。每个任务单十分钟过期，连接断开后应检查磁盘状态，重新调度。
- 子代理只调用 `checkpoint`，以 `ticket` 领取任务。有 `fragment` 时追加 `offset` 读取至 `next` 为空，拼接并解析后再提交。提交时发送相同 `ticket` 和序列化为 JSON 字符串的 `answer`。每个线程只承担一个任务。其他平台由宿主或 MCP 服务直接传递任务和结果。
- 保存前检查动态样例，定位到具体条目的错误最多交回翻译代理修订两次。写入后回读全部改动并独立审校。发现明确问题时由新的翻译代理核对建议并修订，重放样例，重新验收。最多三轮审校、两次审后修订。失败时查看 `files[].error`，保留已通过的文件，按需重试。
- 核对每个文件的 `verified`、`held`、`pending`、告警和修订数。只读检查不授予验收状态。普通进度记录不影响验收。

`readback.tracked` 统计工具保存过的不同 ID，含授权修订。`reopened` 统计已向译者或独立审校器返回的 ID，`missing` 最多列出 8 个未读 ID。`verified` 表示该版本通过了上述检查。`readback.review` 记录轮次、审校数、修订数、前 8 个修订 ID 和完成时间。另查 `pending`、`held` 和告警。验收不会把 CLIFF 条目提升为 `reviewed` 或 `final`。旧版验收记录需要重新审校。

保存和验收会在资源同级的 `.translation/qa-*.json` 记录版本、条目 ID、回读进度及动态样例参数。请使用虚构参数，避免提交这些本地文件。只读操作和试写不会写入记录。先后修改同一文件时，工具保留其他已回读条目，改译的 ID 需要重读。依赖变更后重新回读，外部改动文件后旧记录失效。校验会实际重放匹配的样例。资源和记录分开保存，遇到 `QA_STATE` 应先检查磁盘上的成稿和记录，再决定是否重试。

Markdown 和 MDX 在首次改动时还会记录对应的原文片段，供原地翻译和跨会话审校使用。旧项目若缺少原文记录，请从原件重新制作副本。

## 配置独立审校器

调度结果中的 `translationChannel` 和 `reviewChannel` 分别标明实际使用的通道。Codex 在提交前的 `validate` 显示后备能力。专职请求含原文、语言、上下文、用户约定和匹配的术语，审校时还包含译文。请确认服务适合处理项目内容。

所有入口按以下顺序选择通道。只有上一级能力缺失时才选择下一级。审校已开始后，拒绝、超时、响应不完整或格式错误都会中止验收。可在验收记录的 `readback.review.channel` 中核实实际通道。

- `native` 由 Codex 原生派发、DSH 预设或 OpenCode 插件创建专职代理。每次请求都使用新上下文。仅运行 MCP 服务时无法主动创建宿主子代理。
- `sampling` 使用客户端声明支持的 MCP Sampling。请求不附加对话上下文或工具。
- `command` 使用独立 CLI。分别通过 `CLIFF_TRANSLATOR` 和 `CLIFF_REVIEWER` 指定可信程序。值为 JSON 数组，首项为绝对可执行路径，其余项为固定参数。设为 `off` 可单独禁用某个角色的 CLI 兜底。
- `unavailable` 表示缺少可用通道。请在启动客户端前设置环境变量，或使用宿主的 MCP 环境配置。重启 MCP 服务后再次检查。工具不会读取翻译项目中的命令，也不会把普通自检当成独立审校。

未为对应角色配置命令时，Codex 优先检查宿主提供的 CLI 路径。Codex、GitHub Copilot 和 Grok Build 也会查找 PATH 中各自的 `codex`、`copilot` 或 `grok`。Windows 需要可直接执行的 `.exe`。每页启动独立进程，使用 CLI 的登录账号、默认模型和额度。请确认它们符合项目要求。自定义模型、仅有脚本启动器或桌面端无法找到命令时，可显式指定可信审校器。

例如，在 Windows PowerShell 中可选择已登录的 Codex CLI 作为审校器。在同一终端启动客户端，确认 MCP 服务能继承该变量。此命令只修改当前终端的环境。每次请求都会启动新的只读会话并使用账号额度。下例让两种角色共用同一程序，每次都创建独立进程。

```powershell
$env:CLIFF_REVIEWER = ConvertTo-Json -Compress -InputObject @(
  (Get-Command codex.exe).Source, 'exec', '--ephemeral', '--ignore-user-config',
  '--skip-git-repo-check', '--no-subagents', '--no-read-memories', '--web-search', 'disabled',
  '--sandbox', 'read-only', '--disable', 'shell_tool', '--disable', 'apps',
  '--disable', 'plugins', '--disable', 'hooks', '--color', 'never', '-'
)
$env:CLIFF_TRANSLATOR = $env:CLIFF_REVIEWER
```

自定义程序以临时目录为工作目录，不经过 shell。程序应在独立上下文中读取标准输入的一行 JSON，包含 `instructions` 与 `data`。翻译请求含 `data.stage`，返回 `{"changes":[{"id":"t1","target":"完整译文"}]}`。每个 ID 仅出现一次。动态消息另附 `cases`。审校请求按每项的 `id` 仅返回一个判断。标准输出只写一个 JSON 对象，退出码为零。单次超时 120 秒，输出上限为 1 MiB。长文件还需留意宿主的工具调用超时。

```json
{
  "results": [
    {"id":"t1","decision":"pass"},
    {"id":"t2","decision":"fix","reason":"遗漏否定","target":"请勿取消预订。"},
    {"id":"t3","decision":"block","reason":"缺少图标，无法消歧"}
  ]
}
```

只在明确错误且 `editable` 为真时提供完整修订。无法判断时使用 `block`，这一轮不会写入任何修订。只有全部条目都为 `pass` 才验收。

## 消息与显示检查

MF1 按分支核对变量、格式参数、精确数字分支和偏移量。MF2 核对声明、选择器、函数选项和标记。可调整词序和目标语言所需的复数类别。工具会保守地拒绝某些需要改写表达式的翻译，需人工复核。原有显式空目标保留，初始状态的空目标列入待确认项。新提交的空译文会被拒绝。

翻译代理为动态条目提供 `cases`，也可用 `render` 单独检查。示例参数为 `[{"name":"小林"},{"name":"约翰逊"}]`。保存前工具重新渲染同一版本、ID 和候选已知的样例。任一已测样例超宽都会阻止整批保存。更换候选后应再次传入有代表性的参数。`validate.samples` 只接受已保存、译文非空且不处于待确认状态的 MF1 或 MF2 条目。

| 返回值 | 如何使用 |
| --- | --- |
| `valid` | 是否存在已检测到的错误。另查 `warnings`、`held` 和 `pending`。 |
| `runtime.tested` / `runtime.caseCount` | 实测动态条目数和样例数。 |
| `runtime.untested` | 未用样例渲染的动态条目数。 |
| `runtime.complete` | 遇到动态消息时保持为假。有限样例不足以证明所有运行时输入和分支都已覆盖。 |
| `saved` | 试写成功时仍为假。只有写入并回读后才为真。 |

## 错误恢复

工具失败时返回带有 `code`、`message`、`recovery` 的 JSON。检查相关的 `id`、`field`、`branch` 和 `caseIndex`。文件校验结果通过 `issues` 分页返回。

| 错误码 | 操作 |
| --- | --- |
| `REVIEW_REQUIRED` | 确认审校器可用并逐项返回合法判断，再重试验收。 |
| `REVIEW_BLOCKED` | 解决歧义或反复修订的问题，再重新回读和验收。 |
| `REVIEW_SOURCE_REQUIRED` | 使用未修改的文档原件重新生成副本。 |
| `SPAN_WHITESPACE` | 将译文首尾空白替换为 `spans` 指定的 `leading` 和 `trailing`。空串表示不加空格。整批重试。 |
| `READBACK_REQUIRED` | 从返回的 `offset` 开始，用 `view: "all"` 读完待核对的成稿。 |
| `QA_STATE` | 核对目标文件和本地验收记录的版本、格式及访问权限。 |
| `STALE_BATCH` / `OUT_OF_BATCH` | 重新读取含目标 ID 的页面，核对现有译文及依赖。 |
| `MESSAGE_MISMATCH` / `MESSAGE_SYNTAX` | 根据分支和预期参数修订候选。 |
| `SAMPLES_REQUIRED` / `WIDTH_OVERFLOW` | 提供样例，或缩短译文后用原参数复测。 |
| `PROTECTED` / `VALIDATION_FAILED` | 核对状态和全文件诊断，超出修改权限时报告用户。 |
| `CHECK_SAVED` | 核对受影响的文件和术语表关联，再决定如何继续。 |

批次标识和未保存的候选样例只在当前 MCP 进程内保留。已保存样例可从验收记录恢复。审校代理会收到每个动态条目前 12 个样例的渲染结果，每个结果最多 300 个字符，便于核对单复数和语法。工具在每轮复审时重放全部已保存样例。

## 便携环境与维护

入口 `server.mjs` 从自身所在目录上溯两级确定工作区根目录。工具通过标准输入输出传递 MCP 消息。原生适配加载 [translator.md](../translator.md) 或嵌入主智能体的同一份提示词。通用客户端可用 `--instructions` 在 MCP 初始化时获取提示词。请选择一种加载方式，避免重复。

[profiles.mjs](profiles.mjs) 根据 `--profile=<平台>` 选择[工具和字段说明](profiles/)。便携安装只含一个平台，未指定时自动选择。源码默认使用 Codex，旧参数 `--compact` 对应通用 MCP，`--compact --antigravity` 对应桌面版。各平台共用 [schema.mjs](schema.mjs) 的参数校验和读写标记，以及 [service.mjs](service.mjs) 的执行逻辑。

CLIFF 核心库保存在 [vendor/cliff-core](vendor/cliff-core/README.md)，其余依赖已打包为 `vendor/dependencies.mjs`。许可汇总见 [THIRD-PARTY-NOTICES.txt](vendor/THIRD-PARTY-NOTICES.txt)。服务需要 Node.js 22.14 及以上版本，Codex 启动器也能复用客户端运行时。

只在维护第三方库时需要 npm。在源码工作区的 `.codex/tools/` 下用 `npm ci --ignore-scripts` 按锁文件恢复构建依赖，再用 `npm run build:deps` 从 `third-party.mjs` 重新生成依赖和许可清单。发布前在同一目录执行 `node --test test/*.test.mjs`。便携安装器只带运行所需的文件和文档。
