# D1 视频字幕擦除：独立持久作业（schemaVersion 1）

用于用户明确要求自动识别擦除视频字幕，或按指定矩形与时间范围擦除字幕。使用独立 `canvas_video_subtitle_erasure_*` 工具，不是普通视频生成、免费本地处理或旧 `videoTool` 执行。共享SKILL.md已链接本专项说明。本文说明代码契约；仓库main/root接线完成不代表目标站点已经部署、配置正价或通过验收，仍须按实际工具目录与availability判断。

## 先确认目标、来源与账户

1. 沿用当前用户授权的站点连接；尚无有效选择凭证时，先 `canvas_list`，再对真实目标 `canvas_select`。调用 `canvas_get_state` 读取当前可见视频节点及已上传原件的稳定 `mediaId`。没有上传原件时走既有上传/放置流程，不把浏览器 Blob、预览 URL 或本地路径当作云端原件。
2. 确认下方六个专用工具真实可用。缺工具时停止并报告目标站点尚未提供该能力，不改用 `configure_video_tool`、`canvas_run_workflow` 或旧 `remove_subtitles_*` 配置试跑，不推断为插件损坏、权限不足或应重新安装。
3. **本版只支持平台 `platform_direct + personal` 标准价钱包，且不支持组织定价身份。** 团队画布不等于企业钱包；有团队画布权限也不代表可用组织账户付款。当前用户选择企业钱包时，说明限制并停止付款流程，不能暗中传 `personal`。即使显式选 personal，服务端仍可能因组织定价身份或代理租户拒绝。
4. 先恢复同一来源已有作业，再决定是否新建。`list` 最近20条不是全部历史；已知原 `requestId` 必须用 `get` 精确恢复。来源后来隐藏、masked、放入受保护封包或失去权限时停止读取，不复制、解包、换节点 ID 绕过当前权限。

旧 V2 字幕节点、菜单标识和预分配 taskId 都不构成本域已受理任务。网页菜单分流到独立面板后仍需重新明确参数、请求报价与确认；不得迁移旧配置或自动扣费。

## 六个工具与共同入参

**所有工具均传 `{ "selectionToken": "<当前画布凭证>", "input": {...} }`。** 不把 canvasId、requestId 平铺到顶层，不另传 idempotencyKey；本域业务身份是 `input.requestId`。凭证过期后重新选择同一画布，保持原 requestId 和业务参数，不保存或展示 selectionToken。

| 工具 | input / 行为 | scope |
|---|---|---|
| `canvas_video_subtitle_erasure_availability` | `sourceNodeId, billingAccount, mode, subtitleModel`；只读可用性 | read |
| `canvas_video_subtitle_erasure_quote` | 下方完整冻结参数；保存十分钟免费报价，不调用供应商、不扣款 | write + run |
| `canvas_video_subtitle_erasure_create` | 原 `requestId, quoteId, inputHash, maximumCredits`，加 `schemaVersion:1, billingAccount:"personal"`；仅在用户明确确认后排队 | write + run |
| `canvas_video_subtitle_erasure_get` | `{requestId}`；只读原账本，不投影、不调用供应商 | read |
| `canvas_video_subtitle_erasure_list` | `{sourceNodeId}`；当前创建者在当前画布/可见来源最新20条 `{items,limit:20}` | read |
| `canvas_video_subtitle_erasure_cancel` | `{requestId}`；只取消尚未持久提交供应商的作业 | write + run |

### 可用性不是报价或授权

```json
{
  "selectionToken": "<本次选择凭证>",
  "input": {
    "sourceNodeId": "<当前可见视频节点ID>",
    "billingAccount": "personal",
    "mode": "auto",
    "subtitleModel": "standard"
  }
}
```

返回 `schemaVersion, available, billingAccount, supportedBillingAccounts:["personal"], reasonCode?, message?`。`available=true` 仅表示可请求报价，不证明 worker 健康、任务已受理或用户同意付款。`available=false` 展示原原因：

- `SUBTITLE_ERASURE_BILLING_UNSUPPORTED`：账户不支持；不切换钱包。
- `SUBTITLE_ERASURE_ADMISSION_DISABLED`：新作业未开放；仍可恢复已有作业。
- `SUBTITLE_ERASURE_PROVIDER_DISABLED`：供应商新提交未配置/关闭；不代开开关。
- `SUBTITLE_ERASURE_PRICE_UNAVAILABLE`：当前模式、模型、原视频尺寸无有效正价；**不可报价，不显示0积分**。

