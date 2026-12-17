---
layout: post
title: OpenCode & oh-my-openagent 更新追踪
date: 2026-04-13 12:00:00 +0800
categories: [tech, tools, tracking]
tags: [opencode, oh-my-openagent, CLI, 更新追踪]
description: 持续追踪 OpenCode 与 oh-my-openagent（原 oh-my-opencode）的版本更新，按季度组织，记录新特性用法与关键修复。当前追踪至 OpenCode v1.15.x / oh-my-openagent v4.1.x。
toc: true
---

> 持续追加型文档，每次工具更新后由 AI 代理追加新批次。
> oh-my-openagent 是 OpenCode 的插件平台，两者关联性强，合并追踪。

---

## 2026 年

### Q4（2026-10 ~ 12）

#### 2026-10 ~ 12 | v1.18.35 / v1.19.0 ~ v2.5.1 (OpenCode)

**信息截止**：2026-12-17 | **最新 Release**：`v2.5.1`（`2026-12-09`；官方主仓库现为 `anomalyco/opencode`）

本批次记录 OpenCode 从 `v1.19.x` 迈向 **OpenCode 2.0**（`v2.2.0 ~ v2.5.1`，`@opencode/cli`）的核心演进。另有独立守护进程 `process-daemon-v0.6.1`（`12-11`）与原生 Rust TUI 预览版 `cli-rs-v0.1.0-preview.6`（`12-11`）未混入稳定版本主表。

| 版本 | 日期 | 一句话 |
|------|------|--------|
| `v2.5.0 ~ v2.5.1` | 2026-12-09 | 远程 MCP 服务器默认跨打开目录共享连接池；新增 Copilot Auto 三档位（Efficiency/Balance/Intelligence）；修复 Windows `.cmd`/`.bat` 换行参数问题 |
| `v2.4.3 ~ v2.4.6` | 2026-11-29 ~ 12-08 | Gemini 原生 API 支持 `read` 音视频与自动裁剪回退；桌面端 `/automation` 管理面板与 `session.http.request` 拦截；MCP 断连自动恢复与后台会话持久化 |
| `v2.4.0 ~ v2.4.2` | 2026-11-23 ~ 26 | 内置桌面浏览器（可导入 Chrome/Edge/Firefox/Safari 登录态与扩展）；支持 `/automation` 定时/MCP 事件触发与 `generate_video`；`Always allow` 网页抓取收窄至单站 |
| `v2.3.0 ~ v2.3.2` | 2026-11-13 ~ 18 | Subagent 默认后台异步执行并主动汇报；超时 Shell 自动转后台；后台静默压缩；**修复 GPT-6.2 Prompt Caching**（单步未命中从 ~14K 降至 3 tokens） |
| `v2.2.0 ~ v2.2.7` | 2026-10-27 ~ 11-10 | OpenCode 2.0 公开线落地：`/goal <objective>`、内置 **Claude Agent** provider、脚本化 `opencode run -w`/`--archived`、MCP 连接池与 GUI 插件系统 |
| `v1.18.35 / v1.19.0 ~ v1.19.6` | 2026-10-06 ~ 11-17 | 提供 `opencode upgrade --major` 与桌面端后台升级至 2.0；下线 Session sharing；OpenAI `ultrafast` 服务层支持 |

##### 新特性用法

- **升级到 OpenCode 2.0 与接入个人 Claude 订阅**（`v1.19.0`、`v2.2.3 ~ v2.2.4`；注意 v1 插件需升级至 OpenTUI 0.9.4+，且原 `GITHUB_TOKEN` 不再用于 Copilot，需改用 `COPILOT_GITHUB_TOKEN` 或 OAuth）：

```bash
# 从 1.x 升级至 OpenCode 2.0，或全新安装 v2 CLI
opencode upgrade --major
npm i -g @opencode/cli@latest
```

```bash
# 在 OpenCode 中直接复用个人 Claude Code 订阅模型
claude auth login
# 随后在 OpenCode /connect 选择 "Claude Agent"
```

- **`/goal` 闭环、工作树脚本化与后台化执行**（`v2.2.1`、`v2.2.6`、`v2.3.0 ~ v2.3.1`）：

