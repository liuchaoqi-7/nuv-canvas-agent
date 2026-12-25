# 3D 白模片场 V2、Sculta 造物与镜头实拍

## 1. 创建与编辑片场（`canvas_scene3d`）

1. **探测开关**：调 `canvas_scene3d({canvasId, action: "availability"})` 核对 `canCreateV2Scene` 与 `scultaAvailable`。
2. **新建片场**：用 `canvas_apply_ops` 执行 `add_node`（`purpose="resource"`, `nodeType="image"`, `operation="3d_scene"`, `scene3dTemplate="studio-v2"`；另有 `product-stage-v1` / `street-v1` / `interior-v1` / `empty-studio-v1`）。
3. **读取与编辑**：
   - `canvas_scene3d({canvasId, action: "get", sceneNodeId})` 读取当前场景 JSON（无需传或保存 `stateVector`）。
   - `canvas_scene3d({canvasId, action: "edit", sceneNodeId, edits: [...]})` 原子提交 1–160 条操作（`put_actor` / `put_prop` / `put_camera` / `put_light` / `remove_object` / `put_path` / `put_actor_action` / `put_shot_group` / `set_active_camera` / `set_environment` / `set_background` / `set_ground` / `set_timeline` / `put_track`），免费可撤销。
   - 已有旧版 V1 片场可用 `action="upgrade"` 一键升级。

## 2. Sculta 硬表面 3D 造物（`canvas_scene3d_build_sculta_prop`）

- 当 `scultaAvailable=true` 且需要定制硬表面道具/展台/建筑/载具时调用 `canvas_scene3d_build_sculta_prop`，使用纯 Rust 无头引擎毫秒级编译 `.glb` 入库（Z-up 米制 `+X右/+Y前/+Z上`），返回真实 `mediaId` 与四视图白模预览图供直接视觉自检。
- 拿到 `mediaId` 后，在 `canvas_scene3d(action="edit")` 的 `put_prop` 中引用即可；人物角色继续使用内置人偶 `mannequin-*`。

## 3. 镜头修订与 AI 实拍化（`canvas_scene3d_shots`）

- 镜头修订：`action="list" | "list_revisions" | "get_revision" | "create_revision"`（服务端自动对齐片场基线，免传 `stateVector`）。
- 实拍化生成：`action="start_generation"` 支持自动估价直跑与可选 `maxCredits`，查询/取消用 `get_job` / `list_jobs` / `cancel_job` / `get_result`。
- 新的白模预演视频与静帧均由用户在片场预演面板通过浏览器本地 GPU 导出并发送到画布，服务端不再提供旧版后台白模渲染。
