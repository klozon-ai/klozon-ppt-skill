# 生成与校验

## 选择制作方式

在现有演示文稿中修改时优先保留原对象，按设计规范更新样式。以下命令用于新建本地副本或示例，不能替代在用户指定的在线文稿内保存更改。

本地生成需要 Node.js 22+、@oai/artifact-tool、jszip。带图页还需 sharp。Codex 桌面运行环境可使用工作区依赖工具返回的 Node 可执行文件和包目录，将 NODE_PATH 指向该目录。使用内置运行时，不依赖原始 PPT 或先前对话。缺少对应库时，可用当前演示工具结合图册和尺寸规范逐页实现。检查脚本只用 Python 3.9+ 标准库。

以下路径相对于本技能根目录。将输入和生成文件放在任务工作区，始终给输出选择新文件名，不要覆盖原稿或修改已安装的范例。

```text
node scripts/build.cjs --layouts
node scripts/images.cjs plan /path/to/work/brief.json
# 由 Codex 对每个 generate 任务调用内置图像生成工具，逐一绑定返回的新图
node scripts/images.cjs bind /path/to/work/brief.json 1 /path/to/new-cover.png
# 所有图片就绪后执行
node scripts/images.cjs check /path/to/work/brief.json
node scripts/build.cjs /path/to/work/brief.json /path/to/work/draft.pptx
python scripts/check.py /path/to/work/draft.pptx
```

## 输入格式

先按 [内容组织](story.md) 确定大纲。新稿按页选择 [自由组合](compose.md) 或旧版式，同一 slides 数组中可混用。自由页填写 body，可省略 layout。旧版式填写 layout 与对应字段，执行 --layouts 查看字段名。[旧格式示例](example.json) 只演示兼容写法。明确留空时使用空字符串。其他字段如下。

- slides 数组决定最终顺序和页数。允许仅用一页或多次使用同一版式。chapters 中每项含 title、summary 和从 1 起算的 start，按起始页升序排列。目录识别 1–5 章，若只做短稿可省略目录及 chapters。章节超过 5 项时可用自由组合的 jump，自定数量或分组分页。
- 每页可增加 notes，填入演讲说明、数据来源和必要条件。可用 section 单独指定本页章名。目录页通过实际页序生成内部链接，改顺序后同步更新 start。
- 在窄栏中用 JSON 的 \n 明确断行。Check fit 是粗测提示，不代表真实溢出情况。脚本不会静默缩小字体或丢弃正文。标题过长时先改写。人名、数字、单位不可随意缩短。
- 仅旧版 comparison 的 table 是 5 行 3 列字符串，首行为表头。其他行列数量可在 body 中放入 table 节点自动生成原生表格，不为了套模板删行。
- 用顶层 topic 说明主题，图片页可用 visual 指定细节，由执行技能的 Codex 补齐。新稿请省略 image，按 [配图流程](imagery.md) 出图。仅当本次用户指定了实际素材时才用 image 提供本地 PNG 或 JPEG 路径，路径相对输入 JSON。图片按各图框居中裁切，不要把标题区也画进图。
- build.cjs 负责排版和缺图校验，不会上网查数据或替用户作决策。可按需要组合分支图和流程图；需要不同数量的分支或更复杂图表时，使用原生对象重新布局。

## 验证

check.py 读取文件关系、编辑对象、形状边界、显式阴影和白卡边线及误嵌的技能参考图。修正损坏的链接和悬空连接点，逐条判断提示。用最终应用或可用的渲染器逐页预览，尤其确认目录、卡片标题、表格、双行文案和分支箭头。若要测试在特定应用中的显示效果，使用只读副本并保存预览到工作区。

检查器也会提示大段纵向空白或连续三页同构。它根据对象位置粗估，不能识别图片内部留白。封面、强调页和有意对比页可保留原设计。