```bash
# 在独立 Git worktree 运行脚本任务并自动归档，不污染主收件箱
opencode run -w --archived "补充单测并修复类型错误"
```

```text
/goal 确保 auth 模块全部测试通过并清理未使用导出
/goal pause / resume / clear
/automation     # 管理定时、cron 或 MCP 事件驱动任务（需未禁用 automations）
```

- **远程 MCP 跨目录连接池与压缩比例缓冲**（`v2.2.5`、`v2.5.0`）：可在 `opencode.json` 用百分比设定压缩预留（同时适配小/大窗口模型），默认共享远程 MCP 连接（单个 server 可设 `pool: false` 关闭）：

```json
{
  "compaction": {
    "buffer": "20%",
    "background": true
  }
}
```

##### 关键 fix

- **GPT-6.2 Prompt Cache 天价未命中修复**（`v2.3.2`）：此前将系统提示词放在 Responses `instructions` 字段导致 GPT-6.2 每步重计费；现改为首条 developer message（覆盖 OpenAI/ChatGPT/Copilot/Zen/Azure/OpenRouter），Copilot `gpt-6.2-sol` 单步未命中由约 14,000 tokens 降至 3 tokens。
- **跨重启与多媒体大请求保护**（`v1.19.6`、`v2.4.5 ~ v2.4.6`）：历史图片超 25 MiB 或音视频超限时自动裁剪旧内联媒体再回退压缩，避免整轮失败；MCP 断连不再丢失工具列表，下次调用自动重连且支持轮转 refresh token 不掉线。
- **安全与权限收口**：下线 Session sharing；`"Always allow"` 网页抓取改为仅放行当前站点；`plugin.use` 策略严格校验实际安装的 npm/Git/URL 来源；企业管理员可通过 `experimental.server.pair` 禁用远程配对与隧道。

---

#### 2026-10 ~ 12 | v5.1.2 ~ v5.1.135 (OmO Native)

**信息截止**：2026-12-17 | **最新 Release**：`v5.1.135`（`2026-12-16`）

本批次记录独立原生版 **OmO Native（`omo`）** 在 Q4 的高频演进（OpenCode v1 插件已于 `v5.0.0` 起进入降级维护）。

| 版本 | 日期 | 一句话 |
|------|------|--------|
| `v5.1.110 ~ v5.1.135` | 2026-12-13 ~ 16 | 接入 **GPT-6.3 Astra** 成为 `deep`/`Obsessive` 主力；合并 `deep-low`/`deep-high` 为 `deep`；失败关闭配置加载与共享会话密钥脱敏；30 天过期 `.omo/evidence/` 自动清理 |
| `v5.1.70 ~ v5.1.106` | 2026-11-14 ~ 12-11 | `omo login` 对无桌面端纯命令行环境重新开放；`omo-ai/remote` 跨设备编程 SDK；X11 离屏窗体捕获与 macOS 防休眠锁；停掉 `gpt-5-nano`/`mini` 兜底 |
| `v5.1.26 ~ v5.1.69` | 2026-10-08 ~ 11-11 | 接入 `Claude Haiku 5.5`、`Argon` 回退与 `gpt-6.1-sol-ultrafast`；新增 `omo doctor --models` 与 `exclude_models`；`side_panel.enabled` 与 `visualize` 技能 |
| `v5.1.2 ~ v5.1.24` | 2026-09-29 ~ 10-07 | 上线 `get.omo.dev` 一键脚本与 SearXNG 自托管搜索；推出 `omo thread` / `omo daemon adopt` 跨会话网关；Code Mode 支持会话内 `%bun add` |

##### 新特性用法

- **一键安装、模型路由体检与全局屏蔽**（`v5.1.2`、`v5.1.42`）：

```bash
curl -fsSL https://get.omo.dev/install.sh | bash
# Windows PowerShell: irm https://get.omo.dev/install.ps1 | iex
omo doctor --models     # 检查每个 category 与 agent 实际路由的模型顺序
```

- **Code Mode 动态装包与无桌面端远程/跨会话控制**（`v5.1.13`、`v5.1.19`、`v5.1.85`）：

```text
# 在 Code Mode 单元格中临时安装会话级依赖：
%bun add zod
```

