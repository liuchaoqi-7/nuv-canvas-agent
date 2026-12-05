# 创作剧本（P1，写入默认关闭）

源码版本：Canvas V17 / ZIP15 / creativeScript V1。工具目录存在不等于所连 App/Collab 已部署或允许新写入。遇到 `creative_script_disabled` 应说明服务端新格式尚未开放，不是登录失败，不要求重装或扩大权限。

## 与拉片区分

- 创作剧本回答“准备拍什么”，是 text/resource + operation=creative_script 的独立节点。
- 视频拉片描述真实原片及证据帧；不能给拉片补空来源或改名冒充剧本。
- P1 支持手动镜头、人物/场景/道具引用和确定性结构检查。没有自动生成整片、自动分支、自动剪辑或 AI 连续性评分。

## 安全顺序

1. `canvas_list → canvas_select → canvas_get_state`；只在用户要求时新建画布。
2. `canvas_create_creative_script` 传原 UUID、title（可选）和画布坐标 position。只建空剧本、不调用模型。保存返回 nodeId/script.revisionId。
3. 编辑前重读 get_state 的 creativeScript，或明确使用刚创建返回的可信修订。`canvas_edit_creative_script` 传 `id`、`expectedRevisionId`、稳定 `idempotencyKey` 与 `changes`。
4. 重读确认后 `canvas_check_creative_script` 使用同一精确 revisionId，只读返回 issues。warning 不等于已有媒体，检查通过也不代表视觉连续性、生成配置或费用获批。
5. 原请求未知时保留原键、原 revision 和原参数重放，不能先用新 revision 改写原请求。明确过期冲突后保留草案、重新读取并由用户确认新编辑，不自动覆盖协作者。

工具不依赖网页在线。网页首版编辑器仅在已启用协作回显的画布提供写入；旧 snapshot 画布保留只读与明确提示，远程权威命令仍沿原存储路径工作。完整批次可用 `canvas_apply_ops` 的 `edit_creative_script`；`canvas_get_editing_capabilities(operation=edit_creative_script)` 返回精确 schema。普通 `edit_text_content`、`update_node.content`、`configure_generation` 不得用于剧本；不能把剧本作为普通文本输入连到生成节点。

## 增加三个镜头

以下仅为参数形状；nodeId、revision 与 request UUID 必须替换为实际读取/本次新建值，不能照抄占位身份：

```json
{
  "id": "<nodeId>",
  "expectedRevisionId": "<script.revisionId>",
  "changes": [
    {"type":"set_brief","brief":"产品短片：展示使用场景、产品细节和结果。"},
    {"type":"put_asset","assetId":"product","asset":{"kind":"prop","name":"产品","description":"用户确认的产品外观说明","references":[]}},
    {"type":"put_shot","shotId":"opening","shot":{"description":"场景开场","durationUs":3000000,"assetIds":[]}},
    {"type":"put_shot","shotId":"detail","shot":{"description":"产品细节","durationUs":4000000,"assetIds":["product"]}},
    {"type":"put_shot","shotId":"closing","shot":{"description":"使用结果","durationUs":3000000,"assetIds":["product"]}}
  ]
}
```

- Shot 和资产 ID 是稳定身份，排序只用 `reorder_shots.shotIds`，不能拿行号当 ID。新增 Shot 自动追加。
- 拆分/合并一次提交 remove/put/reorder，新镜头用新 ID，`derivedFromShotIds` 记录旧 Shot；旧产物、原始媒体不删除或重写。
- 删除资产会留下明确的缺失引用，供用户修复，不悄悄把镜头 assetIds 清空。
- 媒体 references 的 `media` 必须来自当前已授权稳定原件，包含 mediaId/kind/contentHash/mimeType/bytes/revision 与真实尺寸/时长；可附 sourceNodeId/resultId。禁止编造媒体、以缩略图/URL/base64 代替。无媒体的文字资产仍能存草稿。
- 在当前画布插入“我的素材”后再绑定；跨空间复用现有授权克隆流程，不越权读取来源。
- 复制取得新节点 ID，内部 Shot/资产 ID 可保留；媒体仍冻结到原件，不能随来源节点以后切历史结果而漂移。
- 撤销沿用 `canvas_undo_edit` 原键及并发保护，不撤销收费，不提供永久逐次键入版本库。
- 返回 `replayed=true, unavailable=true` 表示原操作曾受理但当前节点已删除或不再公开可见；不泄漏封包、不新建替代。

## 从已保存视频分镜复制为独立创作剧本

`canvas_create_creative_script` 可选 `sourceStoryboard`：

```json
{
  "nodeId": "读取到的分镜资源节点ID",
  "expectedRevisionId": "刚读取到的不可变分镜修订ID",
  "shotIds": ["真实镜头ID"]
}
```

省略 `shotIds` 复制该修订全部镜头；省略整个 `sourceStoryboard` 仍新建空剧本。先读取来源，再使用同一个创建幂等键和明确位置提交，服务端冻结权威镜头、时长和首帧媒体。不是将分镜节点改类型，不改源修订，不生成媒体，不将首帧参考冒称人物聚类，也不会从静图猜对白。写后重读新的剧本节点和结构检查结果。

未保存的分镜调整必须先保存。来源修订不一致会拒绝新请求；已准备或完成的原请求沿原键恢复冻结内容，不重新追随来源的新修订。原产物后来删除时重放只返回原回执/不可用状态，不复活节点。仍受 V17 写入与真实媒体权限限制；MCP 和网页共用同一创建服务。新接口是否可用以实际部署的工具目录为准。
