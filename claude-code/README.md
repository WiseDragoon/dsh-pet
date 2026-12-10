# dsh-pet for Claude Code

**中文** | [English](README.en.md)

一个 Claude Code 插件：让 [dsh-pet](../README.md) 桌宠跟着 Claude Code 的动作变化——思考、干活（头顶一行小字）、等你批准、完成、失败。终端里的 CLI 和桌面应用的 Code 标签页都能用，不需要 DSH。

它只是一层薄适配：十个钩子喂给同一个很小的 Node 脚本，脚本把状态写进本机**独立模式**桌宠已有的外部工作状态槽（`POST /dsh-pet-7340/work-status`）。桌宠本身一行没改。

| Claude Code 事件                                                                 | 桌宠状态                 | 头顶文案                                                        |
| -------------------------------------------------------------------------------- | ------------------------ | --------------------------------------------------------------- |
| `SessionStart`                                                                   | 桌宠没运行就拉起（见下） | 无                                                              |
| `UserPromptSubmit`                                                               | 思考                     | 清空                                                            |
| `PreToolUse`                                                                     | 干活                     | `Bash: npm test`、`Edit: pet-hook.mjs`、`WebFetch: example.com` |
| `PostToolUse`、`PostToolUseFailure`                                              | 出结果                   | 保持                                                            |
| `PreToolUse`（`AskUserQuestion` / `ExitPlanMode`）                               | 等待                     | `Question for you` / `Plan needs approval`                      |
| `PermissionRequest`、`Notification`（`permission_prompt`、`elicitation_dialog`） | 等待                     | `Approve Bash: npm test`                                        |
| `Stop`                                                                           | 完成，5 秒后收起         | 清空                                                            |
| `StopFailure`                                                                    | 出错，5 秒后收起         | 清空                                                            |
| `SessionEnd`、`Notification`（`idle_prompt`）、工具调用被打断                    | 回到空闲                 | 清空                                                            |

## 前提

