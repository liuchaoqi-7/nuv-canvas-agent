# 视频分镜解析：显式 recipe 与人工修订证据

使用 `canvas_storyboard`。顶层传 `canvasId`、`action` 和按阶段需要的 `taskId`、`requestId`、`maxCredits`，业务参数放入 `input`。先读取 `action="limits"`。模型、分析维度和原件以当前站点可用能力为准。

## 先冻结来源、意图和分析范围

1. 用 `canvas_get_state` 定位来源视频。调 `canvas_storyboard(action="prepare")`，传 `input={mediaId,plan?}`。用 `canvas_apply_ops` 创建唯一 `video_storyboard` 结果节点，把 `prepare` 的完整媒体回执放入 `storyboard.source.media`，同时传 `storyboard.source.nodeId` 和适用的 `resultId`。保持计划一致，绑定 `taskId=requestId` 并重读核对。
2. 新 v2 plan 选择选区与 `dimensions`。Recipe是**请求input顶层**字段，不写 `node.plan`、共享snapshot或 `analysis`：

   ```json
   {
     "schemaVersion": 1,
     "visual": "pts-frames-v1",
     "motion": "farneback-sparse-v1",
     "sound": "silence-v1"
   }
   ```

   - visual必填；motion可省略，传入时必须勾选motion维度。
   - sound可省略；只有audio维度为true才可传 `silence-v1`。
   - 省略整个recipe是原三帧标准分析；不能因当前网页默认增强而升级旧请求。
   - 原生video recipe尚不支持；不能自行编造。需要本地时间戳ASR时，必须新显式 `analysisRecipe={schemaVersion:2,visual:"pts-frames-v1",sound:"faster-whisper-local-v1"}`，audio维度为true，motion仍可选；不能把v1低电平当转写。
   - ASR 可省 `modelManifestSha256`。服务核验已部署的本地模型并补齐清单。缺配置、模型或依赖时如实说明，不自动下载或降级。
   - 独立的 `input.detectorRecipe={schemaVersion:1,engine:"transnetv2-fb81b49-cpu-tf2171-v1"}` 可选择预置学习切镜。服务核验并补齐清单。省略沿用原检测器，不传本地路径。
   - 更换配方只适用于用户要求的新 v2 任务。
3. 先用 `action="limits"` 查限制。`action="parse"` 一次完成估费和提交，不能用来试报价。传 `input={requestId,targetNodeId,source:{nodeId,resultId?,mediaId},plan}`，这里的来源使用 `mediaId`。需要 AI 分析时再传 `input.analysis={logicalModelId,modelRoute,billingAccount}` 和顶层十进制字符串 `maxCredits`，超出预算时停止。仅提取片段或原声时省略分析。 `logicalModelId` 使用 `canvas_list_models` 返回的 `selector` 中 `logical-<类型>::` 后的真实 ID。要求 `model` 的工具仍使用完整选择器。
4. `analysisRecipe` 和 `detectorRecipe` 属于 `input`，不能改写成结果节点或 `analysis` 内部字段。只使用来源支持的选择，保留不同历史协议身份。
5. `action="get"` 带原 `taskId` 查询，`list` 列出画布任务。未知结果先查原请求。仅按已明确的可重试状态使用 `retry`。重新创作分支用 `fork`，不要复用旧任务来改变意图。
6. `build_workflow` 建草稿，`list_workflows` 查工作流，`run_workflow` 按授权范围运行。创建分析、分析新版本、建图和运行分别用各自的稳定请求键。

新recipe按一镜头一批、每批最多12张图估价，可能比原五镜头一批费用更高；必须以实际quote为准，不能把增强当免费AI调用。帧/信号、本地ASR及本地学习检测没有新增付费供应商链，但仍需要对应部署依赖，不能由源码存在推断可用。

## 已实现证据与明确边界

- `pts-frames-v1`：按每镜头时长4—12张不同真实PTS帧，不足4张只用实际帧；按原始序号提取，含首/末可用帧。**不是**原生视频输入，低码率片段模型分析尚未实现。
- `farneback-sparse-v1`：双向Farneback稀疏图像间表观光流。位移按宽/高与真实时间归一化；confidence是纹理/匹配一致性，**不是相机运动概率**。cameraMotion恒为not_determined。不能直接说“相机右摇/推近”；文字推断须标明推断和证据局限。
- `silence-v1`：真实解码样本覆盖及-40dB/250ms低电平区间；未覆盖处未知。**没有ASR、人声/音乐分类或节拍**，不得补写对白、歌词、说话人或“听到”某声音。asrStatus/speechStatus/musicStatus/rhythmStatus均为unavailable。