```bash
omo thread list
omo daemon adopt <session-id>   # 把后台/桌面线程接管进当前终端
```

##### 关键 fix

- **OmO 云账号门控变化**：`omo login`/`whoami`/`logout` 因后端服务未全量开放曾在 `v5.1.34` 关闭，并于 `v5.1.70` 优先向无桌面端纯终端环境恢复；个人订阅仍通过 `/login anthropic`、`/login chatgpt-subscription`、`/login github-copilot` 使用。
- **长程稳定性与内存/缓存修复**（`v5.1.13 ~ v5.1.135`）：修复 1M 长对话重算缓存前缀与多 Anthropic 订阅瞬断误切号（`5.1.28`/`5.1.44`）、内存子进程结束后误关全局 MCP 服务（`5.1.13`）、Windows `boulder.json` 满盘写入截断（`5.1.126`）以及配置文件损坏时改为 fail-closed 拒绝降级默认（`5.1.135`）。

---

### Q3（2026-07 ~ 09）

#### 2026-07 ~ 09 | v1.17.13 ~ v1.18.34 (OpenCode)

**信息截止**：2026-12-17 | **最新 Release**：`v1.18.34`（`2026-09-30`）

| 版本 | 日期 | 一句话 |
|------|------|--------|
| `v1.18.24 ~ v1.18.34` | 2026-08-28 ~ 09-30 | 加入 `GPT-6 Astra` 系统提示词、GitLab/Azure Entra ID CLI 登录与 Claude 5 过期 thinking block 容错；V1 开始兼容读取 V2 配置 |
| `v1.18.10 ~ v1.18.23` | 2026-07-30 ~ 08-25 | 修复按真实时间顺序的 revert/fork、xAI 设备码登录与 Cloudflare AI Gateway 原生透传；补齐多语言（含中文“词元”） |
| `v1.17.13 ~ v1.18.9` | 2026-07-01 ~ 28 | 完成 **Desktop v2 布局迁移** 与可选 CLI sidecar；默认禁止 subagent 嵌套派生（可配 `subagent_depth`）；新增 Code Mode MCP 沙箱适配器 |

##### 新特性用法

- **Desktop v2 布局过渡与嵌套深度控制**（`v1.18.0`、`v1.18.2`）：桌面端默认切向 v2 多标签工作区（设置中保留新旧布局切换）；子 Agent 默认禁止嵌套以免失控，可在配置中显式设置 `subagent_depth`。
- **Code Mode 沙箱执行 MCP 工具**（`v1.18.x`）：仅在开启 Code Mode 时向模型暴露受限的 `execute` 工具，防止常规对话浪费上下文与权限面。

##### 关键 fix

- **跨厂商推理与提示缓存兼容**（`v1.18.5 ~ v1.18.30`）：兼容 Claude 5 陈旧 thinking block 续接、Mistral 推理历史与缓存键、Grok/MiniMax/Gemini 推理参数适配，并修正 Azure GPT-5.5+ 启用 `reasoningEffort` 报错。
- **Revert / Fork 与 MCP 重连**：修复消息 ID 乱序导致的 revert/fork 错位，以及并发请求下 MCP 会话过期未重连的问题。

---

#### 2026-07 ~ 09 | v4.14.2 ~ v5.1.0 (oh-my-openagent / OmO 独立演进)

**信息截止**：2026-12-17 | **最新 Release**：`v5.1.0`（`2026-09-28`）

> **重大架构拆分里程碑（`2026-09-26` `v5.0.0`）**：`oh-my-openagent` 在 `v4.14 ~ v4.19` 之后正式推出 **OmO Native（`omo` 命令，`omo-ai` 包，基于 `senpi`/`pi` 引擎）**，脱离 OpenCode 插件宿主独立运行，OpenCode v1 插件与 LazyCodex 均转入**降级维护**。官方提供 `omo setup` 无损迁移 OpenCode 配置。

