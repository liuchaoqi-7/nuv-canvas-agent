# 视频解析：声学起音与节拍候选（显式 recipe v4）

仅当当前工具目录和服务器公开此 recipe 且运行依赖已就绪时使用。源码中存在接口不等于当前站点可用；这不是音乐识别、台词转写或自动踩点剪辑。

## 适用与边界

- 新任务 `plan.schemaVersion=2`，选择 `dimensions.audio=true`，并选择画面或动态分析。旧任务、旧请求和已经冻结的 recipe 不升级。
- v4 声音固定 `librosa-onset-beat-v1`。动态可省略，或在 motion 维度启用时使用 `farneback-sparse-v1`。
- 不与 v2 ASR、v3 全局二维运动或 silence-v1 混合。若用户同时要求，先说明当前不能在一个 recipe 内组合，不静默换算法或另建收费任务。
- 当前选项不识别音乐/人声、不识别说话人、不生成台词、不分离背景音乐、不自动修改时间轴。碰撞、语音节律与音效也可能产生候选；不能说“检测到背景音乐”。
- 本地声学测量无供应商费用；同任务中的画面/动态 AI 分析仍需确认完整报价。

## 报价、创建与恢复

1. 读取现有视频稳定 `mediaId`、当前节点/结果、权限及可用视觉模型路线。
2. 调用 `canvas_quote_storyboard_analysis`，沿用现有输入，在顶层 `input.analysisRecipe` 显式添加：

   ```json
   {"schemaVersion":4,"visual":"pts-frames-v1","sound":"librosa-onset-beat-v1"}
   ```

   如选择动态分析，可加 `"motion":"farneback-sparse-v1"`。`runtimeManifestSha256` 报价时可省略；不得传 `modelManifestSha256`、路径或自己编造运行 hash。
3. 服务端核对预置运行时并回填完整 recipe。缺依赖明确不可用，不安装、下载、降级或把失败当作“无节拍”。向用户展示完整积分上限并取得确认。
4. 沿标准分镜流程建立并重读确认唯一结果节点；`canvas_parse_video_storyboard` 使用同一来源/范围/计划、原 requestId 与**整个报价返回的 analysisRecipe**，包括 `runtimeManifestSha256`。不要根据点击时页面当前选项重新组装。
5. 用原 taskId 查询到真实终态、`projectionPending=false`，再重读画布。响应未知仍沿原请求恢复，不重建或追加分析。后续 estimate/analyze 只消费已冻结证据，不接受更换 recipe。

## 如何解释结果

- `analysisEvidence.schemaVersion=4` 的 `rhythm` 保存原 PCM 观测、窗口与候选；`shots[].rhythm` 仅引用当前修订范围中的事件。
- 事件 `timeUs` 是选区相对时间。展示原片秒数用 `(rangeStartUs + timeUs) / 1_000_000`；**不要加 originUs**，后者是原始解码 PTS。
- 只在 `observed` 覆盖内解释信号，缺口不拼接、不补静音、不推断人声/音乐。`no_audio` 仅表示选区没有可用音频样本。
- `candidate` 是未校准声学候选，不是准确率或音乐概率。`unknown` 保留真实原因：短片、低能量、起音不足、变拍/节奏含糊或周期支持不足；不按模型时长补齐。
- `tempoCandidateBpm` 属于**原观测窗口**，不能复制成新镜头 BPM；镜头的 `tempoStatus` 仍为 unknown。分位数不叫置信区间，窗口间不保证连续拍相。
- 手工改切点只按新的半开区间裁剪事件引用，保留不可变原窗口；未保存边界不要显示旧证据冒充新证据，不重新调用声音或付费模型。

## 当前验收状态

已写服务端、网页与 MCP 契约及回归源码；未运行回归、真实音频、运行环境安装或部署。静音/合成脉冲用例不能替代真实授权样片验收，也不能证明音乐/人声分类能力。