- `faster-whisper-local-v1`（analysisRecipe v2）：真实观测PCM区上的词/段落时间戳ASR候选，保存完整模型manifest和runtime hash。`languageProbability`作用域为原连续PCM区；avgLogprob/noSpeechProbability来自原segment，word.probability来自原词；不是人工真值/校准正确率。`no_transcript`不等于无人声，没覆盖的音频不能编造；没有说话人、音乐分类或节拍。
- `transnetv2-fb81b49-cpu-tf2171-v1`：真实PTS/全源ordinal上的学习切镜候选，固定本地模型hash及独立Python3.11/tf-cpu2.17.1/np1.26.4。概率未校准；`frames_only`明确没跑模型，不能说学习检测成功。缺依赖/解码不全/超帧数明确失败，不回退单镜。原生视频/ASR/TransNet真实质量均不可由工具声明代替实际验收。

`Get`返回 `task.analysisRecipe? / task.detectorRecipe?` 及 `analysisEvidence? / detectorEvidence?`。v2分析manifest提供根 `asr` 及每shot可选 `transcript[]`；旧共享 `soundAnalysis.status=not_analyzed` / `limits.audioAnalysis=false` 不是v2 ASR状态，以专属manifest为准。manifest只属于同一次响应的 `currentRevision`，不能把旧修订的光流/声音按taskId缓存到新修订。时间为选区局部微秒，定位原片播放时间需加rangeStartUs；图片走revision的稳定媒体引用，不把临时URL作为证据身份。

## C5：改边界与选代表帧

### 改边界

- 读取当前完整修订，提交 `canvas_storyboard(action="revise")` 的 `requestId / expectedRevisionId / 完整shots`。不提交recipe、analysisEvidence或内部revisionHash。
- 新recipe任务的改变边界/新shot会从原件重新取首帧、4—12张样本及已选光流；如plan选择片段则重新提取片段。不变镜头只复用已校验父证据；选区没变可复用声音测量。ASR按真实词时间重新裁剪，只保留完整落入新镜头的词，跨界词省略并标clipped，保留sourceSegmentIndex；不复制整句到两边。
- C4检测证据在新revision标 `inherited_detection`，保留原detectionRevisionId、cuts和概率。人工修改不是重新学习检测；frames_only提取不覆盖原模型证据，未知/过期证据拒绝错配。
- 旧修订、旧分析批次、旧产物不覆盖。原文字会保留但标记待复核/待分析，不表示已针对新边界重新生成提示词。
- 需要重新分析时读取新修订，在已授权费用内使用 `action="analyze"`，新的请求带原任务、准确修订、分析选项和可选预算。不要覆盖原分析。

### 选帧

- `canvas_storyboard(action="select_frame")` 指定原 `taskId`，`input` 带当前 `expectedRevisionId`、`shotId`、选区局部 `timeUs` 和这次选帧独立的 `requestId`。仅重试时复用该键。
- 选择的是镜头区间内、请求时间之后或相等的第一张真实PTS帧；找不到则拒绝。
- **只改展示代表帧，不替换真实首帧/evidenceFrames/光流样本。** 不等于首尾帧工作流，也不会因为代表帧变化自动付费。

### 缺失、未知与恢复

- 历史recipe-aware人工修订若完全没有manifest，Get可不返回analysisEvidence，Estimate/Analyze明确拒绝旧证据。通过一个新的明确Revise/SelectFrame请求从原件重建并绑定新修订。
- 未知版本、显式null、错源、错边界、错framesHash不当作“缺失”降级；停止并报告真实错误，不能借别的修订补证据。
- 重试沿原requestId和原输入恢复；同键不同输入冲突，过期expectedRevision拒绝。不要通过删节点、换键、复制任务来绕过。
- 人工修订取消/失败后的Retry不沿用旧自动分析授权；已明确受理且精确绑定当前修订的分析仍按原批次恢复。修订本身不重新自动建图，不复活删除/撤销的旧组。

## 不可修改的后续分析合同

`analyze` 沿用已冻结的配方和证据，不再传 `analysisRecipe`、`detectorRecipe`、`analysisEvidence` 或 `detectorEvidence`。旧任务保留受理时的算法、提示词和费用。

C4任务缺检测manifest不能借其他修订补齐。部署脚本缺失、解码失败、授权或精确画布绑定失败都要如实报告。源码存在、工具返回任务ID或测试文件已编写，不等于运行成功、媒体验收或已经上线。

