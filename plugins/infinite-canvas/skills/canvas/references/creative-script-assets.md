# 剧本与素材库双向复用（D5 / 请求 v1）

本入口复用现有个人/团队素材库和云媒体，不创建主体表，不生成媒体，不扣积分。Workspace 是素材空间，不是计费账户。部署须注册 `RegisterCanvasAgentCreativeScriptAssetTools` 后才有以下工具，未注册时不得宣称已开放。

## 剧本参考 → 素材库

1. `canvas_get_state` 读取公开剧本节点的 `creativeScript.revisionId`、`assetsById` 和目标资产当前 `references`。不能指定封包内隐藏节点，不能遍历或导出节点全量结果历史。
2. `canvas_list_assets` 按明确 `scope` / `workspaceId` 读取真实素材库、权限和文件夹。团队只读 viewer 不能保存；个人/团队不可混用 ID。
3. `canvas_save_creative_script_assets` 传 `selectionToken/nodeId/schemaVersion=1/idempotencyKey/expectedRevisionId/scriptAssetId/mediaIds/subject`，可选 `scope/workspaceId/folderId/title/note`。
4. `subject=character/product/scene` 分别映射标签 `主体·人物/主体·产品/主体·场景`；剧本类型必须为 `character/prop/scene`。道具仅在用户明确选产品用途时使用产品标签，不自动推断。
5. 返回 `assetIds/revision/replayed` 后重读同一素材库确认。每个选中原件独立保存，不修改来源剧本。素材标题和说明超出既有库限制时明确提示，不截断剧本正文。

## 素材库 → 剧本

1. 从 `canvas_list_assets` 取真实库项 ID 与库 `revision`，仅选择有稳定原件的图片/视频/音频；旧 URL、浏览器 Blob 和纯文本不是本入口的可绑定原件。
2. 重读目标剧本修订；`canvas_bind_creative_script_asset` 传 `selectionToken/nodeId/schemaVersion=1/idempotencyKey/expectedRevisionId/expectedLibraryRevision/libraryAssetId/subject` 和库空间。
3. `mode=new` 由服务端生成稳定剧本资产 ID，不能传 `scriptAssetId`。`mode=append` 必填已有 `scriptAssetId`，保留全部已有参考且不超过 12 个；类型必须匹配用途。可选真实 `shotIds` 在同次原子编辑内关联，不删除既有镜头资产。
4. 服务端冻结库原件与剧本变更，克隆到目标画布后由现有 `edit_creative_script` 原子提交；不创建额外画布媒体节点、不接受客户端传完整媒体属性或脚本快照。
5. 返回 `schemaVersion/nodeId/scriptAssetId/editIdempotencyKey/replayed` 后 `canvas_get_state` 重读。回执不代表媒体生成或视觉效果验收。媒体克隆和绑定结果可以跨网页关闭恢复。

## 幂等与失败

- 结果未知：原工具、原键、全部原参数重试；选择 token 续签不改变原身份。不能先刷新参数再复用旧键，也不能换键重复创建。
- 服务端 action 的来源冻结、克隆与 media holds 保留 claim fencing；库写入/文件夹归档沿现有事务，剧本编辑沿 Collab 原子修订与回执。
- 原绑定已确认后，之后的改名、修订、删除不被重放覆盖或复活。明确并发冲突须让用户核对新修订后重新确认，不得自动把旧意图强写到新版本。
- 网页与 MCP 分别在真实认证 namespace 内幂等；不能把网页请求键当作 MCP 中的同一受理回执来恢复。


## 站内 Agent 的同一业务链

当站内工具目录提供 `canvas_get_creative_script_asset_context` 时，先读取真实剧本/素材库基线；分页须携带同一 contentHash，不拼接不同版本。保存/绑定仍使用本文两项业务工具，由站内系统按原 turn/tool-call 产生幂等键，不允许模型编造 key 或钱包字段。

这两项写入始终单独审批，即使通用“执行前确认”关闭也不例外。审批应完整列出个人/团队来源与目标、文件夹、剧本/库版本、受影响 before/after、差异和“新增引用仍是来源原件、确认后才克隆”的说明。页面不使用模型参数或旧缓存补造计划，缺少匹配本轮调用的权威冻结计划时禁止批准；用户可以拒绝或调整后重新规划。批准仍走原审批接口，不从网页另发保存/绑定请求。

素材复用不运行媒体生成、不改变计费账户；Agent 对话仍按原预算计费，不能承诺整轮免费。代码已接主服务注入和网页审批显示，但回归、真实跨服务和浏览器验收尚未执行。
