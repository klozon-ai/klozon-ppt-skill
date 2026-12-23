# Klozon PPT

用 `$klozon-ppt` 在 Codex 里制作或改版中文演示文稿。给它一份报告、几张数据表或已有的 PPT，它会根据听众和汇报目标安排内容，按蓝白风格逐页排版，输出带演讲备注的可编辑 PPTX。

适合年终总结、个人述职、项目复盘、技术方案和培训。

## 效果预览

《设备运维数字化方案》共 17 页，使用模拟数据。前 9 页展示了封面、目录、试点指标、前后对比表、工单流程和系统架构。点击图片可查看大图。

[![设备运维数字化方案第 1 至 9 页，展示蓝白封面、指标、表格、流程和架构图](references/gallery-1.jpg)](references/gallery-1.jpg)

<details>
<summary>展开第 10 至 17 页，查看图文排版、服务模式、时间线和结尾页</summary>

[![设备运维数字化方案第 10 至 17 页，展示现场试点、权限、收费方式和推进计划](references/gallery-2.jpg)](references/gallery-2.jpg)

</details>

## 安装

在 Codex 中发送下面这句话即可安装。

```text
请用 $skill-installer 从 https://github.com/klozon-ai/klozon-ppt-skill 安装技能。
SKILL.md 在仓库根目录，请将技能目录命名为 klozon-ppt。
```

也可以用 Git 手动安装。以下命令适用于 Windows PowerShell、macOS 和 Linux，安装后当前用户的所有项目都可以使用。

```sh
git clone https://github.com/klozon-ai/klozon-ppt-skill.git "$HOME/.agents/skills/klozon-ppt"
```

两种方式任选其一。安装后在 Codex 输入 `$klozon-ppt`，如果没有出现该技能，重启 Codex 再试。只想在单个项目中使用时，可将仓库克隆到项目根目录下的 `.agents/skills/klozon-ppt`。详见 [Codex 技能安装与目录说明](https://developers.openai.com/codex/skills/)。

## 使用方法

把材料附到对话里，或告诉 Codex 文件在工作区中的位置。写清楚**谁来听、要讲多久、希望听众做什么决定**，再说明哪些数据或页面需要保留。

### 从材料新建一份汇报

```text
请用 $klozon-ppt 根据附件中的工单统计表和试点记录，做一份给厂长看的 10 分钟汇报。
目标是决定下季度是否扩大试点。先讲试点结果，再比较上线前后的维修耗时，
最后列出扩大范围所需的人手和设备。缺少的数据标为待确认。
请把统计口径写进演讲备注，交付可编辑的 PPTX。
```

### 给已有 PPT 改版

```text
请用 $klozon-ppt 把附件中的季度复盘改成蓝白风格，另存为新文件。
保留原有页序、数字、备注和链接。第 4 页用可编辑表格对比目标与实际值，
第 6 页保留产品截图，其他页只调整排版。
```

### 没有材料时先试一版

```text
请用 $klozon-ppt 自带的 references/annual.json 生成 5 页客户支持团队年终总结内页。
保留模拟数据标记，导出可编辑的 PPTX，并检查文字是否溢出、表格是否对齐。
```

## 功能

- **组织内容**。根据汇报目标提炼每页结论，把数据来源、统计口径和转场说明写进演讲备注。
- **逐页排版**。采用 16:9 白底、深蓝标题、亮蓝重点和无阴影卡片。可自由组合分栏、表格、时间线与图文，也可选用 17 种预设版式。
- **保留可编辑对象**。文字、形状、表格和连接线可在 PowerPoint 中继续修改，目录可跳转到对应章节。
- **按主题配图**。在支持图像生成的环境中，Codex 按每个图框的主题和尺寸生成新图。也可以指定要保留的产品图或现场照片。仓库图册仅供预览，不会自动填入新稿。
- **检查成稿**。检查缺图、对象越界、失效链接和连接线等问题，再通过逐页预览核对中文断行、留白与裁切。

## 本地脚本与示例

直接在 Codex 对话中使用时，无需手写 JSON。若要运行仓库里的 PPTX 生成脚本，环境需提供 Node.js 22+、`@oai/artifact-tool` 和 `jszip`，带图页面还需要 `sharp`。检查脚本只依赖 Python 3.9+ 标准库。安装技能本身不会安装这些依赖。

| 想了解的内容 | 参考文件 |
| --- | --- |
| 如何规划章节、设置颜色和字号 | [内容组织](references/story.md) · [设计规范](references/style.md) |
| 如何自由排版或使用预设版式 | [自由组合](references/compose.md) · [5 页年终总结](references/annual.json) · [17 页方案示例](references/example.json) |
| 如何规划、绑定和检查配图 | [动态配图流程](references/imagery.md) |
| 如何生成和检查 PPTX | [生成与校验](references/build.md) |

## 许可证

[MIT License](LICENSE) © 2026 klozon-ai
