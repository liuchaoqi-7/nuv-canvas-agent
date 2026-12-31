# 创作、费用与委派

## 先核对当前连接

- `canvas_doctor` 检查 OAuth 授权和站点能力。已确定目标时传 `canvasId` 看画布权限。工具注册、模型可用、账号有权限与实际运行成功要分别判断。
- `canvas_skills(action="search")` 按 `query`、`page`、`pageSize` 查询目录。用 `action="read"` 和目录里的准确 `id`、`version` 读取。只读技能不会发起创作。遇到不可读的保护内容，保留权限，不尝试还原配方。
- 图片、音频、视频先用 `canvas_list_models` 筛选，复杂参数按选择器读完整规格。依据输入类型、时长、比例、参考位和当前站点路线，保留用户明确的质量及内容要求。素材先在当前画布或素材库查实际身份。
- 估算单节点用 `canvas_quote(target="node")`，估算工作流用 `target="workflow"`。预算上限以十进制字符串传入执行工具的 `maxCredits`。单节点与工作流的估价和执行均使用相同 `idempotencyKey` 并核对钱包、参数。新操作使用独立键，恢复保持原键。

## 使用站内助手

用户要访问站内助手时调用 `canvas_assistant`，而已能用公开工具完成的简单画布操作可直接执行。不要在两个入口重复提交同一付费意图。

| action | 关键字段与结果 |
|---|---|
| `run` | 传 `canvasId`、`instruction`、`mode`、实际文本模型 `model`、可选 `modelRoute` 和 `reasoning`、已授权的 `maxCredits`、`billingAccount` 与固定 `idempotencyKey`。`chat` 只对话，`agent` 可执行工具 |
| `status` | 传 `turnId`，按服务端序号用 `afterSequence` 续读。核对每次工具的实际回执、写入和产物，不能把一轮对话结束当作生成成功 |
| `approve` | 仅针对仍待审批且已获用户授权的 `toolId` 和对应 `turnId`，`decision` 为 `approve` 或 `reject`。需要媒体费用确认时按冻结的钱包和报价传 `confirmedMaxCredits`，文本预算与媒体授权分开 |
| `steer` | 给同一轮追加 `text`，沿用 `turnId` 和本次追加的独立 `idempotencyKey`。已受理的操作按原参数完成 |
| `stop` | 按用户要求停止原轮次，另查已受理的媒体任务。停止对话不自动撤回供应商请求、已交付产物或费用 |

## 如何报告状态

- 原请求已受理就等待或查询。`queued`、`running`、暂停、超时、已停止仍在交付、部分成功与完全交付分别报告。
- `canvas_control_run(action="get")` 查看运行现状。`canvas_wait_run(kind="workflow")` 关注 `terminal`、`settled`、`succeeded` 和可见交付。单次等待超时继续原任务，`settled=false` 时不能说结果都已到齐。
- 创作应用使用 `kind="creative_app"`，沿用原 `taskId` 和 `waitArgs`。纯查询必须指定 `projectToCanvas=false`，不要在重连时把已关的投放重新开启。
- 只报告已经核验的可见结果。画布已变化时保留新编辑，对照本轮真实回执，不给用户制造重复确认。