| 版本 | 日期 | 一句话 |
|------|------|--------|
| `v5.1.0` | 2026-09-28 | 引入实验性桌面 **Computer Use**（`computer` 工具，支持 macOS/Windows x64/Linux X11/Wayland，含全局急停快捷键） |
| `v5.0.0 ~ v5.0.1` | 2026-09-26 ~ 27 | **OmO Native 正式独立**：冷启动从 ~1.8s 降至 ~200ms；内置 Git 记忆 **Kibitzer**、**CodeMode**、`mass ulw` 图编排、`omowright` 浏览器自动化与 `omo setup` 迁移 |
| `v4.16.0 ~ v4.19.4` | 2026-07-07 ~ 08-01 | 瘦身 LazyCodex 启动提示词避开截断悬崖；加强 `GPT-5.6` 编排稳定性与 `omo.json` 注释保留安全加载 |
| `v4.14.2 ~ v4.15.1` | 2026-07-01 | Q3 初期 4.x 稳定迭代（仅含自动合并/补丁基线，未见独立破坏性变更） |

##### 新特性用法

- **从 OpenCode 插件平滑迁移至 OmO Native**（`v5.0.0`，需 Node 24+，推荐 Bun 1.4+，可用 `OMO_RUNTIME=node` 回退 Node）：

```bash
bunx oh-my-openagent install --platform=native   # 或 npx oh-my-openagent install --platform=native
omo setup    # 读取 OpenCode auth/config/mcp/skills/categories，先预览再写入 ~/.omo/
omo doctor   # 检查残留冲突与各任务类别可用模型链
```

> **迁移提示**：OAuth 登录（Anthropic / GitHub Copilot / ChatGPT 订阅）无法跨文件复制，需进入 `omo` 后执行 `/login anthropic`、`/login chatgpt-subscription` 或 `/login github-copilot`；原 `metis` / `momus` 角色已更名为 `plan-consultant` / `plan-reviewer`。

- **`mass ulw` 图编排与实验性 Computer Use**（`v5.0.0`、`v5.1.0`；`Computer Use` 暂不支持 Linux/Windows ARM64，Wayland 不支持单窗捕获）：

```text
# 在提示词中加入 ultrawork (ulw) 或 mass ulw 触发 DAG 多模型并行编排
mass ulw 迁移并验证全部 API 路由与端到端测试

# Computer Use 全局急停快捷键：
# macOS: Control+Option+Command+Escape | Linux/Windows: Ctrl+Alt+Shift+Escape
# 恢复命令：/computer on
```

##### 关键 fix

- **Windows 与跨平台执行加固**（`v5.0.0-beta ~ v5.0.1`）：修复 Windows 路径含空格/锁文件导致启动与自更新循环、关闭会话时彻底回收后台进程组避免孤儿进程，并将 `workpool` 共享 worker 的并发调用轮次延迟由 42–51s 压低至 12–13s。
- **插件热更新与多语言记忆检索**（`v5.0.0 ~ v5.1.5`）：脱离 OpenCode npm 沙箱缓存后插件更新即时生效；修复单一图片被拒导致整段会话后续全挂的问题。

---

### Q2（2026-04 ~ 06）

#### 2026-04 | v1.3.14 ~ v1.3.17 (OpenCode) & v3.15.x (oh-my-openagent)

**信息截止**：2026-04-07 | **最新 Release**：OpenCode v1.3.17 / oh-my-openagent v3.15.3

| 版本 | 日期 | 一句话 |
|------|------|--------|
| OpenCode v1.3.14~1.3.17 | 2026-04-07 | git-backed review 恢复，配置能力增强，插件兼容性修复 |
| oh-my-openagent v3.15.x | 2026-04-07 | 重命名兼容层收口，lineage-aware continuation，多 Agent 调度更稳 |

##### 新特性用法

- **git-backed review 恢复（OpenCode）**：运行 `git diff main...HEAD` 后，在 OpenCode 中可以直接按分支差异审查当前改动，支持长分支连续 review。
- **Provider 配置增强（OpenCode）**：Azure 同时兼容 chat / responses；ACP 会话暴露 model / mode；Cloudflare 缺参报错更直接。使用 `{"model":"azure/gpt-5.4"}` 配置。
- **重命名兼容层继续收口（oh-my-openagent）**：自动更新、发布和包名识别继续兼容新旧名称，可通过 `rg -n "oh-my-opencode|oh-my-openagent" ~/.config .` 回查引用。
- **lineage-aware continuation（oh-my-openagent）**：使用 `{"description":"continue refactor","run_in_background":true}` 可以在后台任务结束后继续沿同一 lineage 接力。
- **delegate-task 契约补强（oh-my-openagent）**：参数校验、可调用 agent 模式限制和通知默认值更一致，通过显式传参避免隐式默认行为。

