# 视频剪辑 V3：显式升级、变速与相邻转场

V3 已有真实 plan/apply 和服务端渲染实现，不能继续笼统报告“剪辑不支持变速/转场”。但只有实际工具目录、版本和新写开关支持时才能使用。V1/V2 保持原语义，不读取或补入 V3 字段；未开放时说明版本/开关限制，不冒称权限不足，也不要求重装插件。

基本鉴权、来源约束、只读计划和原子应用见 `video-timeline.md`。本参考不授予额外权限，不允许提取封包隐藏素材。

## 1. 读取 → 显式升级计划 → 确认 → 原子应用

1. 选择画布并读取 `canvas_get_state`，取得可见 `video_composition` 的 schema、revision、轨道/片段 ID 和真实来源。工具为 `canvas_plan_video_timeline_edit` / `canvas_apply_video_timeline_edit`。
2. 旧 V1/V2 必须先在 operations 中显式写 `{ "op": "upgrade_composition" }`；可在其后同批追加 V3 操作。它是 **timeline operation，不是 workflow intent**。不能直接改本地 schema 或把打开面板当成升级。
3. plan 传 `{selectionToken,nodeId,operations}`，只读返回 `before`、`after`、`diff`、`expectedRevision`。展示 `diff.schemaVersionChanged` 及片段差异，由用户明确确认。plan 不保存、不渲染；计划成功不代表写开关已开放或原件已通过渲染校验。
4. apply 传相同 operations，加 plan 的精确剪辑 `expectedRevision` 和一个稳定 UUID `idempotencyKey`。服务端冻结计划，经单次原子 `configure_video_composition` 提交 `upgradeToVersion:3`，提升 composition schema 到 3、外层画布到 18。不是外层画布 revision 的 CAS，也不是逐个操作落盘。
5. apply 成功后重读画布核对。返回的 `appliedRevision` 是原编辑版本；`replayed:true` 的 before/after 是原冻结计划，不代表后来的当前配置。无变化不写入新 revision。

显式升级将旧片段的 `sourceDurationUs` 设为原 `durationUs`、`speedPermille` 设为 1000；不移动片段，不压缩间隙，不删除空轨，不改写轨道 name/magnetic。旧字段缺省值按既有有效语义显式化，不能把历史零音量/零不透明度改为 1000。不会自动降回 V1/V2。

## 2. 两个时钟与速度限制

时间单位均为整数微秒，速度为千分值，音量不是 dB。

| 字段 | V3 含义 |
| --- | --- |
| `sourceStartUs` | 原件内起点 |
| `sourceDurationUs` | 消费的原件区间长度 |
| `durationUs` | 片段在时间线上的占用长度 |
| `timelineStartUs` | 时间线上的起点 |
| `speedPermille` | 仅 500 / 1000 / 2000，即 0.5× / 1× / 2× |

必须满足 `durationUs = floor((sourceDurationUs * 1000 + speedPermille / 2) / speedPermille)`。例如 4 秒原件在 2× 时占时间线 2 秒，不能仍把 `durationUs` 写为 4 秒。

- `set_speed`：`{op:"set_speed",clipId,speedPermille}`。保留原件区间和时间线起点，仅重算占用时长；不推动相邻片段。视频/音频可变速，图片固定 1000 且 `sourceStartUs=0`。
- `trim_source`：`{op:"trim_source",clipId,sourceStartUs,sourceDurationUs}`。V3 裁切用源时钟，保留速度并重算占用时长；V3 拒绝含混的旧 `trim_clip`。V1/V2 的 `trim_clip` 不变。
- V3 `insert_clip` 的 clip 要显式带 `sourceDurationUs`、`speedPermille` 及精确匹配的 `durationUs`；来源仍须是已直连可见节点或当前画布可访问的稳定 direct-media，不能传临时 URL 代替 mediaId。
- `split_clip.offsetUs` 是时间线偏移。0.5× 分割会舍入到真实源微秒，实际位置以 diff 为准；左右总源时长和总占用时长保持，两段均至少 16666µs。图片右段源起点仍为 0。左段保留原 ID，右段使用本请求稳定 `newClipId`。

仍最多 100 个操作、100 个片段、12 个来源，画面/音频各最多 4 条轨道；时间线最多 600 秒，V3 片段至少 16666µs。输出帧率支持 24/30/60fps，不在 timeline 操作中伪造输出编辑字段。