MCP 的 billingAccount 枚举只接受 personal；不要用非法 organization 值探测 Schema。账户不支持时直接说明，最终资格以服务端判定为准。

## 冻结参数与报价示例

以下均为结构示意，尖括号须替换为真实读取值；坐标、时间、位置不能直接当作用户选择。生成一个稳定 UUID 用于同一次 Quote/Create/Get/Cancel，保留原输入。服务端冻结原件、哈希、文档基线与价格修订；调用方不提供 URL、COS key、供应商 TaskId、私有 walletId 或自算来源哈希。

### 自动识别

```json
{
  "selectionToken": "<本次选择凭证>",
  "input": {
    "schemaVersion": 1,
    "regionVersion": 1,
    "billingAccount": "personal",
    "requestId": "<本次稳定UUID>",
    "sourceNodeId": "<当前可见视频节点ID>",
    "sourceMediaId": "<当前已上传原件mediaId>",
    "mode": "auto",
    "subtitleModel": "standard",
    "autoScope": "provider_default",
    "position": {"x": 1200, "y": 400}
  }
}
```

- `subtitleModel` 只可为 `standard | area`，不要臆造效果、速度或价格差异；使用用户选择及服务端实际报价。
- `autoScope=provider_default` 表示用户明确接受供应商默认检测范围，**不是全屏检测承诺**，不附 autoAreas。
- 用户明确指定检测范围时用 `autoScope=areas`，同时提供非空 `autoAreas:[{left,top,right,bottom}]`；不附 customAreas。
- 自动区域每个坐标必须显式提供，范围 `[0,1]`，且 right>left、bottom>top。坐标为原画面归一化比例，不是百分数整数、屏幕像素或 PNG mask。
- `position` 是独立结果节点左上角画布世界坐标，必须有限且在 ±10000000 内；根据已读布局避让，默认放在来源组外，不自动入组。

### 指定区域与时间

在完整 Quote input 中将 mode 改为 region，移除 autoScope/autoAreas，并加入：

```json
{
  "mode": "region",
  "customAreas": [
    {
      "beginMs": 1000,
      "endMs": 4000,
      "areas": [{"left": 0.1, "top": 0.7, "right": 0.9, "bottom": 0.95}]
    }
  ]
}
```

这是用户明确选择源视频第1–4秒、指定矩形时的示意，不是默认范围。支持多组时间和每组多个矩形。时间为整数毫秒，`0 ≤ beginMs < endMs ≤ 完整原件时长`；不能省略时间或自动推断全片。指定区域的四个坐标都必须显式提供且在 `[0,1)`，0合法，1不合法，仍需 right>left、bottom>top。不要为通过校验静默缩小用户区域，先解释限制并确认合法范围。

## 展示真实费用，再提交一次

Quote 返回 JobView：使用 `status=quoted`、`quoteReady=true`、未过期的 `quote`；它们仍不能替代 Create 的重新校验。

必须向用户同时展示：明确的个人付款账户、冻结模式/模型/范围、完整源视频向上取整秒数 `quantity`、`unitCredits`、`quote.priceRevision`、**完整 `quote.maximumCredits`** 和 `quote.expiresAt`。

- 本域是版本化平台零售价，不是腾讯官方供应商价。没有有效正价就停止，不填0、不用测试夹具价格。
- `quantityUnit=source_started_second_v1`，数量为 `ceil(完整源durationMs/1000)`；**region也按完整源视频计价，不按选区时间打折**。总额由服务端按钱包规则向上取两位小数；不要自行重算后替换返回金额。
- 报价冻结10分钟；首次供应商提交前仍检查到期。原键不自动续价。未提交且过期时先读取原状态，必要时取消原作业，再由用户明确发起新报价，不能把这条路径用于 unknown/已受理任务。
- 只有用户明确批准该账户及完整费用上限后，调用 Create：

```json
{
  "selectionToken": "<当前同一画布凭证>",
  "input": {
    "schemaVersion": 1,
    "billingAccount": "personal",
    "requestId": "<原报价requestId>",
    "quoteId": "<原quote.id>",
    "inputHash": "<原quote.inputHash>",
    "maximumCredits": "<原quote.maximumCredits正价字符串>"
  }
}
```