##### 关键 fix

- OpenCode 修复了 revert chain 之后的 snapshot 恢复问题，review 状态能跟着 git diff 一起恢复。
- OpenCode 修复了 OpenAI-compatible provider 在工具调用后 session 卡住的问题。
- OpenCode TUI 支持禁用鼠标捕获，Windows 上 `Ctrl+Z` 改为 undo，kitty 键盘输入处理更稳。
- OpenCode 修复 npm 安装、`node-gyp` 路径与插件解析的兼容性问题。
- oh-my-openagent 在 SDK 不可用时可回退到文件存储，补上 session-last-agent 排序和 background task tracking。
- oh-my-openagent 继续补强 legacy config path 迁移、原子写配置和 auto-update 兼容性。
- oh-my-openagent tar 预检改为 fail-closed，MCP 环境变量清理时屏蔽云凭证，提升安全性。

#### 2026-04 | v1.4.0 ~ v1.14.29 (OpenCode) & v3.16.0 ~ v3.17.6 (oh-my-openagent)

**信息截止**：2026-04-29 | **最新 Release**：OpenCode v1.14.29 / oh-my-openagent v3.17.6

本批次按合并追踪处理：OpenCode core 以 `anomalyco/opencode` 与
`opencode.ai/changelog` 为主源，oh-my-openagent 以 companion release
补充插件平台、Agent 编排与兼容层变化。

| 工具 | 版本 | 日期 | 一句话 |
|------|------|------|--------|
| OpenCode | v1.14.29 | 2026-04-28 | C# comment 路径诊断、tmux console 与 import ordering 修复 |
| OpenCode | v1.14.27~v1.14.28 | 2026-04-28 | 自定义 LSP、默认 shell、Claude Code bridge 与 SDK `x-api-key` 修复 |
| OpenCode | v1.14.25~v1.14.26 | 2026-04-24~25 | HTTP server file/status 端点、MCP prompt、C#/Razor LSP 与 GPT 工具调用默认策略 |
| OpenCode | v1.14.17~v1.14.23 | 2026-04-19~23 | desktop beta、worktrees、NVIDIA provider、GPT-5.5 context length 与 registry 支持 |
| OpenCode | v1.4.0~v1.4.11 | 2026-04-07~15 | SDK breaking change、upgrade/export 能力、OTLP/proxy/PDF/Alibaba provider 与 Question API 修复 |
| oh-my-openagent | v3.17.6 | 2026-04-28 | Oracle / Hephaestus 迁移到 GPT-5.5，Ralph thinking 无限循环修复 |
| oh-my-openagent | v3.17.5 | 2026-04-24 | GPT-5.5 Omni 集成、Sisyphus native prompt、Claude Opus 4.7 偏好模型 |
| oh-my-openagent | v3.17.3~v3.17.4 | 2026-04-15~17 | OpenCode 1.4.4 兼容、动态 custom agents、session lineage 与 release polish |
| oh-my-openagent | v3.16.0 | 2026-04-08 | OpenCode 1.4.0 全兼容、安装器安全预检、自动更新大版本校验与 MCP/OAuth 稳定性 |

##### 新特性用法

- **OpenCode SDK 破坏性变更（v1.4.0）**：`diff` payload 从
  `{to, from}` 改为 `{patch}`；`UserMessage.variant` 改为顶层
  `model` 对象。插件、脚本或二次封装要先做字段兼容。
- **升级与脱敏导出（OpenCode v1.4.5+）**：日常升级优先使用
  `opencode upgrade`；分享 session 前可用
  `opencode export --sanitize > session-redacted.json` 生成脱敏产物。
- **观测与网络环境（OpenCode v1.4.5+）**：OTLP、全 provider proxy、
  PDF 拖拽、Alibaba provider 与 npmrc registry 支持陆续补齐，企业内网和
  多云环境接入成本下降。
