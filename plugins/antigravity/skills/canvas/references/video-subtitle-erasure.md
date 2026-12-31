# 视频硬字幕擦除

使用 `canvas_video_subtitle_erasure`，同一请求保持画布、来源、位置、范围、钱包、模型和请求键不变。

## 先确认目标、来源与账户

1. `canvas_list` 定位后读 `canvas_get_state`，取得当前可见视频节点与真实媒体 ID。
2. 先查 `action="availability"`，确认此账号和来源允许的操作。不可用时不要改用普通视频编辑或自动重发。
3. **本版只支持平台 `platform_direct + personal` 标准价钱包，且不支持组织定价身份。** 团队画布不等于企业钱包；有团队画布权限也不代表可用组织账户付款。当前用户选择企业钱包时，说明限制并停止付款流程，不能暗中传 `personal`。即使显式选 personal，服务端仍可能因组织定价身份或代理租户拒绝。
4. 先恢复同一来源已有作业，再决定是否新建。`list` 最近20条不是全部历史；已知原 `requestId` 必须用 `get` 精确恢复。来源后来隐藏、masked、放入受保护封包或失去权限时停止读取，不复制、解包、换节点 ID 绕过当前权限。

旧 V2 字幕节点、菜单标识和预分配 taskId 都不构成本域已受理任务。网页菜单分流到独立面板后仍需重新明确参数、请求报价与确认；不得迁移旧配置或自动扣费。

## 操作与请求

| action | 参数与含义 |
|---|---|
| `availability` | `input` 带来源、模式和字幕模型，确认实际支持范围 |
| `list` | 按需传 `input.sourceNodeId`，查看最近 20 项 |
| `get` | 顶层原 `requestId` 或 `input.requestId`，获取指定任务 |
| `run` | 原件身份、处理模式等放入 `input`，按授权预算提供顶层 `maxCredits`，服务端先估价 |
| `cancel` | 对可取消任务使用原 `requestId`，按实际回执判断 |
### 可用性不是报价或授权

```json
{
  "canvasId": "<当前画布ID>",
  "action": "availability",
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

## 冻结参数与提交示例

以下为参数结构。第一次发送前保存真实的请求 UUID，坐标和模式以实际需求为准。涉及费用时沿用用户授权预算。

### 自动识别

```json
{
  "canvasId": "<当前画布ID>",
  "action": "run",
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

区域模式在 `input` 中改为 `mode="region"`，移除自动范围，提供以下参数。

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

## 提交、查询与恢复

`run` 集成报价与受理。不要把可用性检查当成付款授权。服务端报超预算时保留原参数和可见原因。超时或结果未知先 `get`，不能换请求键重复扣费。需要调整已冻结范围时属于新请求，按实际授权处理。

`list` 和 `get` 是状态读取，服务端负责交付。

| status | 含义与下一步 |
|---|---|
| `quoted` | 已估价，尚未完成交付。先读取同一请求，不要推断已经生成。 |
| `queued` | 服务端排队，不代表供应商已受理。继续 Get；只有 canCancel=true 且用户要求时取消。 |
| `submitting` / `unknown` | 可能已提交。**只读原请求，不能取消、换键、再次付费提交或宣称退款。** |
| `accepted` / `processing` | 后台查询原供应商任务；不新建请求。 |
| `provider_succeeded` | 供应商称完成，但输出原件尚未完整核验/保存，不称成功交付。 |
| `media_saved` | 原件已核验、导入并结算，等待权威画布确认；交付故障不再次扣费、不自动退款。 |
| `delivered` | deliveryConfirmed=true，已有原命令 checkpoint 回执。再读 canvas_get_state 确认当前 nodeId/媒体；节点后来删除不复活。 |
| `failed` | 查看 message、billingStatus、creditsRefunded；不自动创建替代任务。退款可能先抵扣支付追偿债务，不承诺全部回可用余额。 |
| `cancelled` | 原任务已按账本取消，不表示供应商已受理任务被撤回。新作业须另获用户意图和报价确认。 |
| `review_required` | 保留原任务、证据和资金记录，停止自动收费重试，交管理员核验；当前没有公开人工恢复/延期工具，不编造或直改库。 |

## 请求恢复

- MCP 的 `run` 会自动估价并按授权提交，不能用来获取免费报价。响应未知先用 `get` 查询原 `requestId`，再按需要用 `list` 核对。
- 只有查到明确的 `quoted`、原报价仍有效且已有授权覆盖时，才沿原 ID、原参数和费用上限恢复。`submitting`、`unknown`、`review_required` 均先查询进度，不能作为未受理依据。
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

运营排查保留请求 ID、当前状态和可公开的原因，不披露内部实现或账号凭据。
