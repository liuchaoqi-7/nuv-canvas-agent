# 更新记录

## 0.7.0（2027-01-01）

- 更新四种客户端的画布技能、连接说明和分发版本。DeepSeek Harness 连接器单独使用 0.3.1。
- 默认入口按站点发现工具，配套服务完整启用时支持 43 项。新增风格库、工作流导入和三合一商业校色指引。
- 3D 编辑、焦距和镜头保存采用读取时的片场短版本。补充浏览器导出、原任务恢复、授权和质检说明。
- 分页示例保留查询和载荷标识，分镜、剧本、剪辑、重拍和字幕示例按 v2 公开动作调用。

## 0.6.0（2026-12-25）

- **全客户端同步升级至 NUV MCP v2（配套 NUV `v0.5.323`）**：覆盖 Codex、Claude Code、Google Antigravity、WorkBuddy 与 DeepSeek Harness 全套 5 个插件包。
- **大幅降低上下文 Token 消耗**：服务端默认 `/mcp` 精简为 41 个高内聚开箱工具（含模板、分享、归档、站内助手与视频去字幕，零 `OutputSchema` 冗余；38 个 `studio_*` 运营工具独立隔离至 `/mcp/studio`）；各插件 `SKILL.md` 从约 125 KB 瘦身至约 7 KB，并补充 AI 图层拆分、创作中心应用与 15 种工作流蓝图、Astra 代码视频/网页（含分享与切版本）、3D 片场与 Sculta 造物 4 篇按需领域参考。
- **全客户端直传 `canvasId` 与自动 `canvas:run` 授权发现**：更新全套 `open-canvas` 技能与 DeepSeek Harness 系统指引移除已下线的 `canvas_select`；配合服务端 `401 WWW-Authenticate` 自动声明 `canvas:read canvas:write canvas:run`，修复 Antigravity 等自动发现客户端缺少执行权限的问题（早期已登录客户端重新授权一次即可生效）；同步修复 `plugins/deepseek-harness-test` 缺少 `canvas:run` 权限的配置。
- **新增能力与并发独立结算**：支持 `canvas_generate` 自动继承节点参数与上游素材、多图并发独立计费、`canvas_wait_run` 服务端挂起零 Token 等待与 `canvas_inspect_media` 质检宫格/视频抽帧。

## 0.5.0

- 新增 **Claude Code** 插件与市场清单（`.claude-plugin/marketplace.json`、`plugins/claude-code/`），预配置 `nuv-claude-code-public` 与 `canvas:read canvas:write canvas:run` 权限及完整画布技能。
- 新增 **Google Antigravity** 插件包（`plugins/antigravity/`），支持 `plugin.json`、`mcp_config.json`（`nuv-antigravity-public` / CIMD 自动发现）及完整画布技能。
- 新增 **DeepSeek Harness** 正式插件（`plugins/deepseek-harness/`），支持 `mcpManager` + `mcpAccounts` 原生远程 OAuth 与自定义站点配置。
- 新增 **WorkBuddy** 直接本地安装包（`.workbuddy-plugin/marketplace.json`、`plugins/workbuddy/`），无需市场审核即可通过远程 HTTP MCP（RFC 7591 DCR）与 `~/.workbuddy/skills/` 接入，同时保留开放平台连接器元数据。

## 0.4.6

- 下线旧本机桥的源码、安装说明和 npm 发布流程。桌面接入统一使用目标站点的远程 MCP 和网页 OAuth，无法授权时停止接入。

## 0.4.5

- 补充 CN2 备用入口到对应原站的 MCP 与 OAuth 映射，保留旧 `:3000` 地址的对应关系。
- 补充图片选项 v2、工作流运行状态、原请求恢复与媒体工具参考。根据当前站点发现的工具 Schema 和模型路线决定可用选项。
- 新 3D 预演由浏览器导出，MCP 保留已受理后台预演的查询、取消与原请求恢复。

## 0.4.4（2026-10-04）

- 同步主仓库当前完整插件内容与 0.4.4 manifest，补充画布右上角“连接 Agent”教学、静态 public OAuth、客户端预填入口与 ChatGPT 手动配置。
- 补齐个人／团队生成历史七工具：`canvas_list_generations`、`canvas_get_generation`、`canvas_preview_generation`、`canvas_download_generation`、`canvas_insert_generation`、`canvas_save_generation`、`canvas_delete_generation`；明确来源权限、临时 URL、原键恢复及独立历史与节点／收藏副本的删除边界，不恢复已删除或清理产物。
- 同步 P0 创作预检／服务端助手及 P1 独立创作剧本教程。个人／团队生成历史七工具与 P0／P1 的实际可用性取决于 App、Collab 部署版本、服务器开关／服务配置及当前权限，先在明确选定的测试站验收；P1 新格式写入默认关闭，不宣称新后端已在生产上线或全部能力已开放。
- 保留安装标识、两份 marketplace、生产默认 MCP `https://nuvhub.vip/mcp`、OAuth client `nuv-codex-public` 及 `canvas:read`、`canvas:write`、`canvas:run` scopes；保留旧 snapshot／Yjs、已受理任务与隐私边界，归档仅使用 ZIP，不恢复 LXF。

## 0.4.3

- 同步无需打开画布网页的云端编辑与操作发现教程，补齐选区复制、结果历史、自动布局及按原编辑请求撤销/重做。
- 补齐服务端冻结计划的工作流估价、执行、查询与暂停/恢复/停止，以及媒体派生、模板版本、分享评论、个人素材和 LXF/ZIP 归档说明。
- 所有能力以当前连接公开工具、真实权限和服务端开关为准；新工作流、个人素材 V2 与归档写入未开放时不得绕过，已受理请求继续原键恢复。
- 本版配套 NUV v0.5.126 兼容服务端；插件安装标识、MCP 地址、OAuth client/scopes 保持不变。

## 0.4.2

- 同步已上线 Remote MCP 的连线与配置操作说明：写后重读，错误按具体原因处理，未知结果复用原幂等键。
- 补齐模型、路线、参数级联，以及封包整体操作、多画布独立选择和静态视频合成边界。
- 更新 Codex 连接与升级教程，区分插件、本站直连；不再把通用写入报错当作重装依据。
- 插件名称、统一 MCP 地址、OAuth 配置保持兼容；高级本地 npm 包仍为 0.1.4。本版说明配套已部署的 NUV v0.5.124。
