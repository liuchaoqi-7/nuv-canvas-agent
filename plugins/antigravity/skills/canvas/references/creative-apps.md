# 创作中心应用与工作流蓝图

## 1. 创作中心专项应用（`/tools`）

1. **查询目录与规格**：先调 `canvas_list_creative_apps({query})` 检索可用应用（如模特换装、商品白底图、静物场景、一组多拍、换背景、换姿势、透明素材、GIF 动图、SVG Logo 等），再传 `toolId` 读取该应用的精确 `slots`、`options`、`formats`。
2. **直接运行**：调 `canvas_run_creative_app`，`slots` 中可直接传画布图片/文本的 `nodeId`（无需手动提取 `mediaId`）：
   ```json
   {
     "canvasId": "<画布ID>",
     "toolId": "swap-outfit",
     "slots": {
       "model": [{"nodeId": "<模特节点ID>"}],
       "garment": [{"nodeId": "<服装节点ID>"}]
     },
     "count": 1,
     "wait": true
   }
   ```
3. **等待与落盘**：默认 `wait=true` 且 `projectToCanvas=true`，完成后自动把成图与文案写入画布并归组。若超时返回 `timedOut=true` 和 `taskId`，调 `canvas_wait_run({canvasId, kind: "creative_app", taskId})` 继续等，不要重复提交。
4. 完成后用 `canvas_inspect_media` 质检结果。

## 2. 一键工作流蓝图（`canvas_build_workflow_blueprint`）

高频场景优先调用 `canvas_build_workflow_blueprint`，一次原子创建规范节点、连线、分组与排版（免费、不触发生成）：
- **摄影/电商**：`multi_angle`、`relight_variants`、`ecommerce_pack`、`ecommerce_detail_campaign`、`ecommerce_catwalk_video`
- **影视/短剧/数字人**：`storyboard_to_video`、`digital_human_asset`、`digital_human_talking`、`drama_character_sheet`、`drama_storyboard`
- **音乐/海报/视频精修出海**：`music_mv_storyboard`、`music_track_pack`、`poster_design_suite`、`video_retouch_pipeline`、`video_cross_border_dubbing`

使用前先调 `canvas_list_models` 获取真实 `selector`、`modelRoute` 与 `quickSpec`，搭建完毕后再用 `canvas_run_workflow` 分阶段运行并质检。