- **IDE / runtime 体验（OpenCode v1.14.x）**：C#/Razor/Roslyn 诊断、
  自定义 LSP、默认 shell、worktrees、desktop beta 和 file/status HTTP
  端点让 OpenCode 更适合长期驻留在项目里。
- **oh-my-openagent 安装安全线（v3.16.0）**：安装器会先校验 OpenCode
  `>= 1.4.0`、备份既有配置，并在冲突时提供 restore / force / abort
  选择，适合团队机器逐台滚动升级。
- **动态 custom agents（oh-my-openagent v3.17.3+）**：可通过
  `opencode.json` 的 `agent_definitions` 接入自定义 Agent，lineage
  解析会区分精确路径和根路径，避免 continuation 接错会话。
- **GPT-5.5 Agent 升级（oh-my-openagent v3.17.5+）**：Sisyphus 的 deep
  路径、Hephaestus 和 Oracle 迁移到 GPT-5.5；Sisyphus 使用 OpenCode
  native agent prompt，减少手写 prompt glue。

##### 关键 fix

- OpenCode 修复了 Windows npm install / `node-gyp`、SDK `x-api-key`、
  Claude Code bridge route、tmux console disconnect 和 Apple Silicon
  build 等升级链路问题。
- OpenCode 对 GPT 模型默认改用更保守的非 streaming tool calling，缓解
  assistant message parts、多 text parts 和 usage compaction 的兼容问题。
- OpenCode 修复 MCP OAuth、Question API 空响应、snapshot/revert、非 git
  snapshot 遵守 `.gitignore`、模型 URL 与 OpenRouter reasoning config。
- OpenCode v1.14.x 补上 C#/Razor/LSP 诊断性能问题、npmrc registry、
  `bun install --frozen-lockfile`、desktop app 名称和 release 版本错误。
- oh-my-openagent v3.16.0 修复 MCP client OAuth mutex、LINE-suffixed
  session timestamp、零宽空格 session filename、`opencode run` 截断和
  `plan` 命令精确匹配。
- oh-my-openagent v3.17.x 修复 Windows `grep` path parsing、release
  metadata/test suite、Claude alias mapping、Bash `allowed_directories`
  参数兼容和 Ralph interleaved thinking 无限循环。

#### 2026-05 | v1.14.45 ~ v1.15.4 / v4.0.0 ~ v4.1.2

**信息截止**：2026-05-17 | **最新 Release**：OpenCode v1.15.4 / oh-my-openagent v4.1.2

| 工具 | 版本 | 日期 | 一句话 |
|------|------|------|--------|
| OpenCode | v1.14.45 ~ v1.14.46 | 2026-05-10 | OpenAPI/SDK 查询参数纠偏、legacy session 容错、安全边界补洞 |
| OpenCode | v1.15.0 ~ v1.15.4 | 2026-05-15 ~ 2026-05-17 | Effect 事件系统、背景 subagent、pinned sessions、项目级事件总线与 LSP 修复一并落地 |
| oh-my-openagent | v4.0.0 | 2026-05-07 | Team Mode 正式发布，多 agent + tmux 可视化成为一等能力 |
| oh-my-openagent | v4.1.0 ~ v4.1.2 | 2026-05-13 ~ 2026-05-14 | Boulder 任务跟踪、Electron 兼容与 delegation/continuation 稳定性持续增强 |

##### 新特性用法

- **OpenCode 背景 subagent**：`v1.14.51` 开始引入 experimental background
  subagents，适合把长任务丢到后台继续跑，同时保留当前前台会话。
- **Pinned sessions**：`v1.15.1` 把 pinned sessions 和 quick-switch slots
  做进 TUI，会话多的时候比来回翻 session picker 更省心。
- **Team Mode**：在 oh-my-openagent 里启用真正的多 agent 编排：

  ```toml
  [team_mode]
  enabled = true
  ```

- **Boulder 工作台**：`v4.1.0` 后可用 `bunx oh-my-opencode boulder`
  查看 plan task 的进度百分比、耗时和完成状态，适合跟长链路任务。

##### 关键 fix

- OpenCode 修复了 project-scoped bus events、custom LSP refresh 和
  injected instance 同步漂移问题。
- OpenCode 修复了旧 session 的负 token 计数、boolean/numeric query 参数
  与生成 SDK 不一致的问题。