## 3. 真实 crossfade 与精确重叠

仅同一画面轨道、时间顺序上紧邻两片段的 `crossfade`。转场保存在右片段的 `transitionIn`；独立音频轨不能设置这个转场。

假设真实读取的左片段 ID 为 `left`、右片段为 `right`，左片段从 0 开始、占用 2000000µs，右片段足够长。创建 500000µs 转场的 operations 示例：

```json
[
  { "op": "move_clip", "clipId": "right", "timelineStartUs": 1500000 },
  {
    "op": "set_transition",
    "clipId": "right",
    "transition": { "fromClipId": "left", "type": "crossfade", "durationUs": 500000 }
  }
]
```

示例 ID 必须替换成当前可见片段 ID；旧 composition 须在同批最前面追加显式升级。不要原样套用示例时间到不同素材。

- 右片起点必须精确等于 `左片起点 + 左片占用时长 - 转场时长`。转场时长至少 16666µs，且严格小于两片段各自占用时长。
- 禁止跨轨、悬空/非紧邻前驱、三片段同时重叠或没有转场描述的重叠。普通移动、裁切、变速不会自动补重叠；最终状态不合法则整批拒绝。
- 移除用 `{op:"set_transition",clipId:"right"}`，省略 `transition`，不传 `null`。若原片段仍重叠，须同批显式 `move_clip` 消除重叠；不会自动推移。
- 分割会把原片段的出向转场前驱准确改为新右半段；分割落在转场区间、无法满足最终邻接/时长约束时拒绝，不静默删转场。
- `ripple_delete` 仍按旧契约只移动同轨满足条件的后续片段；不会猜测或改接失效转场，需同批明确移除/调整，最终整批校验。
- 真实来源删除或部分选区复制是特定清理路径：只移除失去前驱片段的悬空转场，保留幸存片段的时间、速度、其他控件和空轨。完整复制保留有效转场及 V18。

## 4. 原请求恢复与关闭开关

- 网络超时/结果未知时，保留原 `idempotencyKey`、`expectedRevision` 和完整 operations。网页 journal 或 MCP 调用都沿原身份恢复，不能重新 plan 后换内容复用旧键，也不能换键重复提交已受理请求。
- selectionToken 过期可重新选择画布续签，但请求业务身份不变。同键不同输入拒绝；明确版本冲突才重新读取、plan、确认并给新编辑新键。
- apply 和恢复仍检查当前真实访问权限。已完成的 action 或 Collab 已有回执恢复先于新的 V3 写门禁；新写拒绝不能用于否认已有回执。仅有本地 journal 或服务端 prepared 记录、不曾获 Collab 受理的写入仍按新写门禁处理，不可借恢复绕过关闭开关。
- `SERVER_CANVAS_VIDEO_COMPOSITION_V3_WRITE_ENABLED` 默认关闭，App 和 Collab 各自显式配置；bootstrap 字段为 `videoCompositionV3WriteEnabled`。旧 V2 开关不替代它。关闭后新 V3 写入/新运行拒绝，已有回执、已受理原 run 和 renderer 收尾继续按原身份恢复，不重发生成。
- 画布读取/模板/跨图复制保持外层 V18；ZIP 格式为 V16，导入端须具备对应读者。不要为了导入旧端而删除字段或降级版本号。

## 5. 应用不等于渲染

只有用户另行明确确认成片，才调用 `canvas_run_video_composition`，保存原幂等键和返回的 runId，再用 `canvas_get_workflow_run` 查询。它不运行上游 AI、不需要 quoteToken、不扣生成积分；调用和可用性仍以实际目录及权限为准。未知结果恢复原请求/runId，不能把计划、编辑回执或历史视频当成本次合成完成。

V3 服务端 profile 为 `ffmpeg-h264-aac-v3`，实际处理源裁切、setpts/atempo、相邻画面 crossfade 和嵌入音轨同区间淡入淡出。V1/V2 renderer/profile 不变。网页显示真实已渲染结果，不用旧 1× 实时预览冒充 V3；配置变化后旧结果不代表当前草稿。

**仍未支持：**其他转场样式、独立音轨 crossfade、连续变速/速度曲线/倒放、任意 transform。不能虚构参数、扩权限或当作 atomic operation 绕过协议。源码及回归已写不等于部署已开放或输出已验收；本批未执行测试、构建或 FFmpeg。
