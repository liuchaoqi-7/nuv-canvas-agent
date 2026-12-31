# 剧本与素材库双向复用（D5 / 请求 v1）

剧本和素材库复用现有个人或团队素材与云媒体。保存和绑定不调用生成模型，不改变付款账户。远程入口为 `canvas_creative_script` 的 `save_assets` 与 `bind_asset`。

## 剧本参考 → 素材库

1. `canvas_get_state` 读取公开剧本节点的 `creativeScript.revisionId`、`assetsById` 和目标资产当前 `references`。不能指定封包内隐藏节点，不能遍历或导出节点全量结果历史。
2. `canvas_assets(action="list")` 按明确 `scope` / `workspaceId` 读取真实素材库、权限和文件夹。团队只读 viewer 不能保存；个人/团队不可混用 ID。
3. `canvas_creative_script(action="save_assets")` 顶层传 `canvasId`、`nodeId`、`idempotencyKey`。`input` 放 `schemaVersion=1`、`expectedRevisionId`、`scriptAssetId`、`mediaIds`、`subject`，可选 `scope/workspaceId/folderId/title/note`。
4. `subject=character/product/scene` 分别映射标签 `主体·人物/主体·产品/主体·场景`；剧本类型必须为 `character/prop/scene`。道具仅在用户明确选产品用途时使用产品标签，不自动推断。
5. 返回 `assetIds/revision/replayed` 后重读同一素材库确认。每个选中原件独立保存，不修改来源剧本。素材标题和说明超出既有库限制时明确提示，不截断剧本正文。

## 素材库 → 剧本

1. 从 `canvas_assets(action="list")` 取真实库项 ID 与库 `revision`，仅选择有稳定原件的图片/视频/音频；旧 URL、浏览器 Blob 和纯文本不是本入口的可绑定原件。
2. 重读目标剧本，`canvas_creative_script(action="bind_asset")` 顶层传 `canvasId`、`nodeId`、`idempotencyKey`。`input` 放 `schemaVersion=1`、`expectedRevisionId`、`expectedLibraryRevision`、`libraryAssetId`、`subject` 和库空间。
3. `mode=new` 由服务端生成稳定剧本资产 ID，不能传 `scriptAssetId`。`mode=append` 必填已有 `scriptAssetId`，保留全部已有参考且不超过 12 个；类型必须匹配用途。可选真实 `shotIds` 在同次原子编辑内关联，不删除既有镜头资产。
4. 服务端冻结库原件与剧本变更，克隆到目标画布后由现有 `edit_creative_script` 原子提交；不创建额外画布媒体节点、不接受客户端传完整媒体属性或脚本快照。
5. 返回 `schemaVersion/nodeId/scriptAssetId/editIdempotencyKey/replayed` 后 `canvas_get_state` 重读。回执不代表媒体生成或视觉效果验收。媒体克隆和绑定结果可以跨网页关闭恢复。

## 幂等与失败

- 结果未知：原工具、原键、全部原参数重试；选择 token 续签不改变原身份。不能先刷新参数再复用旧键，也不能换键重复创建。
- 服务端 action 的来源冻结、克隆与 media holds 保留 claim fencing；库写入/文件夹归档沿现有事务，剧本编辑沿 Collab 原子修订与回执。
- 原绑定已确认后，之后的改名、修订、删除不被重放覆盖或复活。明确并发冲突须让用户核对新修订后重新确认，不得自动把旧意图强写到新版本。
- 网页与 MCP 分别在真实认证 namespace 内幂等；不能把网页请求键当作 MCP 中的同一受理回执来恢复。

## 站内助手和远程客户端

远程客户端用 `canvas_get_state` 读目标剧本，用 `canvas_assets(action="list")` 读取素材库和当前修订。素材库这个动作没有分页参数。

在站内助手中，这两种写入沿用现有的独立审批。网页会展示原始来源、目标、版本和变更范围。远程客户端按用户明确的保存或绑定要求提交，按真实回执核对目标，不模拟网页审批。

素材复用本身不扣生成积分。委派站内助手时，对话仍按原预算计费。
