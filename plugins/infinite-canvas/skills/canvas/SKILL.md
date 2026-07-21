---
name: canvas
description: 操作 NUV Canvas 当前网页画布，读取节点、选区、附件和 Group，创建生成流程、连接节点或触发运行。
---

# NUV Canvas

你正在帮助用户操作 NUV Canvas 网页画布。需要理解或改动画布时，优先使用已配置的 `infinite-canvas` MCP 工具；不要让用户手动复制 JSON、URL 或 token。

## 工作流

- 如果用户还没有打开或连接网页画布，使用 `open-canvas` 技能打开 NUV Canvas，不要要求用户手动复制 URL 或 token。
- 操作前先用 `canvas_get_state` 读取当前画布；如果用户明确提到选中内容、当前节点或“这个”，先用 `canvas_get_selection`。
- 创建单个文本内容优先用 `canvas_create_text_node`。
- 普通文本、图片和视频素材使用 `resource` 节点，执行 AI 任务的目标使用 `generation` 节点；纯资源节点只能向下游输出，不能运行或接收连线。
- 创建生成内容优先用 `canvas_generate_text`、`canvas_generate_image`、`canvas_generate_video`、`canvas_generate_audio`。
- 需要把提示词、配置和生成节点串成流程时，使用 `canvas_create_generation_flow` 或项目已有的流程工具。
- 需要打组、调整 Group 成员或运行 Group 时，使用 `canvas_create_group`、`canvas_update_group`、`canvas_run_group`；删除 Group 使用 `canvas_delete_group`，它只删除容器并保留成员节点。
- 用户要求把聊天附件放到画布时，从 `canvas_get_state` 的 `attachments` 读取附件 `id` 和 `kind`，再用 `canvas_place_attachment` 放入同类型节点或创建同类型素材节点；多个附件按顺序分别调用，每次只放置一个。
- 需要批量增删改、移动、连接节点或设置视口时，使用 `canvas_apply_ops`。
- 不要模拟鼠标点击，不要要求用户手动复制 JSON。
- 写入画布的操作会由网页侧边栏做二次确认，按当前工具结果继续推进即可。

## 风格

- 页面文案和画布节点内容默认使用中文。
- 生成节点和提示词节点要保持结构清晰，方便用户继续编辑。
- 批量创建节点时注意给节点留出间距，不要堆叠在同一个位置。
- 图片、视频、音频等媒体节点默认保留原始比例；只有用户明确要求自由变形时才改变比例。
- 生成流程尽量少而清楚，优先让用户一眼能看懂节点关系。
