# 3D 片场动作 V2：坐下、挥手与交谈手势

本参考描述角色动作编辑、浏览器预演导出和历史后台任务恢复，不授予生成、发布或跨空间访问权限。先核对当前站点实际工具目录、V2 写入开关与 V18 读写能力；源码有实现不等于站点已部署。工具缺失或版本未开放时说明具体限制，不改成旧静态姿势冒充动作，也不要求用户反复重装插件。

## 1. 三层版本与旧数据边界

- 片场本体仍为 `scene.schemaVersion=2`，动作是可选的 **`scene.actorActions.schemaVersion=2`**；承载该字段的外层画布需要 **V18**。这不是把整个片场升级成 schema 18。
- 旧场景没有 `actorActions` 就保持没有；旧“站立 / 坐姿 / 迈步定格”是静态预设，不自动变为站起、坐下或步行动画。
- 显式动作块为 `{ "schemaVersion": 2, "clips": { "稳定动作ID": { ... } } }`。clip 本身不带 schemaVersion，也不在 value 内重复存 ID。
- 删除最后一个动作后保留 `{ "schemaVersion": 2, "clips": {} }`。空块、全部停用的动作也不能当作“无新版功能”而降回旧 writer。
- 未知版本、`null`、非法参数应明确拒绝，不静默删除字段。旧 writer 省略已有动作块必须拒绝或保留原字段，不能因为客户端自报 V18 就容许抹掉动作。
- 不手动重写已保存画布、ZIP 或旧镜头快照。普通动作编辑沿既有 Scene3D 原子编辑与精确保存确认链，不引入新的付费链。

## 2. 真实支持内容与优先级

| 动作 | 显式字段 | 实际效果 | 不包含 |
| --- | --- | --- | --- |
| 坐下并保持 | `kind:"sit_down"`, `pelvis`, `after:"hold"` | 从中性站姿下降骨盆、双腿 IK，结束后保持至时间轴结束 | 自动寻椅、椅面吸附、碰撞、起立、重复坐下 |
| 左 / 右挥手 | `kind:"wave"`, `hand:"left"或"right"` | 指定肩、肘、腕的周期动作，进出混合 | 双手同时挥手、自定义动作文件 |
| 交谈手势 | `kind:"talk"`, `mode:"gesture_only"` | 点头、双手交谈手势 | 台词、声音、TTS、音素/口型同步 |

- 支持目录内固定版本的内置标准 / 纤细 / 宽肩人偶；自定义上传 GLB 尚无这套动作绑定。未拆分群众成员不能单独绑定动作。
- 坐下要求有效静态预设为中性站姿；静态坐姿、迈步定格不能被重解释为“开始坐下”。上身手势可与旧坐姿、正式路径步态或坐下过程叠加。
- **任何已有手工关节记录（包括显式 `[0,0,0]`）继续优先，当前角色整套程序动作/步态不执行**；不是只覆盖一个关节。不得为了让动作可见自动清空用户姿势。
- 非时间预览（时间为 `null`）和静态预设预览保留旧优先级。编辑参数本身不启动播放、拍摄、预演或 AI 生成。
- 动作按绝对时间求值，不把逐帧骨骼结果写回用户 scene/tracks；播放、seek、RGB 拍摄与浏览器逐帧导出使用同一套骨骼求值。历史后台任务仍使用其冻结的 renderer。

## 3. 坐标与时间：不能猜测或静默修正

所有 clip 都必须完整提供：

```json
{
  "actorId": "读取所得的角色ID",
  "enabled": true,
  "startMs": 1000,
  "endMs": 3000
}
```