- oh-my-openagent `v4.1.2` 把 hidden agents 从 delegation discovery 中排除，
  补上了 delegate-task 的可见性边界。
- oh-my-openagent `v4.1.x` 持续修补 continuation synthetic 标记、
  duplicate prompt 注入和 background-agent 唤醒时序问题。

---

### Q1（2026-01 ~ 03）

#### 2026-01 ~ 03 | v1.1.65 ~ v1.3.17 (OpenCode) / v3.x (oh-my-openagent)

**信息截止**：2026-04-03 | **最新 Release**：OpenCode v1.3.17

| 工具 | 版本 | 日期 | 一句话 |
|------|------|------|--------|
| OpenCode | v1.3.17 | 2026-04-03 | 当前追踪截止版本 |
| OpenCode | v1.3.13 | 2026-03 | Effect 架构重构完成，AI SDK v6，Node.js runtime 支持 |
| OpenCode | v1.3.4 | 2026-03 | Session/Config/Plugin/LSP/Skill 五大服务用 Effect 重写 |
| OpenCode | v1.3.0 | 2026-03 | GitLab Agent Platform 集成；单版本 16 位贡献者里程碑 |
| OpenCode | v1.2.0 | 2026-02 | 会话存储迁移至 SQLite 数据库 |
| oh-my-openagent | v3.14.1 | 2026-03 | 兼容层发布；"Atlas Trusts No One" 大拆分落地 |
| oh-my-openagent | v3.x | 2026-03 | 品牌重塑（oh-my-opencode → oh-my-openagent） |
| oh-my-openagent | v3.x | 2026-Q1 | Hash-Anchored Edits 发布（编辑准确率 6.7% → 68.3%） |

##### 新特性用法

- **SQLite 会话迁移（OpenCode v1.2.0）**：升级后删除 `~/.local/share/opencode/opencode.db*` 触发重建；会话量大时启动速度和切换响应明显提升
- **Effect 架构（OpenCode v1.3.4+）**：插件崩溃不再拖垮主进程；插件开发门槛降低，Effect 类型系统可在编译期捕获大部分错误
- **GitLab Agent Platform（OpenCode v1.3.0）**：可直接发现 GitLab workflow 模型并通过 WebSocket 参与 CI/CD 流水线编排
- **Node.js Runtime（OpenCode v1.3.13+）**：不再强绑 Bun，对已有 Node 工具链的团队更友好
- **Hash-Anchored Edits（oh-my-openagent）**：每次编辑前锁定目标文件的 hash，10x 准确率提升（6.7% → 68.3%）；升级后无需额外配置，默认生效
- **多模型编排引擎（oh-my-openagent）**：按任务类型自动路由最优模型；8 Agent 协作系统（Sisyphus 编排 + 7 专家 Agent）
- **`@` 菜单 skills（oh-my-openagent）**：输入 `@` 直接选技能，无需记忆技能名

##### 关键 fix

- OpenCode：SQLite 迁移兼容性处理，旧会话数据完整保留
- OpenCode：Effect 重构后的 Plugin 生命周期稳定性
- oh-my-openagent：v3.14.1 兼容层修复跨版本插件兼容问题
- oh-my-openagent："Atlas Trusts No One" 拆分后的 200 LOC 硬限制防止模块膨胀，提升长期可维护性

##### 深度分析（可选）

> **深度分析：OpenCode，从底层架构到企业级集成**
>
> OpenCode 在 Q1 完成了从 v1.1.65 到 v1.3.13 的跨越式迭代。仅 3 月份就发布了 10 个版本，社区贡献者从个位数飙升到单版本 16 人。这种节奏背后是两个关键决策：底层架构彻底重构，以及企业级功能的大步推进。
> 
> - **SQLite 数据库迁移（v1.2.0）**：会话存储从文件系统迁移到了 SQLite 数据库。这为后续的会话搜索、跨会话引用、统计分析等功能提供了结构化查询基础，大量历史会话时的响应速度有明显提升。
> - **Effect 架构重构（v1.3.4）**：这是 Q1 最大的架构变更。Session、Config、Plugin、LSP、Skill 五大核心服务全部用 Effect 框架重写。每个服务都有统一的错误处理、依赖注入和资源管理。这大大提升了插件稳定性。
> - **GitLab Agent Platform 集成（v1.3.0）**：填补了大型企业市场的空白，通过 WebSocket 访问工具，让 Agent 可以实时监听 CI/CD 流水线状态并在 MR 提交时自动审查代码、建议修复甚至触发回滚。
> - **Node.js Runtime 支持（v1.3.0）**：消除了仅支持 Bun 带来的生态兼容性采纳障碍，对企业标准化 Node.js 环境非常友好。
> - 其他值得关注更新包括：交互式升级流程、多步认证（GitHub Copilot Enterprise）、语法高亮扩展（Kotlin/HCL/Lua/TOML）、TUI 插件系统、插件版本锁定和 Catppuccin 主题支持。

