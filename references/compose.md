# 自由组合输入

在新稿中根据每页内容编写 body，脚本负责测量和落位。章节和页序由 Codex 阅读本次材料后决定。旧模板同样可用。完整可运行输入见 [模拟年终总结内页](annual.json)。

```json
{
  "slides": [
    {
      "section": "工作回顾",
      "title": "交接班时，谁来跟进未完成的任务？",
      "body": {
        "row": [
          {"w":410,"bg":"pale","pad":32,"col":[
            {"role":"label","text":"原来的难点"},
            {"role":"focus","text":"交接记录分散在多处"},
            {"text":"接班同事需要在聊天记录里找进度。"}
          ]},
          {"col":[
            {"grow":1,"bg":"white","col":[{"role":"heading","text":"交班前"},{"text":"当班人汇总未完成事项和下次处理时间。"}]},
            {"grow":1,"bg":"blue","col":[{"role":"heading","text":"接班后"},{"text":"接班人确认负责人，并跟进到期事项。"}]}
          ]}
        ],
        "gap":26
      },
      "notes":"模拟说明。正式使用时以本次交接记录为准。"
    }
  ]
}
```

## 坐标和空间

- 页对象可省略 layout 或写 compose。可选 section、title、notes、header、frame、links。自动生成章名与页码。header 设为 false 隐藏页标。省略 title 时可在 body 内自排多行标题。frame 为 [左,上,宽,高]，默认有标题时 [66,170,1148,498]。画布 1280 × 720。自定义封面可设 header 为 false、无 title、frame 为 [0,0,1280,720]。
- 每个节点只含一种内容键。row 代表横排，col 代表竖排，值为任意数量的子节点数组，允许多层嵌套。gap 是相邻项间距，pad 是内边距，单位 px。背景 bg 可选 white、pale、sky、ice、blue，白底卡自带描边，默认无底无框。radius 调整圆角。
- row 的子项 w 锁定宽度，其余按 grow 权重分剩余宽度，默认平分。横排子项默认等高，设置 h 后在行内垂直居中。col 按文字的测量高度排版，子项 h 可锁定高度，grow 为正则按权重分配余高。没有伸展项时用 pack 的 start、center、end、between 调整分布。给重点区更大空间，避免拉伸一行字成为空卡。
- 需要精确定位时用 free 数组，子项设置局部 x、y、w 和可选 h。坐标相对该层内边距后的左上角，图框需明确高度。适合非对称版面和带标签的数据条。数据条宽度从同一零点按数值换算，条形和标签分别可编辑。如需编辑底层数据或自动更新，改用原生图表工具。

## 元素

- text 为字符串。role 支持 label、heading、body、note、focus、number、result。可局部设 size、bold、align（left、center、right）、color（blue、ink、body、muted、white）。蓝底默认白字。脚本按中文词组估测行数，显式换行用 \n。标题、数字和短语仍需目视检查。
- table 为包含表头的矩形字符串数组，列数按需。widths 可传列宽权重数组，省略时按各列文本量估算。行高随内容变化。size 默认 22。长表按读者的问题拆分，保留表头和单位。
- picture 为页内唯一短标识，如 ward。同节点写 visual 画面描述，脚本按实际图框生成宽高比。支持多个独立图框。plan 返回如 3.ward，bind 时把此标识作为页码原样传入。只有用户明确提供的实图用 image。参见 [配图](imagery.md)。
- 有 bg 的节点可用 id 命名，页级 links 如 [["start","done"]]，按从左到右或从上到下生成原生箭头。端点之间留空，检查路径不要跨过文字。节点可用 jump 指定从 1 开始的页码，自由目录支持任意章节数量，可分页。
- 检查空间不足、越界及重叠提示。优先加宽关键区、调整分组或改换排布，再查看渲染图。脚本不代替视觉审核，也不会自动删字。新稿按叙事需要组合，避免全篇照抄示例。