- 时间是**整数毫秒**，`0 <= startMs < endMs <= timeline.durationMs <= 600000`。坐下至少 250ms。
- wave/talk 另需 `cycles`（1–32 整数）、`strength`（大于 0 且不超过 1）、`blendMs`（正整数，进出各不超总时长一半）。`cycles` 是整段周期数，不是 fps 或每秒频率。
- 同一角色启用的 wave/talk 不能重叠，按 `[startMs,endMs)` 判断；相邻边界可衔接。坐下可与上身手势重叠，但每角色最多一个启用的坐下动作。
- 最多 160 clips；动作/角色 ID 为 1–64 位字母、数字或连字符，不能用 `media`、`storyboard`、`results`。读取真实 actorId，不能拿节点 ID、展示名或数组下标替代。
- 坐下骨盆必须为 `pelvis:{space:"actor-local",upAxis:"Z",position:[x,y,z]}`，单位米：角色本地 X 左右、Y 向后、Z 高度。这不是世界坐标，也不能直接套用旧存储的 Y-up transform。
- 例如标准站姿人偶的 `[0,0.42,0.595]` 是后下方骨盆目标；不是所有体型/骨架的通用默认值。目标须处于双腿全程可达范围，不缩腿、不截短目标。
- 坐下开始前 600ms（场景起点截断），直到时间轴结束，角色求值后的根位置、朝向和缩放都须停稳且保持直立。不能只检查起点/终点，路径中间继续移动同样非法；不会自动停路径或改关键帧。
- 停用不是绕过结构校验：actorId、时间轴、字段格式仍须有效。未知字段或 `mode:"lip_sync"` 明确拒绝。

## 4. 读取 → 显式原子编辑 → 重读

1. `canvas_list` / `canvas_select` 选择用户指定画布，然后 `canvas_get_state` 确认可见、可编辑的片场节点。
2. `canvas_scene3d_source({selectionToken,input:{sceneNodeId}})` 取得完整权威 scene、`sourceContentHash` 和 `stateVector`。这是保存基线，不是浏览器本地草稿。
3. 检查实际角色 source、预设、手工关节、群众关系、时间轴、路径和已有 clips。确认用户要新增/修改/删除哪条动作。
4. 用既有 `canvas_scene3d_edit` 提交 `put_actor_action` / `remove_actor_action`。一次至多 160 项，仍受 1MiB 参数与最终 scene 容量限制；同批相关修改原子保存。
5. 成功后再次调用 `canvas_scene3d_source`（必要时 `canvas_get_state`），核对版本、动作 ID、全部参数、原角色姿势和来源媒体仍保留。回执或普通 ACK 不能替代精确保存确认。

下面仅展示参数形状；所有占位符须换成真实读取值。示例要求 `hero` 是已有标准中性站姿人偶、无手工关节且已停稳，时间轴不少于 7000ms；不要直接覆盖用户已有动作 ID。

```json
{
  "selectionToken": "已选择画布的令牌",
  "idempotencyKey": "本次编辑的稳定UUID",
  "sceneNodeId": "真实片场节点ID",
  "expectedContentHash": "source返回的sourceContentHash",
  "expectedStateVector": "source返回的完整stateVector",
  "edits": [
    {
      "type": "put_actor_action",
      "id": "sit-01",
      "value": {
        "kind": "sit_down", "actorId": "hero", "enabled": true,
        "startMs": 1000, "endMs": 3000,
        "pelvis": { "space": "actor-local", "upAxis": "Z", "position": [0, 0.42, 0.595] },
        "after": "hold"
      }
    },
    {
      "type": "put_actor_action",
      "id": "wave-01",
      "value": {
        "kind": "wave", "actorId": "hero", "enabled": true,
        "startMs": 3000, "endMs": 5000, "hand": "right",
        "cycles": 2, "strength": 0.8, "blendMs": 250
      }
    },
    {
      "type": "put_actor_action",
      "id": "talk-01",
      "value": {
        "kind": "talk", "actorId": "hero", "enabled": true,
        "startMs": 5000, "endMs": 7000, "mode": "gesture_only",
        "cycles": 2, "strength": 0.6, "blendMs": 250
      }
    }
  ]
}
```

- `put_actor_action` 是**完整 value 替换**。修改单个参数也需从刚读取的 clip 构造完整 value，保留其余参数及 ID。
- 左手使用 `hand:"left"`；停用用相同 ID 完整提交 `enabled:false`；删除为 `{ "type":"remove_actor_action", "id":"真实动作ID" }`，不能附带 value。
- 操作负责显式写入动作 V2 wrapper，不要对旧片场直接改整图 JSON。V1 片场若确需升级，先征得用户同意，再沿既有 `canvas_scene3d_upgrade_source` / `canvas_scene3d_upgrade` 的备份和并发保护流程。
- 时间轴不足且用户同意延长时，可同批提交 `{type:"set_timeline",value:{durationMs:10000,fps:30}}` 等真实合法设置；保留用户原有 fps，不能默默缩短动作、清掉路径或更换预设。
- 已知并发冲突：重读新基线、重新确认修改意图，再建新的编辑请求。**响应未知：只原键、原参数重放**，不得更新基线后沿旧键变参或换键重复提交。

