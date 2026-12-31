---
name: nuv-canvas
description: 通过远程 MCP（v2）读写和编辑 NUV Canvas 云画布，一键搭建蓝图工作流，调用模型生成、AI 图层拆分、创作中心应用、Astra 代码视频/网页、风格库、暗房、三合一商业校色、3D 片场/Sculta 与视频拉片剪辑，并支持服务端挂起等待与视觉质检。
---

# NUV Canvas 远程 MCP（v2）

## 先定位，再按授权执行

1. 从当前站点 `canvas_list` 的 `items[].id` 选择目标，作为后续的 `canvasId`。只读交接时只读取和总结。用户要新画布时，调用 `canvas_create` 传 `title` 并使用返回的 `canvasId`，或按需导入风格工作流。
2. `canvas_get_state` 默认概览。读正文、参数或连接详情时传 `nodeIds`、`groupIds` 或 `view="details"`。续页保留画布、视图和筛选，回传 `contentHash` 到 `expectedContentHash` 以及原 `queryHash`。概览用 `nextOffset → offset`，详情另带 `payloadHash → expectedPayloadHash` 和 `nextContentOffset → contentOffset`。读取版本变化就从头读这一部分。
3. `canvas_list_models` 先查 `quickSpec`，复杂路线用 `model` 查当前站点能力。常用工作流用 `canvas_build_workflow_blueprint`，自定义结构用 `canvas_apply_ops`，每批 1–100 步。高级参数查 `canvas_get_editing_capabilities(operation=…)`。
4. 新建或修改片场先查 `canvas_scene3d(action="availability")`。编辑前用 `action="get"` 读取 `sceneRevision`，`action="edit"` 或创建镜头修订时原样传给 `expectedSceneRevision`。只把已写入的变化说成完成。碰到真实冲突，重读对应片场并合并仍需修改的对象。
5. 在用户已授权范围内执行。付费调用第一次发送前生成并保存可用的 `idempotencyKey` 或 `requestId`，连同账号、钱包和参数保留。按需调用 `canvas_quote`，`target` 取 `node` 或 `workflow`。支持预算上限的工具用十进制字符串传 `maxCredits`。单节点及工作流报价与执行都使用相同 `idempotencyKey`。单节点用 `canvas_generate`，组、选区或合成用 `canvas_run_workflow`。收到受理回执后沿原任务查询。
6. `canvas_wait_run` 的 `timedOut` 表示本次等待到期，沿原 ID 继续等。工作流核对 `terminal`、`settled`、`succeeded` 与实际交付。创作中心仅查询用 `projectToCanvas=false`，默认可将结果放入画布。`canvas_inspect_media` 通过 `previews[].cells` 对照图号，`available=false` 的格子没有可供判断的预览。

## 默认入口工具速查（功能齐全时 43 个）

| 分类 | 工具 | 核心用法 |
|---|---|---|
| 画布与视口 | `canvas_list`、`canvas_create`、`canvas_rename`、`canvas_get_state`、`canvas_set_viewport` | 列出和新建不传 `canvasId`，其余按 ID 定位。`canvas_get_state` 默认 `overview` |
| 结构与蓝图 | `canvas_apply_ops`、`canvas_get_editing_capabilities`、`canvas_build_workflow_blueprint`、`canvas_comment` | `apply_ops` 默认 `summary` 回执（跨画布复制可直接传源 `canvasId` 到 `sourceSelectionToken`）；`comment` 含 `list/create/update/delete/mark_read` |
| 模型与运行 | `canvas_list_models`、`canvas_quote`、`canvas_generate`、`canvas_run_workflow`、`canvas_wait_run`、`canvas_control_run`、`canvas_inspect_media` | `run_workflow` 支持 `node/downstream/selection/group/video_composition/retry_failed`；`control_run` 支持 `get/pause/resume/stop/get_generation` |
| 风格与校色 | `canvas_styles`、`canvas_color_suite` | 读取风格、导入独立工作流画布，或用已生成原件校色。光学暗房节点由 `canvas_apply_ops` 配置 |
| 新创作能力 | `canvas_decompose_image_layers`、`canvas_list_creative_apps`、`canvas_run_creative_app`、`canvas_web_artifacts`、`canvas_media_transform` | 图层拆分、创作中心 `/tools` 应用、Astra 代码视频/网页（含 `share/revoke_share/select_revision`）、免费裁切/切分/缩放/抠图/截帧 |
| 媒体与素材 | `canvas_media_upload`、`canvas_media_place`、`canvas_download_original`、`canvas_assets`、`canvas_generations`、`canvas_search_images` | 分片直传（含 `.glb` 的 `kind="model"`）、个人/团队素材库（`scope: personal|team`）、完整生成历史、Openverse 公开图库 |
| 专业域 | `canvas_scene3d`、`canvas_scene3d_build_sculta_prop`、`canvas_scene3d_shots`、`canvas_video_timeline_edit`、`canvas_storyboard`、`canvas_video_retake`、`canvas_creative_script`、`canvas_video_subtitle_erasure` | 3D 片场与 Sculta 造物、镜头与实拍、时间线剪辑、视频拉片与单段重拍、创作剧本、视频硬字幕擦除 |
| 模板与协作 | `canvas_templates`、`canvas_share`、`canvas_archive`、`canvas_assistant` | 模板保存/插入/发布、分享与克隆、ZIP 归档导出/导入、委派站内服务端画布助手 |
| 技能与诊断 | `canvas_skills`、`canvas_doctor` | `skills` 支持 `search/read` 站内技能库；`doctor` 查 OAuth 权限（含 `canvas:run`）与画布权限 |

