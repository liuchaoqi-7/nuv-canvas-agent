# 创作中心应用与工作流蓝图

首次运行应用前保留 `idempotencyKey` 及用户已授权的完整输入和钱包。

## 1. 创作中心专项应用（`/tools`）

1. **查询目录与规格**：先调 `canvas_list_creative_apps({query})` 检索可用应用（如模特换装、商品白底图、静物场景、一组多拍、换背景、换姿势、透明素材、GIF 动图、SVG Logo 等），再传 `toolId` 读取该应用的精确 `slots`、`options`、`formats`。
2. **直接运行**：调 `canvas_run_creative_app`，`slots` 中可直接传画布图片/文本的 `nodeId`（无需手动提取 `mediaId`）：
   ```json
   {
     "canvasId": "<画布ID>",
     "idempotencyKey": "<首次运行时生成并保存的UUID>",
     "toolId": "swap-outfit",
     "slots": {
       "model": [{"nodeId": "<模特节点ID>"}],
       "garment": [{"nodeId": "<服装节点ID>"}]
     },
     "count": 1,
     "wait": true
   }
   ```
3. 运行应用会创建任务并可能计费，即使 `projectToCanvas=false` 也一样。`wait=true` 时服务端等待，默认 `projectToCanvas=true` 会把结果放入画布。等待超时时，将返回的 `waitArgs` 原样传给 `canvas_wait_run`，不要重复运行应用。手动续等保留 `canvasId`、`kind="creative_app"`、原 `taskId`、`projectToCanvas`、`groupTitle` 和 `origin`。
4. 仅查询已有任务时用 `canvas_wait_run` 并传 `projectToCanvas=false`，不会产生新的落图目标。已交付时再从 `createdTargets` 取实际节点，以 `targets[].nodeId` 调 `canvas_inspect_media` 质检。

## 2. 一键工作流蓝图（`canvas_build_workflow_blueprint`）

高频场景优先调用 `canvas_build_workflow_blueprint`，一次原子创建规范节点、连线、分组与排版（免费、不触发生成）：
- **摄影/电商**：`multi_angle`、`relight_variants`、`ecommerce_pack`、`ecommerce_detail_campaign`、`ecommerce_catwalk_video`
- **影视/短剧/数字人**：`storyboard_to_video`、`digital_human_asset`、`digital_human_talking`、`drama_character_sheet`、`drama_storyboard`
- **音乐/海报/视频精修出海**：`music_mv_storyboard`、`music_track_pack`、`poster_design_suite`、`video_retouch_pipeline`、`video_cross_border_dubbing`

先查 `canvas_list_models` 的 `models[].selector` 和 `quickSpec`，再传完整 `model=selector` 查该模型的 `imageTiers[].name` 或 `supportedRoutes[].name`。搭建后按授权分阶段运行 `canvas_run_workflow` 并质检。