网页对应入口为导演台角色的既有姿态页签 →「时间轴动作」。新增/编辑先保留草稿，只有「应用动作」提交；错误或并发失败不应丢掉草稿。只读入口仅查看。这个入口没有新增独立主题，也不改变原静态姿势控件语义。

## 5. 不可变镜头、浏览器导出与历史后台任务

### 先冻结真实修订

动作保存后重读 source，用 `canvas_scene3d_create_shot_revision`，外层 `selectionToken`，`input` 提供：

- `requestId`：本次冻结的稳定 UUID；`shotId`：明确镜头 ID（新镜头分配一次、重试复用）。
- `sceneNodeId`、`expectedContentHash=sourceContentHash`、`expectedStateVector=stateVector`。
- 追加已有镜头须带读取所得 `expectedPreviousRevisionId`。
- `shot:{schemaVersion:1,name,cameraId,timeMs}`，机位须真实存在。

`shot.timeMs` 是镜头记录的时间，不会把整段动作采样成单帧静态姿势。修订保留整份 scene、原始动作时序和既有媒体引用；随后改 live scene 不会改写这份修订。用 `canvas_scene3d_get_shot_revision` 读回准确 `shotId/revisionId`，确认动作没有消失。媒体冻结沿既有稳定媒体与权限校验，不从预览 URL 或临时本地缓存冒充原件。

### 新预演在浏览器导出

- 引导用户在网页片场的预演面板确认镜头、范围和输出，再执行逐帧导出并发送到画布。浏览器按固定时间渲染、编码和封装，格式以实际编码能力为准；不承诺固定 MP4，不把普通实时预览当作已导出成片。
- 导出冻结场景、媒体、帧率、范围和交付身份；关闭工具面板可继续，真正关闭画布或网页会停止本地编码。上传或确认失败沿原输出恢复，不重建目标、不换键重复交付。
- MCP 没有代替浏览器执行新导出的工具。`canvas_scene3d_create_preview_video` 即使仍在工具列表中，也只用于重放已受理的原后台请求；新请求会返回 `scene3d_browser_export_required`。不能分配新 requestId、打开旧服务器准入开关或回退后台渲染。
- 预演不调用 AI、不扣积分；不顺带执行镜头 AI 生成或收费报价。只有核对已交付的真实媒体后才能称为完成，不把创建镜头修订称为拍摄或导出。

### 恢复历史 B1 后台任务

- 仍使用外层 `{selectionToken,input:{...}}`。`canvas_scene3d_get_preview_video` / `canvas_scene3d_cancel_preview_video` 的 input 为原 `{requestId}`，`canvas_scene3d_list_preview_videos` 为 `{sceneNodeId}`，只处理当前账号有权访问的历史任务。
- 需要重放 `canvas_scene3d_create_preview_video` 时，必须已有已受理任务，并携带原 requestId 与完整原参数；不按当前场景、默认值或新镜头修订重构输入。刷新、断线或未知回执先查询原任务，不分配替代请求。
- 旧 `schemaVersion=1 / rendererProfile=scene3d-preview-video-v1` 的 segments、输出、位置和渲染器摘要保持原语义。旧后台执行不依赖网页在线，但不能据此承诺新浏览器导出可在关闭网页后继续。
- `status:succeeded` 只表示渲染完成，`deliveryStatus:delivered` 才表示画布交付；还需核对真实输出媒体。取消后继续读原任务终态，不宣称 worker 已撤回，也不删已有产物。

## 6. 部署与验收边界

- 插件更新不会部署浏览器导出或开放 V2/V18 写入；先核对目标站点实际能力。历史任务的 `rendererDigest` 固定原 bundle、资源与运行时，不能换 bundle 重解释，也不能仅凭 profile 名推断动作支持。
- 浏览器导出与历史后台恢复分别验收；检查真实成片、首中末帧、坐下脚底接触与上身手势、镜头一致和媒体交付。未执行的 WebGL、编码或业务验证如实标注，不把文档或 Schema 核对当作已验收。
- 无对白、无音轨、无口型、自定义 GLB 绑定与起立动作等边界保持，不得称“所有动画已验收”。