Create 只入队；真正钱包预扣与 worker 首次 submitting Claim 在同一事务。Create 返回成功、预分配 nodeId、浏览器 journal 和进度都不是供应商受理或画布交付证明。

## 读取状态与失败恢复

服务端持久账本是事实来源；关闭网页、停止本地轮询、刷新和换设备不取消作业。Get/List 是只读，真实推进和交付由服务端 worker 完成，不要求网页在线。

| status | 含义与下一步 |
|---|---|
| `quoted` | 免费冻结报价。仅符合 quoteReady/有效期/账户并获费用确认时 Create；取消以 canCancel 为准。 |
| `queued` | 服务端排队，不代表供应商已受理。继续 Get；只有 canCancel=true 且用户要求时取消。 |
| `submitting` / `unknown` | 可能已提交。**只读原请求，不能取消、换键、再次付费提交或宣称退款。** |
| `accepted` / `processing` | 后台查询原供应商任务；不新建请求。 |
| `provider_succeeded` | 供应商称完成，但输出原件尚未完整核验/保存，不称成功交付。 |
| `media_saved` | 原件已核验、导入并结算，等待权威画布确认；交付故障不再次扣费、不自动退款。 |
| `delivered` | deliveryConfirmed=true，已有原命令 checkpoint 回执。再读 canvas_get_state 确认当前 nodeId/媒体；节点后来删除不复活。 |
| `failed` | 查看 message、billingStatus、creditsRefunded；不自动创建替代任务。退款可能先抵扣支付追偿债务，不承诺全部回可用余额。 |
| `cancelled` | 原任务已按账本取消，不表示供应商已受理任务被撤回。新作业须另获用户意图和报价确认。 |
| `review_required` | 保留原任务、证据和资金记录，停止自动收费重试，交管理员核验；当前没有公开人工恢复/延期工具，不编造或直改库。 |

恢复决策：

- Quote 响应未知：先 Get 原 requestId；需要恢复免费 Quote 时只用相同 UUID 和完整原参数，不生成替代报价身份。
- Create 响应未知：只 Get/List。仅当精确 Get 仍明确 quoted、原报价有效且用户确认重试时，才可用完全相同确认重放；不能盲目重发。submitting/unknown/review_required 不进入这个分支。
- List没有该项、404、超时、5xx、读取权限变化都不能证明未受理；核对站点/画布/账号及原 requestId，保留已确认请求身份，不能清掉后换键付款。
- Cancel 只适用于 quoted/queued 且尚无首次持久 submitting；读取的 canCancel 可能随后变化，以取消响应和精确 Get 为准。取消结果未知仍读取同请求，不声称供应商撤回。
- 原件传输失败不是原件损坏或供应商未受理。SDK SessionId有限去重期不是本域永久账本替代；Agent不手动 ProcessMedia 重试或改供应商 TaskId。
- 原 source/权限变化导致交付拒绝时保留 media_saved，不能绕过原子来源 guard。历史 delivered 回执不授权恢复后来删除的节点。

最终只报告真实状态、金额、退款事实及已确认产物；ffprobe/完整解码校验不证明视觉上所有字幕已消失，不作此承诺。

## 当前能力边界与停止条件

- `review_required` 尚无公开管理员人工核验/延期恢复API或网页入口；报告需要人工核对，不声称后台会自动继续，也不把底层SDK方法当作MCP工具。
- 原来源真正删除或发生基线变化时，首次交付恢复语义尚未扩展；已有media_saved保留原件与账本，不另建来源/输出绕过guard。已存在交付回执的原键重放不恢复后来删除的产物。
- 企业钱包、组织定价和代理批发不在本版范围；通用AI历史、佣金/经营统计尚未接入该独立作业域。不能把List作业账本等同于已接通这些全站业务。
- 管理员正价追加HTTP入口已接，但价格管理网页尚未交付；没有改价MCP工具。本教程不授权配置价格或开启供应商，报价不可用时展示准确原因。
- 完整解码不是视觉OCR验收；自动判定“全部字幕已消失”尚未实现。镜像、实际供应商/COS、资金和跨设备恢复的运行验收仍待授权，不能用文档/测试文件存在替代结果。

需要运营核对时，只报告原requestId、公开状态/错误码、报价修订、金额及已公开的输出ID等必要信息；不附selectionToken、供应商凭据、签名URL或私有响应。保留原身份，不为获得新结果重复发起付费任务。
