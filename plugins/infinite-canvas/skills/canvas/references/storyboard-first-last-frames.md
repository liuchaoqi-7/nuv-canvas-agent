# 分镜真实首尾帧 → 视频草稿

普通 MCP 通过 `canvas_storyboard` 处理任务。首尾帧准备需网页或已有可信来源证明。没有准备结果时在网页完成这一步，不能伪造尾帧或把普通一致性分组当作首尾帧凭据。

## 与原有模式的区别

- `canvas_storyboard(action="consistency")` 只处理它公开的参考一致性流程。
- 本模式：每个镜头只有两张真实边界图，使用 `first_last_frame`；与人工参考组互斥，不混入其他图片。
- 代表帧、分析采样中的最后一张、视频播放器当前画面都不等于镜头尾帧。由服务端按真实 PTS 的半开区间选取原件帧序号；单帧镜头拒绝，不借相邻镜头的图。

## 步骤

1. `canvas_get_state` 读取可编辑的分镜节点和当前修订。按用户需求选 1–10 个真实镜头，核对原件。
2. 在网页准备首尾帧，保留原任务、镜头、帧、媒体和修订身份。
3. 仅在已有可核对的准备结果时进入建图。缺少身份或镜头来源变更，应沿原任务重新核对。
4. 展示真实两帧和限制，让用户明确确认再建草稿。`supportedVideoModes` 只是协议候选，不证明其账户存在可用路线；未查看图片、恢复旧记录或用户要求“先看看”都不等于确认。
5. 用**另一枚固定 UUID**调用 `canvas_storyboard(action="build_workflow")`。业务字段放在 `input`，固定 `draft:true`、`mode:"frames"`、`audioMode:"mute"`、`includeComposition:false`，省略 `imageConfig`。`videoConfig:{}` 让服务选择账户可用首尾帧路线；显式配置则必须真实合法。增加：

   ```json
   {
     "schemaVersion": 2,
     "method": "confirmed-first-last-frames-v2",
     "preparationRequestId": "原准备回执的UUID",
     "evidenceHash": "原准备回执的完整hash",
     "confirmed": true,
     "videoMode": "first_last_frame"
   }
   ```

   上述对象放入 `input.consistencyRecipe`；`nodeId/expectedRevisionId/shotIds` 必须与准备证据匹配。不要发送非空 `groups`。费用账户使用用户当前明确选择，不因素材归属替用户切换钱包。
6. 重读画布，核对每镜头两个普通图片资源和一个视频草稿；输入顺序及边角色为首帧 `first_frame/1`、尾帧 `last_frame/2`。真实模型/固定路线须支持两图，合法视频时长须覆盖完整片段；不支持时明确拒绝，不能降级单首帧或缩短镜头。

## 恢复与生成边界

- 准备与建图分别保留各自原请求身份及完整 payload；未知建图用原键恢复。完成回执不代表当前组仍存在，已删除或撤销的产物不能重建。
- HTTP 的 `errorCode`（网页为 `Error.code`）或 MCP 错误的 `[错误码]` 前缀才是明确终态依据。`CANVAS_STORYBOARD_REQUEST_REJECTED` 表示原准备或尚未提交的建图已明确拒绝；`CANVAS_STORYBOARD_TAIL_EVIDENCE_RETIRED` 仅用于准备，表示该准备已确定终止，可能已提取的证据与原请求保留，未创建画布组，不能说成“从未采帧”。两者均停止恢复原请求，不自动分配替代键；只有用户明确要求重新准备，先保留旧回执再建立新请求。
- 超时、断连、数据库/媒体操作结果未知、暂不可用或暂时查不到回执仍是待确认，不能从错误文字推断终止。建图已进入提交准备后，冲突或未知继续恢复原命令；不能用仅适用于准备的 `TAIL_EVIDENCE_RETIRED` 错误码把建图标为“未提交”。
- 来源或修订改变后，旧证据只作原请求记录，不能修改 hash 后继续使用；只有旧请求确定终态后，用户明确准备新一批才分配新键。
- 只建草稿，不自动付费生成或合成。需要生成时另走当前工作流报价→说明费用上限→用户确认→同键执行。
- 尾帧证明在服务端准备回执和工作流绑定中；不要写入只支持首帧的旧 `storyboardOutput.frame`。ZIP/复制中的普通图片不自动继承跨画布准备证明。
