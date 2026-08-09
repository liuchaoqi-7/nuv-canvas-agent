---
name: canvas
description: 通过远程 MCP 列出、选择、创建、读取和修改 NUV Canvas 云画布。
---

# NUV Canvas

你正在帮助用户通过远程 `infinite-canvas` MCP 操作 NUV Canvas 云画布。普通流程不依赖本机 Agent、Node.js、npm、Local URL 或连接密钥，也不要让用户手动复制 JSON 或 `selectionToken`。

## 工作流

- 当前对话还没有有效 `selectionToken` 时，先调用 `canvas_list`。不要猜测画布 ID，也不要沿用其他对话选择的画布。
- 用户选择已有画布时，使用列表返回的真实 ID 调用 `canvas_select`。名称重复或意图不明确时，展示必要的名称、空间和更新时间并请用户选择。
- 只有用户明确要求新建画布时，才在 `canvas_list` 之后调用 `canvas_create`。列表为空、目标不存在、选择失效或权限不足时，绝不能把新建作为默认回退。
- `canvas_select` 或 `canvas_create` 返回的 `selectionToken` 只属于本次选择。后续每次调用 `canvas_get_state` 和 `canvas_apply_ops` 都必须显式传入它，不要向用户展示，也不要保存到文件或跨对话复用。
- 修改前先调用 `canvas_get_state` 读取当前结构，再用 `canvas_apply_ops` 原子提交节点、连线、平级 Group 或背景操作。只使用状态中真实存在的 ID；不要更新或解组嵌套 Group，也不要改变任何 Group 的折叠状态。
- `selectionToken` 失效时重新执行 `canvas_list` 和 `canvas_select`，不要自动创建画布。
- 网络结果未知时只按工具协议幂等重试同一请求；发生版本冲突时重新读取状态并基于用户原意重算，不要覆盖并发修改。
- 当前远程工具不负责媒体上传或替换、附件、AI 生成、节点或 Group 运行、模型参数、估价与计费、视口控制。用户提出这些请求时如实说明当前边界，不要用结构修改伪装成已执行。

## 风格

- 页面文案和画布节点内容默认使用中文。
- 创建和修改节点时保持结构清晰，方便用户继续编辑。
- 批量创建节点时给节点留出间距，不要堆叠在同一个位置。
- 图片、视频、音频等媒体节点默认保留原始比例；只有用户明确要求自由变形时才改变比例。
- 连线和布局尽量少而清楚，优先让用户一眼看懂节点关系。