## C6 显式用户确认参考组（服务协议 v1）

仅在用户要创建一致性参考草稿时：先 `canvas_storyboard(action="consistency")`，input 传当前 `nodeId/expectedRevisionId/shotIds`（1—10镜头）。返回当前修订全部**真实首帧**的 references、evidenceHash；这不是模型聚类或身份识别结果，不得声称识别到“同一个人”。

展示真实参考并取得用户对 appearance/scene 组的明确确认，再用现有 `canvas_storyboard(action="build_workflow")`，为建图单独保存 `requestId`，仅重试时复用。`draft=true,mode=frames,audioMode=mute,includeComposition=false,videoConfig={}` 或显式合法视频配置，增加：

```json
{
  "consistencyRecipe": {
    "schemaVersion": 1,
    "method": "confirmed-reference-groups-v1",
    "evidenceHash": "prepare原值",
    "confirmed": true,
    "videoMode": "reference_images",
    "groups": [{"id":"稳定组ID","kind":"appearance","label":"用户确认的外观参考","referenceIds":["prepare真实referenceId"],"shotIds":["本次目标shotId"]}]
  }
}
```

每个目标镜头至少归入一个已确认组，组1—12、每组参考1—8；服务按当前修订/来源hash、实际账户路线/参考数量和覆盖完整镜头时长校验。默认用自己的真实首帧与确认参考，按mediaId去重创建画布资源和有序reference_image输入；不生成、不扣费、不建成片、不保存个人素材库。`confirmed=true` 不能由Agent擅自推断。修订变化要重新准备/确认；结果未知复用原键，成功重放不复活已删除的组。

Build回执及可读的workflow列表可含consistency.recipe/evidence/inputs（创建时参考绑定，不证明后来手工修改仍相同）。封包、引用隐藏、来源已重绑或当前修订不同则列表省略该证据，不泄露隐藏成员。旧build无字段仍旧语义。

**本段不支持first_last_frame**：最后一张采样图不是尾帧证明。即使目录模型支持也不得提交此recipe模式或伪造尾帧。自动视觉参考簇建议、主体裁切/身份识别、真实尾帧与完整一致性质量验收尚未实现；不要以本工具声称完成这些能力。

## C2 显式 analysisRecipe v3（二维全局运动，不是物理相机运动）

新任务报价/创建可传 `analysisRecipe={schemaVersion:3,visual:"pts-frames-v1",motion:"global-affine-ransac-v1"}`；仅在v2 plan显式选择motion维度时可用。可选sound=silence-v1且必须选择audio；**不支持ASR组合**，原ASRv2不变。报价/创建原样冻结，Estimate/Analyze不能改recipe。

`analysisEvidence.shots[].globalMotion`记录真实PTS采样帧经特征跟踪/RANSAC得到的矩阵、内点、覆盖、残差与启发式confidence。supported_2d只表示二维支持；低支持/长采样间隔unknown，cameraMotion始终unknown，不得把二维缩放称为推镜、平移称为摇镜或相机位移事实。相机标定/深度/静态背景证据未接。缺脚本/依赖明确失败，不降级为旧光流；v1/v2旧任务及提示语保持原样。仍需视觉AI分析的任务必须走原费用上限确认，不因为局部估计器无生成费就跳过付费授权。

### C6 网页人工分组和原请求恢复

网页 v2 分镜表新增次级「真实参考分组」：由用户选1—10个目标镜头，prepare后从真实首帧中建立外观/场景组并命名、指定目标，明确确认后仅建引用资源＋视频草稿。没有自动聚类/人脸识别，不自动生成或收费；不默认取前10镜头。无可用参考路线/图片容量/完整时长仍由服务明确拒绝，不降级到单图或首尾帧。

网页独立journal先保存完整请求再build。恢复已知成功只使用原回执；结果未知时只以**原requestId及全部原字段**重放build，不重新prepare、换组、换修订或换键。组被删除/隐藏、列表无consistency不表示从未创建。新修订不能覆盖旧pending，新的分组需独立准备与确认。预览URL过期只重新解析稳定mediaId，不能换引用。

本机journal不是云端跨设备恢复，Agent仍遵循现有服务幂等契约。网页缺root精确保存确认接线时不允许新准备/新建；这不是MCP权限故障，也不得以提高权限或运行生成绕过。仍未支持真尾帧、first_last_frame、人物身份结论或一致性成片质量承诺。

专项说明见 [节奏](storyboard-rhythm.md)、[音频事件](storyboard-audio-events.md) 和 [首尾帧](storyboard-first-last-frames.md)。
