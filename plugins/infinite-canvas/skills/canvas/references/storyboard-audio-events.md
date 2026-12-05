# 视频解析：本地声音事件候选（显式 recipe v5）

## 实际能力和限制

此模式调用管理员预置的本地 YAMNet，而不是用 ASR、节拍或音量猜声音类别。只展示说话、歌唱、音乐、静音四项模型输出与候选/未知；模型分数未校准，不是概率、准确率或识别成功证明。

- “人声类候选”仅表示说话或歌唱输出达候选门槛；不能判断身份、真人/合成、性别、年龄、语言或对白。
- 音乐类候选不等于背景音乐，静音类候选不等于物理绝对无声；冲突或未达门槛仍未知，不解释为“无人声/无音乐”。
- 不包含台词转写、说话人、节拍、音轨分离或自动剪辑，不与其他分析 recipe 混用。
- 当前源码与回归未运行，模型与独立运行环境未安装。目录存在不表示站点已配置可用；缺清单明确拒绝，不自动下载或降级。

## 正确调用

沿既有 `canvas_quote_storyboard_analysis` → 确认费用 → `canvas_parse_video_storyboard` → 原 taskId 查询流程。要求新 `plan.schemaVersion=2`、`dimensions.audio=true`，且选择视觉或动态分析。在 quote 顶层 `input.analysisRecipe` 传：

```json
{"schemaVersion":5,"visual":"pts-frames-v1","sound":"yamnet-local-events-v1"}
```

需要动态且对应维度已选时，可加 `motion:"farneback-sparse-v1"`。Quote 回填并冻结 **modelManifestSha256 + runtimeManifestSha256** 两项；Create/Parse 必须使用完整回包，不能手工补 hash、换运行时或复用另一报价。缺依赖拒绝，原请求未知只按原 requestId 和完整输入恢复。后续 estimate/analyze 不接收新的 recipe。

本地分类不调用付费供应商，同任务视觉/动态 AI 仍按完整报价确认；不能因本地分析免费就省略整次费用确认。旧 v1–v4 的任务、证据与批次不升级。

## 如何核对证据

- `analysisEvidence.audioEvents` 保存完整原观测窗口、四类原始分数、候选和 unknown；`shots[].audioEvents` 绑定当前不可变镜头修订。
- 每窗需要真实完整 975ms 支持，步长 480ms；短区间、未分类尾部和 PTS 缺口保持未知，不补零、不跨缺口拼接。
- 原片时间 = `rangeStartUs + 局部timeUs`，不要再加原始 PTS `originUs`。
- `windowIndexes` 仅表示与镜头相交，不能据此给镜头贴标签；只有 `containedWindowIndexes` 的完整支持窗可展示该镜头候选。
- 人工改边界不能剪短旧分类窗再沿用原标签；部分交集只作来源上下文，镜头对应部分仍未知。没有当前修订证据或边界尚未保存时，不借用旧标签。
- 模型/运行清单是实际部署方取得并核验的文件身份，不能使用示例 hash。未完成真实授权样片校准，禁止报告虚构质量分数。
