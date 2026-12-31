# 模板出图运营

当用户要维护网站模板出图、品类映射或发布版本时，先使用当前连接实际存在的 `studio_get_capabilities` 和 `studio_get_config`。这项能力给网站运营方设计模板，不是普通前台用户生成图片。不要把 `canvas_templates(action="list")` 的普通画布模板库当成模板出图配置。

运营凭证连接对应站点的运营入口后只提供 `studio_*`；没有 `canvas_list` 是正常的受限工具集，不据此要求重装插件。普通 OAuth 管理员也可使用 `studio_*`，仍检查当前站点、管理员身份和画布资源授权。缺少某项 scope 说明该操作未授权，不代表接口不存在；已创建的旧凭证不会自动增加发布/工作流权限。

## 操作顺序

1. `studio_get_capabilities → studio_get_config → studio_list_workflows`。已有明确目标时选择它，新建/复制仅按用户指令调用 `studio_create_workflow`。
2. `studio_select_workflow → studio_get_workflow`，在当前返回的 ID 和基线上设计节点、提示词与连接。`studio_edit_workflow.ops` 复用本技能的画布原子操作；模型和路线通过 `studio_list_models` 查询，不自己写另一套模型配置。品类实际可用尺寸用 `studio_get_formats` 读取 `formatsByCategory`，可传 `categoryId` 限定；省略 `content` 查当前草稿，传完整草稿可预览未保存修改，不调用付费模型，不臆造固定清晰度列表。
3. 已有素材用 `studio_list_media → studio_get_media` 查找并读取真实预览；新原件使用 `studio_media_upload_prepare/parts/complete/status/abort`，文件分片直传签名PUT地址；需要在图上使用时 `studio_media_place`。AI 计算摘要并保存返回元数据，不让运营人员填写 SHA-256、UUID 或 JSON；签名 URL 只用于本次上传/预览。
4. 写后 `studio_get_workflow` 重读，确认真实保存。`studio_resolve_workflow` 固定品类前端输入和成片节点映射，并取得不可变来源。内部节点名称、数量和布局由运营方设计；不把原始隐藏提示词交付前台用户。
5. 把返回 `master` 和品类 `masterId` 合并到最新完整 `draft.content`；用返回的revision和固定requestKey调用 `studio_save_draft`，再按需求 `studio_validate → studio_publish → studio_get_config`。不要编辑配置中的snapshot来绕过真实来源登记。
6. 恢复发布使用 `studio_restore` 指定已有发布ID，恢复后重读确认。已有用户任务和已发布内容保持不可变，不修改历史计费。

可选效果验证使用 `studio_quote_test → 用户确认真实预算 → studio_start_test → studio_get_test`。只有用户要求才执行；禁止把付费试跑、人工评审、必填说明或再次网页确认变成发布前置。权限已授予发布时直接沿共享业务服务发布，不把最后一步强制交回网页。

单节点、选区、整组或下游调试使用 `studio_quote_workflow → 用户确认本次预算 → studio_run_workflow → studio_get_workflow_run`，范围分别为 `scopeKind: node/selection/group/downstream`。报价仅预览冻结计划与费用，不代表已出图。quote/run共用原 `idempotencyKey` 和签名 `quoteToken`，结果落在运营工作流；无需先发布或打开网页。控制使用 `studio_control_workflow_run`，携带刚查询的原 `runId/status/updatedAt`，`pause/resume/stop` 只按既有调度改变后续执行，停止不撤销已确认任务或计费。已失败整组仅用 `studio_quote_failed_workflow_retry → studio_run_failed_workflow_retry`，固定 `schemaVersion: 1` 与原 `parentRunId`，成功分支不重跑，冲突不得改为全组fresh。以上统一要求 `test` 权限；不能以调试权限进行通用节点编辑或自动发布。

运营预设文案写在 `styles/tones/actions[].prompt`。对应 `master.textInputMode` 明确设为 `preset_text_v1` 时，`prompt` 优先、旧 `textId` 回退：T02为风格说明与光线覆盖，T03为动作说明，T01保留用户补充。模特 `presets` 不使用prompt。空模式保持旧交付组合和旧TextID行为，不批量重解释历史来源；公共前台配置不应包含这些内部prompt。

## 原请求恢复

- 配置保存/发布用 `expectedRevision + requestKey`；节点编辑用原 `idempotencyKey`。网络未知保留原键与完整参数，先读回结果；不要自动换键再次提交。
- 配置冲突先重读并保留别人改动，取得新意图后才新请求；关联编辑放在同一批，失败整批不落盘。
- `selectionToken` 属于本次站点、账号、凭证和画布；过期重新选择，不打开浏览器抢编辑权。
- `copy_group/copy_selection` 的既有冻结复制回执可沿原键恢复，来源令牌过期或来源后来删除不会触发重新读取。首次复制仍需有效来源令牌和运营工作区权限，目标始终检查当前权限；不得改参数冒充原请求。
- 运营工具只能访问运营工作区；不能改用签发人的普通私有画布ID扩大范围，不能创建个人副本来规避权限。
- 缺少 `studio_*` 时核对该站点实际部署及能力列表；插件更新不部署后端，也不代表真实付费效果已验收。

HTTP 客户端可读取同站 `/api/backend/template-studio-ops/capabilities` 与 `/openapi.json`，再调用 `/operations/<studio_工具名>`；与 MCP 共用参数 Schema、权限及业务服务。不要臆造 REST 接口或直接编辑数据库。
