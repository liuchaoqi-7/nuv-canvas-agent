# Astra Studio 代码视频与交互网页（`canvas_web_artifacts`）

用单文件 HTML / Three.js / Canvas2D 在画布上创作 3D 产品拆解片、动态数据可视化、MG 动态文字视频或可分享 3D 交互落地页（零视频模型费用）。

## 工具操作

- `action="list"` 返回 `artifacts[]`。后续把作品的 `id` 作为 `artifactId`，用 `currentRevisionId` 核对当前版本。
- `action="get"`：按 `artifactId` 或 `nodeId` 读取完整 HTML 源码与版本列表（改单镜头前先读源码）。
- `action="create"`：创建新作品并自动绑定画布节点，可传 `sourceNodeIds` 从分镜文本节点自动连线。
- `action="update"`：仅针对单个指定作品追加不可变新修订（v2/v3…），不影响其他镜头节点。
- `action="select_revision"`：将作品切换回历史指定 `revisionId`。
- `action="share"` / `action="revoke_share"`：为交互网页生成公开只读分享链接（返回 `shareUrl`）或立即撤销分享。

## 编写规范

1. **禁止海外 CDN 或外部图片 URL**；Three.js 直接使用 `import * as THREE from 'three'`。
2. **`mode="video_scene"`（确定性代码视频）**：必须在 `window.__ASTRA_STAGE__` 暴露 `renderAt(tMs)` 并将全部文字/HUD 合成到单一输出 `<canvas>`，单文件控制在 8–45 KB。
3. **`mode="interactive_page"`（交互网页）**：支持鼠标准确交互、可点击节点「分享」生成公开链接。
4. 导出 MP4 由用户在节点上点击「本地导出 MP4」经浏览器本地 GPU 免费逐帧完成，不要声称服务端已完成 MP4 导出。
5. 需要高级动效模板时，先用 `canvas_skills(action="search", query="astra")` 查目录，再用目录里的 `id` 和 `version` 调 `canvas_skills(action="read", id=…, version=…)` 读取正文。
