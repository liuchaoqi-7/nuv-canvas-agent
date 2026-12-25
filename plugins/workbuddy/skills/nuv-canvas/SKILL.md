---
name: nuv-canvas
description: 通过远程 MCP（v2）读写和编辑 NUV Canvas 云画布，一键搭建蓝图工作流，调用模型生成、AI 图层拆分、创作中心应用、Astra 代码视频/网页、3D 片场/Sculta 与视频拉片剪辑，并支持服务端挂起等待与视觉质检。
---

# NUV Canvas 远程 MCP（v2）

## 核心工作流（低 Token、零冗余往返）

1. **直传 `canvasId`**：用 `canvas_list` 找到目标画布 `canvasId`（用户明确要求新建才用 `canvas_create`），后续所有工具**直接传 `canvasId`**，无需调用 `canvas_select` 或维护 `selectionToken`。
2. **先读概览再按需读详情**：调用 `canvas_get_state({canvasId})` 默认返回轻量 `overview` 概览；需要节点完整提示词/参数/正文时再传 `nodeIds`/`groupIds`（或 `view="details"`）。
3. **选模先查轻量摘要**：调 `canvas_list_models({capability, query})` 获取 `quickSpec`（默认路线、常用比例/画质、视频输入模式/时长、音色与图层拆分计费模式）；复杂动态参数再传 `model="<selector>"` 查单模型完整 Schema。
4. **原子搭图**：
   - 15 种高频专业场景（多角度/AI 打光/电商套图与走秀/分镜视频/数字人/短剧漫剧/音乐 MV 与配乐包/海报与品牌 VI/视频精修/跨境多语种出海）优先调 `canvas_build_workflow_blueprint` 一键建图。
   - 自定义结构用 `canvas_apply_ops` 一次批量提交（1–100 步原子落盘，默认 `resultMode="summary"` 只返回精简回执）；不确定高级操作字段时按需查 `canvas_get_editing_capabilities({operation})`。
5. **直接执行 + 挂起等待 + 视觉质检**：
   - 生成与工作流可直接执行，无需强制二段式 `quoteToken`；需要预先查价可按需调 `canvas_quote`，需要预算保护可传可选 `maxCredits`。
   - 单节点生成用 `canvas_generate`（自动继承节点已配置的模型/提示词/尺寸/画质/数量/视频音频参数与上游已连线素材，无需重复手传；多张图片 `count>1` 自动并发扇出并按成功张数独立计费/退款，互不影响）。
   - 多节点/选区/分组/视频合成/失败组重试统一用 `canvas_run_workflow`。
   - 异步任务用 **`canvas_wait_run`** 在服务端挂起等待（等待期间零 Token，**不要**循环轮询 `canvas_control_run(action="get")`）；单次超时 `timedOut=true` 时用原 `runId`/`taskId` 继续等，不重复提交。
   - 完成后用 **`canvas_inspect_media`** 视觉质检（2–6 张图传 `contactSheet=true` 拼成带编号质检宫格；视频传 `videoSampling="fast"` 抽 4 帧条），只重做不合格节点。

## 默认内置工具速查（41 个）

