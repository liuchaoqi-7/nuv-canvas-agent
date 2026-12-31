# 3D 白模片场 V2、Sculta 造物与镜头实拍

## 1. 创建与编辑片场（`canvas_scene3d`）

1. **探测开关**：调 `canvas_scene3d({canvasId, action: "availability"})` 新建看 `canCreateV2Scene`，已有场景编辑看 `canEditV2`，定制造物看 `scultaAvailable`。
2. **新建片场**：用 `canvas_apply_ops` 执行 `add_node`（`position={x,y}`、`purpose="resource"`, `nodeType="image"`, `operation="3d_scene"`, `scene3dTemplate="studio-v2"`；另有 `product-stage-v1` / `street-v1` / `interior-v1` / `empty-studio-v1`）。
3. **读取与编辑**：
   - 用 `canvas_scene3d(action="get", canvasId, sceneNodeId)` 读对象、相机和 `sceneRevision`。若返回 `readOnlyReason`，当前只能读，不用重复拉取或构造基线。
   - `canvas_scene3d({canvasId, action: "edit", idempotencyKey, sceneNodeId, expectedSceneRevision: sceneRevision, edits: [...]})` 原子提交 1–160 条操作（`put_actor` / `put_prop` / `put_camera` / `put_light` / `remove_object` / `put_path` / `put_actor_action` / `put_shot_group` / `set_active_camera` / `set_environment` / `set_background` / `set_ground` / `set_timeline` / `put_track`），免费可撤销。
   - 收到成功回执才重读核对结果。`scene3d_source_changed` 表示本次未写入，重读对应场景，只合并仍需的变动。响应未知时保持原键、原版本和原编辑列表。单独修改焦距用 `canvas_apply_ops` 的 `set_scene3d_camera_focal_length`，同样传 `expectedSceneRevision`。

## 2. Sculta 硬表面 3D 造物（`canvas_scene3d_build_sculta_prop`）

- 当 `scultaAvailable=true` 且需要定制硬表面道具/展台/建筑/载具时调用 `canvas_scene3d_build_sculta_prop`，使用纯 Rust 无头引擎编译 `.glb` 入库（Z-up 米制 `+X右/+Y前/+Z上`），返回真实 `mediaId` 与四视图白模预览图供直接视觉自检。
- 拿到 `mediaId` 后，在 `canvas_scene3d(action="edit")` 的 `put_prop` 中引用即可；人物角色继续使用内置人偶 `mannequin-*`。

## 3. 镜头修订与 AI 实拍化（`canvas_scene3d_shots`）

- `list`、`list_revisions`、`get_revision` 分别读取镜头、修订列表和保存的快照。`create_revision` 传 `sceneNodeId`、最近读取的 `expectedSceneRevision`、固定 `requestId` 和 `shot`，追加修订还需 `shotId` 与 `expectedPreviousRevisionId`。
- `start_generation` 传 `canvasId`、`shotId`、`revisionId`、独立的 `requestId`、`generationType`（`image` 或 `video`）和非空 `prompt`。在 `get_revision` 返回的 `scene.captures` 中选择 `channel="rgb"` 的构图，传该条目的键到 `compositionCaptureId`，不能填媒体 ID 或预览地址。
- `logicalModelId` 使用 `models[].selector` 中 `logical-<类型>::` 后的真实 ID。按模型详情选择准确的 `modelRoute` 和媒体参数。保存原钱包与费用上限，重试沿用同一请求和完整参数。查询用 `get_job` 或 `list_jobs`，结果用 `get_result`，取消用 `cancel_job`。
- 新的白模预演视频与静帧均由用户在片场预演面板通过浏览器本地 GPU 导出并发送到画布，服务端不再提供旧版后台白模渲染。

详细的动作类型、时间线与接地规则见 [演员动作](scene3d-actions.md)。