- 独立模式的桌宠正在运行：`dsh-pet-standalone`（先 `npm install -g dsh-pet`），或在源码仓库的 `dsh-pet/` 里 `npm run standalone` / `node lib/standalone.js`，见 [INSTALL.md](../INSTALL.md)。桌宠没运行时，状态钩子静默什么也不做；会话打开时插件也可以替你拉起它，见[随 Claude Code 启动桌宠](#随-claude-code-启动桌宠)。
- Claude Code 跑钩子的环境里 `PATH` 上要有 `node`（22 及以上）。桌面应用若看不到你的 Node（`nvm` 下常见），钩子根本不会运行，见下方排查。

## 安装

只试一个会话：

```sh
claude --plugin-dir /path/to/dsh-pet/claude-code
```

长期安装：

```sh
claude plugin marketplace add /path/to/dsh-pet     # 或 GitHub 仓库，例如 WiseDragoon/dsh-pet
claude plugin install dsh-pet-claude-code@dsh-pet
```

## 随 Claude Code 启动桌宠

`SessionStart` 时，桌宠没在运行，插件就把它拉起来：打开 Claude Code，桌宠就出现。它按这个顺序找桌宠：

1. 环境变量 `DSH_PET_DIR` 指向的源码目录：放着构建好的 `lib/standalone.js` 的那个文件夹，也就是仓库里的 `dsh-pet/`；
2. `PATH` 上的 `dsh-pet-standalone`（`npm install -g dsh-pet`，或在仓库里 `npm link`）；
3. 插件旁边的仓库（`../dsh-pet`），即用 `--plugin-dir` 指向仓库里的插件时的情况。

装好的插件是 Claude Code 缓存里的一份拷贝，所以用源码仓库时走 1 或 2。桌面应用里把 `DSH_PET_DIR` 写进 `~/.claude/settings.json` 的 `env`：

```json
{ "env": { "DSH_PET_DIR": "/path/to/dsh-pet/dsh-pet" } }
```

- 它只负责启动。想关她随时关（关掉她的窗口，或托盘菜单里的「退出」）：整个桌宠会退出，直到下一次会话启动才回来。已经在运行的桌宠不会被动。
- 桌宠是脱离会话启动的，会话结束后它照常运行。
- 桌宠自己没有单实例保护，所以钩子带一把 30 秒的锁（`~/.dsh/dsh-pet/autostart.lock`）：同时打开的几个会话只会启动一只。
- 三处都找不到桌宠时什么也不发生，也不输出任何东西。

## 应用内横条（Claude Code 桌面应用）

桌宠的 `display: web` 与 `both` 指的是 DSH 网页里的浮层，没法在 Claude Code 里运行。最接近的替代是第二个插件 `dsh-pet-band`（在 [`band/`](band)）：在输入框上方放一个横条，显示桌宠，旁边有一行文字。它由 Claude Code 自己的事件驱动，所以和上面的钩子不同，不需要独立模式桌宠在运行，两者可以并存（桌面上的悬浮桌宠加这个横条）。

```sh
claude plugin install dsh-pet-band@dsh-pet     # 与上面是同一个 marketplace
```

它播放与桌宠相同的动画：思考、干活（第二行显示工具调用）、清点结果、等待（权限提示或提问；琥珀色边框）、完成并附摘要（`12s · 3 tools`）与出错（红色边框），其余时间空闲。完成、出错和点击回应会把整段动画播完一遍，其他形态循环播放。工具失败或被拒绝时会闪一下出错。

**点一下桌宠**，它会随机播放五段点击回应之一，和 DSH 里一样。

| 命令                     | 作用                         |
| ------------------------ | ---------------------------- |
| `/pet`                   | 隐藏或显示桌宠（跨会话记住） |
| `/pet show`、`/pet hide` | 明确地显示或隐藏             |
| `/pet demo`              | 每种形态各完整播放一遍       |

绘制方式参照另外两个 Claude Code 宠物插件：[clawd-pet](https://github.com/Revono/clawd-pet) 和 [gmorubio 的 pet](https://github.com/gmorubio/claude-mods/tree/main/pet)：桌面端按固定的 CSS 像素尺寸画一个 `Svg`，横条通过重绘每秒切换 8 帧。它们的宠物是像素画，而这只桌宠是插画，所以每一帧是从桌宠自己的动画里截取的小 WebP，嵌在 SVG 里。12 段动画共约 920 帧、6 MiB，放在 `band/frames/`；用 `python3 claude-code/band/tools/extract-frames.py` 重新生成（需要带 libvpx 的 `ffmpeg` 和 Pillow）。没有复制这两个插件的代码。

**已在 Linux 桌面应用里确认：** 横条能用嵌入的 WebP 画出桌宠，带状态文字。**尚未确认：** 整段动画的播放、点击桌宠、每秒 8 帧是否闪烁。

**外框去不掉。** 横条背后的灰色卡片是应用自己的，用固定样式包在插件放进横条的任何内容外面；插件的树上没有任何属性能去掉它。其他能绘制的位置都试过或排除了：小组件面板会作为标签停靠在侧边栏，打开别的标签就被盖住（早先的版本有过，已移除）；唯一能浮在聊天上方的 `BesidePrompt` 只能画字符，插画会变成一团模糊。只有悬浮的桌宠窗口没有外框，但它在 Claude 窗口之外。

做不到的：它不是置顶悬浮层，没有拖拽、漫游、右键菜单和聊天。只在桌面应用里绘制，终端和 VS Code 里横条保持原样。测试用 `claude plugin test claude-code/band`。

## 聊天与碎碎念：由哪个 AI 回答

桌宠的聊天和定时碎碎念需要一个模型。独立模式下在 AI 设置页选（右键桌宠 →“打开 AI 设置”），用「服务商」下拉。有两个选项不需要 API 密钥：

- **Ollama（本机）**：用你自己的 Ollama，走它的 OpenAI 兼容接口（`http://127.0.0.1:11434/v1`），点模型框右侧的箭头选模型。免费、不出本机，速度取决于你的机器。
- **Claude（Claude Code）**：每次回复运行一次你已登录的 `claude` 命令，不开任何工具、不加载钩子和你的 Claude Code 设置，所以不会触发本插件自己的钩子。回复会消耗你的 Claude 订阅额度，而碎碎念按计时器触发（默认每 5 分钟一次），所以默认用 `haiku`，列表里还有 `sonnet`、`opus`。桌面应用的 `PATH` 里找不到 `claude` 时，用环境变量 `DSH_PET_CLAUDE_BIN` 指向它的完整路径。它用的是你已登录的 Claude Code 账号；环境里的 `ANTHROPIC_API_KEY` 不会传给它，想走 API 计费请改用「自定义」服务商的 Anthropic 协议。

语音（微软 Edge 在线朗读，不需要密钥）跟着碎碎念一起播，所以只要其中一个能用，语音就回来了。

**已测试：** 单元测试里用假的 `claude` 测了 Claude 这条路；Linux 上实机测了连接测试和一次碎碎念（`claude -p`，`haiku`）；Ollama 用 `gemma4` 实机测过。Claude 这条路上的一次聊天回复也实机验证过。**未测试：** Windows 与 macOS 上的 `claude`。

## 记住你做过的事

长期记忆用 PowerContext 时，她可以知道你最近一天在忙什么。在记忆卡片（设置页，或 `main-config.jsonc` 里的 `memory.powercontext.recentScope`）把**近期工作来源**填成存放你 Claude Code 提示词记忆的 PowerContext scope 标题，一般是 `personal`。之后碎碎念和聊天会带上最多 12 条最近 24 小时内新增的一行记忆（新的在前），她只是偶尔提一件。留空即关闭，这也是默认。

- 这不需要额外保存：她读的是 PowerContext 已经从你的 Claude Code 提示词里提取出的记忆，所以效果取决于那边的提取质量。服务端的列表不带时间过滤，所以整个 scope 每 5 分钟最多读一遍。
- **隐私：**这些记忆含项目名与路径，会随提示词送进回答的模型（Claude 或你的 Ollama），碎碎念还会显示在屏幕上、由微软 Edge 在线语音朗读。不想这样就把这一栏留空。
- 她自己的聊天轮次仍写进 `dsh-pet:<宠物>` scope，但这个版本的服务端不会自动把这些原始轮次提取成记忆，所以召回不到它们。另外，服务端的向量化出错时，召回现在会从 `hybrid` 退回 `text` 检索。

## 钩子插件的局限

- **只有一个槽，后写者覆盖。** 桌宠的外部工作状态槽按设计只有一个。同时开多个 Claude Code 会话时它们会互相覆盖：一个会话里的批准提示可能被另一个会话的下一次工具调用顶掉。
- **打断**（依据钩子文档，未手动实测）。工具调用期间按 Esc，插件会收到带 `is_interrupt` 的 `PostToolUseFailure`，桌宠立刻回到空闲；模型输出途中按 Esc 没有任何钩子会报告，桌宠停在最后的状态，直到 `idle_prompt` 通知（约一分钟后）或你的下一条提问。
- **已测试：** 钩子脚本对假桌宠和真实独立模式桌宠，一次通过 `--plugin-dir` 加载插件的无头 `claude -p`，以及 Linux 上桌面应用 Code 标签页里的一次实际会话（桌宠跟着该会话自己的工具调用变化）。**尚未测试：** 上面的 marketplace 安装方式。另外没有映射任务清单工具（`TaskCreate` / `TaskUpdate`，以及桌面应用自带的计划工具），因为它们不带无状态的「当前步骤」可显示。
- **文案是英文**，并且会把文件名和命令显示在屏幕上，共享屏幕时留意。
- **没有移植：** 余额（DeepSeek 专属）、DSH 系统通知、跳转会话。桌面应用自己已经会通知你。

## 排查

- 桌宠没有随会话启动：确认上面三处至少有一处能找到桌宠（桌面应用里要确认 `DSH_PET_DIR` 进了它的环境），然后用 `--debug` 启动 Claude Code，找 `dsh-pet hook: cannot start the pet`。桌宠自己的日志在 `~/.dsh/dsh-pet/logs.txt`。
- 桌宠没反应：先确认 `~/.dsh/dsh-pet/standalone-runtime.json` 存在（桌宠运行时写入，退出时删除；`DSH_HOME` 可改 `.dsh` 目录位置），再用 `--debug` 启动 Claude Code，找 `dsh-pet hook:` 开头的行。令牌错误或载荷被拒会以 `HTTP 403` / `HTTP 400` 报在那里。
- 钩子完全不运行：Claude Code 没能启动 `node`。确保桌面应用是在能解析到 `node` 的环境里启动的（`nvm` 下可把系统 `PATH` 里放一个 Node，例如在 `/usr/local/bin` 建软链）。
- 测试：在仓库根目录执行 `node --test "claude-code/test/*.test.mjs"`。