| 分类 | 工具 | 核心用法 |
|---|---|---|
| 画布与视口 | `canvas_list`、`canvas_create`、`canvas_rename`、`canvas_get_state`、`canvas_set_viewport` | 均直传 `canvasId`；`canvas_get_state` 默认 `overview` |
| 结构与蓝图 | `canvas_apply_ops`、`canvas_get_editing_capabilities`、`canvas_build_workflow_blueprint`、`canvas_comment` | `apply_ops` 默认 `summary` 回执（跨画布复制可直接传源 `canvasId` 到 `sourceSelectionToken`）；`comment` 含 `list/create/update/delete/mark_read` |
| 模型与运行 | `canvas_list_models`、`canvas_quote`、`canvas_generate`、`canvas_run_workflow`、`canvas_wait_run`、`canvas_control_run`、`canvas_inspect_media` | `run_workflow` 支持 `node/downstream/selection/group/video_composition/retry_failed`；`control_run` 支持 `get/pause/resume/stop/get_generation` |
| 新创作能力 | `canvas_decompose_image_layers`、`canvas_list_creative_apps`、`canvas_run_creative_app`、`canvas_web_artifacts`、`canvas_media_transform` | 图层拆分、创作中心 `/tools` 应用、Astra 代码视频/网页（含 `share/revoke_share/select_revision`）、免费裁切/切分/缩放/抠图/截帧 |
| 媒体与素材 | `canvas_media_upload`、`canvas_media_place`、`canvas_download_original`、`canvas_assets`、`canvas_generations`、`canvas_search_images` | 分片直传（含 `.glb` 的 `kind="model"`）、个人/团队素材库（`scope: personal|team`）、完整生成历史、Openverse 公开图库 |
| 专业域 | `canvas_scene3d`、`canvas_scene3d_build_sculta_prop`、`canvas_scene3d_shots`、`canvas_video_timeline_edit`、`canvas_storyboard`、`canvas_video_retake`、`canvas_creative_script`、`canvas_video_subtitle_erasure` | 3D 片场与 Sculta 造物、镜头与实拍、时间线剪辑、视频拉片与单段重拍、创作剧本、视频硬字幕擦除 |
| 模板与协作 | `canvas_templates`、`canvas_share`、`canvas_archive`、`canvas_assistant` | 模板保存/插入/发布、分享与克隆、ZIP 归档导出/导入、委派站内服务端画布助手 |
| 技能与诊断 | `canvas_skills`、`canvas_doctor` | `skills` 支持 `search/read` 站内技能库；`doctor` 查 OAuth 权限（含 `canvas:run`）与画布权限 |

## 专用入口隔离

- 默认 `/mcp` 已开箱内置全部 41 个用户工具，无需修改 URL 参数；若早期登录的客户端提示缺少 `canvas:run`，在客户端重新登录一次 OAuth 即可自动获取读、写与运行完整权限。
- **模板出图运营（`studio_*`）**：独立隔离在 `/mcp/studio`（支持 OAuth 平台管理员或 `nuv_ts_` 运营凭证），不再混入普通用户工具列表。

## 关键约束（仅保留真底线）

- **站点与账号一致**：一次 OAuth 授权固定对应单个主站或代理站账号；CN2 页面 `cn.nuvhub.vip` / `canvas-cn.nuvhub.vip` 分别对应 `nuvhub.vip/mcp` / `canvas.nuvhub.vip/mcp`。
- **钱包清晰**：默认个人钱包（`personal`）；仅当用户明确要求使用企业钱包时传 `billingAccount="organization"`。
- **幂等重试**：一般写操作可省略 `idempotencyKey`（服务端自动生成）；若付费生成/运行遇到网络超时或状态不明，用原 `idempotencyKey` / `runId` / `taskId` 查询恢复，不盲目换键重发。
- **诚实状态与隐私**：不把 `queued/running/timedOut` 说成已完成；不试图展开或绕过受保护模板封包。

## 按需查阅领域参考

仅在执行对应专项任务时再读取相应单篇参考文档：
- AI 图层拆分（NB3 按次 / Seedream 5.5 按层）：[references/layer-decompose.md](references/layer-decompose.md)
- 创作中心专项应用与 15 种工作流蓝图：[references/creative-apps.md](references/creative-apps.md)
- Astra Studio 代码视频与交互网页：[references/astra-code.md](references/astra-code.md)
- 3D 白模片场 V2、Sculta 造物与镜头实拍：[references/scene3d-sculta.md](references/scene3d-sculta.md)
- 视频时间线剪辑 V1–V3：[references/video-timeline-v3.md](references/video-timeline-v3.md)
- 视频拉片与分镜复刻：[references/video-storyboard.md](references/video-storyboard.md)
- 视频单段无痕重拍：[references/video-retake.md](references/video-retake.md)
- 创作剧本与剧本资产：[references/creative-script.md](references/creative-script.md)
- 模板出图运营（`/mcp/studio`）：[references/template-studio-operations.md](references/template-studio-operations.md)
