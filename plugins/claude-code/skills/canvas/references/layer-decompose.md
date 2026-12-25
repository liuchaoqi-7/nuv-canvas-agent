# AI 图层拆分（`canvas_decompose_image_layers`）

将画布图片拆分为多层带 Alpha 透明通道的 PNG，并自动在画布创建图层节点与分组排版。

## 计费模式与模型选择

- 先用 `canvas_list_models({capability: "image"})` 查找 `purpose="image_layer_decompose"` 的模型，注意 `quickSpec.layerBillingMode`：
  - **`per_call`（如 Nano Banana 3 图层拆分）**：按每次调用计费，输出层数固定或由模型规格决定。
  - **`per_layer`（如 Seedream 5.5 图层拆分）**：按实际输出图层张数计费，可通过 `maxImages` 控制上限。
- 省略 `model` 时自动选用当前站点首个可用的图层拆分模型。

## 调用方式

```json
{
  "canvasId": "<画布ID>",
  "sourceNodeId": "<源图片节点ID>",
  "size": "AUTO",
  "maxImages": 4,
  "textRecognition": true,
  "prompt": "将前景人物、标题文字、装饰元素与背景分别拆层"
}
```

- `sourceMediaId` 可省略，服务端自动提取源节点当前选中的活跃原图（要求源图 `>=512px` 且 `<=30MB`）。
- 可选传 `maxCredits` 限制最大积分；拆出的独立透明 PNG 图层可直接连入视频生成、打光重绘或 3D 视差合成。
