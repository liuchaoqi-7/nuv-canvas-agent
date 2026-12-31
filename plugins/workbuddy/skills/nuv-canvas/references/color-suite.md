# 风格、光学暗房与商业校色

已有原件要出校色成片，使用 `canvas_color_suite`。要在画布上反复改配方或组合工作流，配置光学暗房。要从运营风格新建工作流，使用 `canvas_styles` 的导入动作。三条路径均保留原件。

## 查风格和导入工作流

1. `canvas_styles(action="list")` 支持 `keyword`、`category`、`gender`、`lighting` 和 `tier`。用 `action="get"` 和 `styleId` 核实当前展示内容、版本和权益。空目录如实说明。
2. 用户要求导入时只选 `workflows` 中 `configured=true` 的 `workflowKey`。向 `canvas_styles` 传 `action="import"`、`styleId`、`workflow`（所选键）与首次调用前生成的稳定 UUID `idempotencyKey`。将新建独立个人画布。未知结果沿原参数和键恢复。
3. 读取返回画布。导入仅搭建工作流，仍须按用户要求提供输入和运行。只用公开 ID，不导出或猜测保护配方，不跨租户复制风格。

## 对 1–8 张已生成原件校色

`canvas_color_suite` 传 `canvasId`、`images`、`mode`、`lockStrength`，协议 `schemaVersion=1`。每张输入传 `mediaId`，使用原件身份，不能用预览链接。强风格与常规大片提供 `styleId` 和整数 `styleVersion`，或单独使用同画布已绑定且可运行的 `styleNodeId`。

| 用途 | mode | lockStrength | 风格与同款参考 |
|---|---|---|---|
| 强风格 | `style_priority` | `0` | 提供风格，省略参考、品类和选区 |
| 强风格轻锁色 | `style_priority` | `0.1` | 提供风格、参考和品类 |
| 常规大片 | `editorial_balanced` | `0.30` 至 `0.35` | 提供风格、参考和品类 |
| 商品保真 | `ecommerce_exact` | `0.95` | 提供参考和品类，省略风格和 `garmentHint` |

锁色大于零时，`referenceMediaId` 是同款参考原件，`garmentType` 为 `upper`、`pants`、`skirt`、`dress` 或 `lower`。需要选区时，每张图独立提供 `box=[x1,y1,x2,y2]`，使用归一化坐标，左上到右下，范围 0–1。其他风格可补充面料提示 `garmentHint`。

```json
{
  "canvasId": "<原画布ID>",
  "mode": "style_priority",
  "lockStrength": 0,
  "styleNodeId": "<可运行的风格节点ID>",
  "images": [{"mediaId": "<成片原件ID>"}]
}
```

按 `items[].sourceMediaId`、`mediaId` 与 `review` 核对输入、结果及需复核事项。需要放入画布时，每一项调用一次 `canvas_media_place`，传 `canvasId`、结果 `mediaId`、`position={x,y}` 和各自固定的 `idempotencyKey`。省略 `nodeId` 即新建，保留原图。校色不重发出图请求。

## 可调光学暗房和互斥素材

- 先查 `canvas_get_editing_capabilities(operation="configure_optical_darkroom")`。用 `canvas_apply_ops` 的 `add_node` 带 `position={x,y}` 建 `purpose="generation"`、`nodeType="image"`、`operation="optical_darkroom"` 节点，`connect_nodes` 从原图连到暗房，`configure_optical_darkroom` 按当前参数配置。
- `strength` 范围 0–1.35，`grain` 范围 0–1。保留数值 0 和既有配方版本，不以默认值替换。`lockStrength` 是商业校色的商品锁色比例。受保护节点只能按获授权方式运行。
- 用 `canvas_run_workflow(scopeKind="node", nodeId=暗房节点ID)` 执行，以原 `runId` 等待、查看结果并比较原图。配置动作本身不会出图。
- 对已有静态资源节点，先查 `update_node` 参数，设置相同的 `patch.metadata.switchGroup`。例子中的 `ops` 可作为一批提交。启用同组另一节点会关闭上一节点，也允许全部关闭。`switchGroup=null` 可退出互斥组，关闭时保留连线。

```json
{
  "canvasId": "<画布ID>",
  "idempotencyKey": "<本批固定UUID>",
  "ops": [
    {"type":"update_node","id":"<素材A>","patch":{"enabled":false,"metadata":{"switchGroup":"look-01"}}},
    {"type":"update_node","id":"<素材B>","patch":{"enabled":true,"metadata":{"switchGroup":"look-01"}}}
  ]
}
```