> **深度分析：oh-my-openagent，从插件到架构的进化**
>
> oh-my-openagent 在 Q1 经历了身份和架构的双重转变，从项目名 "oh-my-opencode" 变为 "oh-my-openagent" 代表了其向 "独立 Agent 平台" 的定位跃迁。
>
> - **"Atlas Trusts No One" 大拆分（v3.5.0）**：645 个文件被拆分重构，代码变更量达到 +34,507/-21,492 行。引入 200 行 LOC 硬限制。这极大地提升了稳定性，降低了维护成本。
> - **Hash-Anchored Edits：10 倍准确率提升**：引入了基于行哈希的编辑验证机制。编辑成功率从 6.7% 飙升到 68.3%，是解决 AI 编程代理 "编辑错位" 问题的质变。
> - **多模型编排引擎**：引入了按任务类型自动路由到不同模型的机制：visual-engineering (Gemini)、ultrabrain (GPT-5.4)、quick (GPT-5.4 Mini)、deep (GPT-5.3-codex)。系统自动切换匹配最适合的能力。
> - **8 Agent 协作系统**：构建了 8 个专业化 Agent 的协作网络，Sisyphus 作为编排者协调 7 个专家 Agent（Hephaestus, Prometheus, Atlas, Oracle, Librarian, Explore, Looker）。类似微服务架构在 AI Agent 领域的应用，让复杂项目任务拆解更合理并行执行质量更高。

> **深度分析：综合分析与行动建议**
>
> 两个项目在 Q1 都在做三件相同的事：架构拆分、多模型支持、社区驱动。
> OpenCode 选择了 "底层先行" 策略（重构架构、叠加企业功能），而 oh-my-openagent 选择了 "体验先行" 策略（大拆分、多模型编排）。
>
> 行动建议：
> - OpenCode 老用户：升级到 v1.3.13，删除旧数据库触发迁移。
> - oh-my-openagent 老用户：升级到 v3.14.1，确认兼容层正常。
> - 企业评估者：用 OpenCode GitLab 集成做 PoC。
> - 个人开发者：结合使用，OpenCode 做日常编码，oh-my-openagent 做复杂项目。

---

## 更新记录

| 版本 | 日期 | 说明 |
|------|------|------|
| v1.0 | 2026-04-13 | 初始版本，建立追踪框架；迁移 Q1 精选内容（v1.1.65~v1.3.17） |
| v1.1 | 2026-04-13 | 修正格式规范，使用 H5 标题组织批次段落；合并深度分析内容 |
| v1.2 | 2026-04-29 | 追加 OpenCode v1.4.0 ~ v1.14.29 与 oh-my-openagent v3.16.0 ~ v3.17.6 合并批次 |
| v1.3 | 2026-04-29 | 回填漏写的更新记录行（补记 v1.2 条目） |
| v1.4 | 2026-05-06 | 全量结构对齐：H4 季度批次标题 `2026-Q1` → `2026-01 ~ 03`、深度分析 blockquote 提升为 `##### 深度分析（可选）` 子段、tags 标准化、description 补版本范围 |
| v1.5 | 2026-05-18 | 追加 2026-05 双工具批次；修正 frontmatter tags |
| v1.6 | 2026-12-17 | 追加 2026 Q3–Q4 分流批次：记录 OpenCode 2.0（`v1.17.13 ~ v2.5.1`）与 `oh-my-openagent` v5.0 独立为 OmO Native（至 `v5.1.135`）演进 |