## 专用入口隔离

- 使用当前站点 `/mcp` 的实际 `tools/list` 和 `canvas_doctor` 核对能力。未提供商业校色的站点可继续使用已有画布工具，不能用普通图片变换冒充商业校色。使用 Blender 专用连接时只调用该连接列出的工具。
- **模板出图运营（`studio_*`）**：独立隔离在 `/mcp/studio`（支持 OAuth 平台管理员或 `nuv_ts_` 运营凭证），不再混入普通用户工具列表。

## 账号、费用与恢复

- **站点与账号一致**：一次 OAuth 授权固定对应单个主站或代理站账号；CN2 页面 `cn.nuvhub.vip` / `canvas-cn.nuvhub.vip` 分别对应 `nuvhub.vip/mcp` / `canvas.nuvhub.vip/mcp`。
- **钱包清晰**：默认个人钱包（`personal`）；仅当用户明确要求使用企业钱包时传 `billingAccount="organization"`。
- 失败项重试选 `scopeKind="retry_failed"`，指定原 `parentRunId`，继承原钱包。省略 `groupId` 和 `billingAccount`。首次重试用新 `idempotencyKey`，同一次重试的估价、执行及恢复都保留此键。
- 单节点查 `canvas_control_run(action="get_generation")`，带原 `nodeId` 和 `idempotencyKey`。工作流用 `kind="workflow"` 和 `runId`，创作中心用 `kind="creative_app"` 和 `taskId`。站内助手用 `canvas_assistant(action="status")` 沿原 `turnId` 读到具体操作结果。
- **诚实状态与隐私**：不把 `queued/running/timedOut` 说成已完成；不试图展开或绕过受保护模板封包。

## 按需查阅领域参考

只在执行对应任务时查阅相关文档。

- 风格导入、成片校色、光学暗房与静态资源互斥组见 [风格与校色](references/color-suite.md)
- 大画布分页、分批编辑和单节点恢复见 [读写与恢复](references/scalable-editing.md)
- 委派、站内技能和任务等待见 [创作与任务](references/creative-planning.md)
- 公开图库查询见 [图片搜索](references/public-image-search.md)
- [视频硬字幕擦除](references/video-subtitle-erasure.md) 和 [网页视频主体编辑](references/video-subject-jobs.md)
- [图层拆分和计价](references/layer-decompose.md)
- [创作中心应用与工作流蓝图](references/creative-apps.md)
- [Astra Studio 代码视频和交互网页](references/astra-code.md)
- [3D 片场、镜头和 Sculta 造物](references/scene3d-sculta.md) 与 [角色动作](references/scene3d-actions.md)
- [时间线计划与应用](references/video-timeline.md) 与 [V3 剪辑](references/video-timeline-v3.md)
- [视频拉片和分镜复刻](references/video-storyboard.md) 覆盖 [节拍](references/storyboard-rhythm.md)、[声音事件](references/storyboard-audio-events.md) 和 [首尾帧](references/storyboard-first-last-frames.md)
- [视频单段重拍](references/video-retake.md)
- [创作剧本](references/creative-script.md) 和 [剧本资产](references/creative-script-assets.md)
- [模板出图运营](references/template-studio-operations.md) 仅适用于 `/mcp/studio`
