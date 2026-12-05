# 视频分镜解析：显式 recipe 与人工修订证据

用于当前 `canvas_*storyboard*` 服务工具。本文描述已写源码合同，不代表部署已经安装ASR/学习切镜运行环境；以实际报价、执行状态和证据为准。只使用目录公开模型和画布真实mediaId/nodeId/taskId；不依赖网页保持在线，不把资源预览、模型推断或光流数值当成已证实的声音/运镜事实。

## 新任务：先冻结意图，再报价与创建

1. `canvas_get_state` 取得真实来源视频；`canvas_storyboard_prepare` 读取授权原件完整媒体引用。按编辑工具契约先建唯一video_storyboard结果节点，冻结source与稳定 `taskId=requestId`，重读确认。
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
   - ASR报价可省 `modelManifestSha256`，服务从已部署完整本地模型manifest核验回填；创建必须原样回传。缺配置/模型/依赖明确不可用，不自动下载、不回退低电平。
   - 独立顶层可选 `detectorRecipe={schemaVersion:1,engine:"transnetv2-fb81b49-cpu-tf2171-v1"}` 选择预置学习切镜；报价补完整 `modelManifestSha256`，创建原样回传。省略保持旧检测器，不自动启用；不接受客户端本地路径。
   - 不向Estimate/Analyze添加recipe或manifest。改变任一recipe需要用户明确的新v2任务。
3. `canvas_quote_storyboard_analysis` 的 `input` 传同一plan与可选 `analysisRecipe` / `detectorRecipe`，有AI分析时选明确的多图文字视觉模型/固定路线/账户。说明完整 `maximumCredits`，取得用户确认。
4. 用同一 `requestId` 调 `canvas_parse_video_storyboard`：顶层recipe使用 `quote.analysisRecipe` / `quote.detectorRecipe`（含完整冻结hash）；analysis.schemaVersion仍为1，包含原模型/路线/账户/quoteKey/confirmedMaxCredits。若计划被规范化，先按既有流程保存并确认quote.plan再提交。改变plan/recipe需重新报价，不能确认一套再提交另一套。
5. 仅片段/原声提取时省略analysis，不调用AI。`canvas_create_storyboard`是免费检测/提取入口，不接受付费analysis；涉及画面/动态分析的v2计划不能绕过报价走免费入口。
6. 用 `canvas_get_storyboard` 查询**原taskId**。响应未知复用原请求与全部参数；不换键启动替代任务，不同时调用Analyze来“补一遍”。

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

- 读取当前完整修订，提交 `canvas_revise_storyboard` 的 `requestId / expectedRevisionId / 完整shots`。不提交recipe、analysisEvidence或内部revisionHash。
- 新recipe任务的改变边界/新shot会从原件重新取首帧、4—12张样本及已选光流；如plan选择片段则重新提取片段。不变镜头只复用已校验父证据；选区没变可复用声音测量。ASR按真实词时间重新裁剪，只保留完整落入新镜头的词，跨界词省略并标clipped，保留sourceSegmentIndex；不复制整句到两边。
- C4检测证据在新revision标 `inherited_detection`，保留原detectionRevisionId、cuts和概率。人工修改不是重新学习检测；frames_only提取不覆盖原模型证据，未知/过期证据拒绝错配。
- 旧修订、旧分析批次、旧产物不覆盖。原文字会保留但标记待复核/待分析，不表示已针对新边界重新生成提示词。
- 需要重新分析时，读取新修订，调用 `canvas_estimate_storyboard`，向用户确认新报价，再用新的明确分析requestId调用 `canvas_analyze_storyboard`。已受理请求不换键重收；旧quoteKey不适用于新修订。

### 选帧

- `canvas_select_storyboard_frame` 传原请求ID、当前expectedRevisionId、shotId与选区局部timeUs。
- 选择的是镜头区间内、请求时间之后或相等的第一张真实PTS帧；找不到则拒绝。
- **只改展示代表帧，不替换真实首帧/evidenceFrames/光流样本。** 不等于首尾帧工作流，也不会因为代表帧变化自动付费。

### 缺失、未知与恢复

- 历史recipe-aware人工修订若完全没有manifest，Get可不返回analysisEvidence，Estimate/Analyze明确拒绝旧证据。通过一个新的明确Revise/SelectFrame请求从原件重建并绑定新修订。
- 未知版本、显式null、错源、错边界、错framesHash不当作“缺失”降级；停止并报告真实错误，不能借别的修订补证据。
- 重试沿原requestId和原输入恢复；同键不同输入冲突，过期expectedRevision拒绝。不要通过删节点、换键、复制任务来绕过。
- 人工修订取消/失败后的Retry不沿用旧自动分析授权；已明确受理且精确绑定当前修订的分析仍按原批次恢复。修订本身不重新自动建图，不复活删除/撤销的旧组。

## 不可修改的后续分析合同

Estimate / Analyze不接受新的analysisRecipe、detectorRecipe、analysisEvidence或detectorEvidence；MCP schema会拒绝这些字段。改变recipe必须是用户明确创建的新v2任务，而不是给已有任务切换算法。原已受理无recipe任务维持旧三帧/原提示语/批次和账本身份。

C4任务缺检测manifest不能借其他修订补齐。部署脚本缺失、解码失败、授权或精确画布绑定失败都要如实报告。源码存在、工具返回任务ID或测试文件已编写，不等于运行成功、媒体验收或已经上线。

## C6 显式用户确认参考组（服务协议 v1）

仅在用户要创建一致性参考草稿时：先 `canvas_prepare_storyboard_consistency`，input 传当前 `nodeId/expectedRevisionId/shotIds`（1—10镜头）。返回当前修订全部**真实首帧**的 references、evidenceHash；这不是模型聚类或身份识别结果，不得声称识别到“同一个人”。

展示真实参考并取得用户对 appearance/scene 组的明确确认，再用现有 `canvas_build_storyboard_workflow`，保持原 requestId；`draft=true,mode=frames,audioMode=mute,includeComposition=false,videoConfig={}` 或显式合法视频配置，增加：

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
