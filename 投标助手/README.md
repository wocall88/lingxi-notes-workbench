# 投标助手

> 完全按开源项目 [OpenBidKit（易标）](https://github.com/FB208/OpenBidKit_Yibiao) 的**方法论与提示词工程**编排的投标全流程技能。
>
> 本技能以「工作流 + 提示词 + 工具编排」实现，**不内置固化脚本**，由 Agent 在当前 DSH/BISHENG 环境直接执行；
> 台账查询复用 `招投标资料查询` 技能（只读，内嵌脚本与连接配置）。

---

## 一、与 OpenBidKit 的对应关系

| OpenBidKit 模块 | 本技能对应 | 形式 |
|---|---|---|
| `bidSectionExtractionTask.cjs` | `references/02-bid-section-extraction.md` | 两阶段提示词（逐段抽取 + 合并去重） |
| `bidAnalysisTask.cjs` + `analysisPrompts.ts` | `references/03-tender-analysis.md` | 18 项解析提示词模板 |
| `knowledgeBaseService.cjs` | `references/04-knowledge-base.md` | 四轮条目化（提取/补漏/匹配/归置） |
| `globalFactsTaskV2.cjs` + `globalFactsAdjustmentTask.cjs` | `references/05-global-facts.md` | 三种缺值模式 + 工作原则 + 提交校验/局部编辑 |
| `outlineGenerationTaskV2.cjs` + `outlineAdjustmentTask.cjs` | `references/06-outline-generation.md` | 6 阶段目录生成 + 阶段产物提交校验 + 局部编辑 |
| `contentGenerationTask.cjs` + `contentGenerationAgent.cjs` + `contentGenerationTaskFiles.cjs` | `references/07-content-generation.md` | 编排 → 生成 → 一致性审核（**主 Agent 统筹 + 任务文件机制**，§1.1/§1.2） |
| `contentIllustrationPlanning.cjs` + `contentIllustrationGeneration.cjs` + `aiImageStyles.cjs` + `配图类型对照表.md` | `references/08-illustration.md` | 配图选型 + 画框比例/fit + 图组布局 + AI 画面形式 + 批量回填 |
| `rejectionCheckTask.cjs` + `rejectionPrompts.ts` | `references/09-rejection-check.md` | 4 轮检查 + **资质图片视觉核对（新增）** |
| `duplicateCheckService.cjs` | `references/10-duplicate-check.md` | 4 维查重 |
| `exportService.cjs` + `technicalPlanExport.cjs` + `contentGenerationLayout.cjs` | `references/11-export.md` | 汇总 → Word（**导出前结构检查 / 图片失败原位替代 / 格式后检留白补写**） |
| `utils/userTextSplitter.cjs` + `segmentedAiResultMerger.cjs` + `piSubmissionPolicy.cjs` | `references/00-common-methods.md` | 分段/合并/JSON 修复/字数控制 + **提交校验与修复策略** |
| **`商务标` 分支** `businessTemplateFillTask.cjs`（⚠️ **未并入 main**） | `references/13-commercial-response.md` §3.12 | 借鉴其「**商务模版填写**」字段化方法（待填字段 → 取值 → `{values,rows,unresolved}` + 字段级覆盖校验），**不引入代码** |

---

## 二、目录结构

```
投标助手/
├── SKILL.md                     # 主入口：原则、文件约定、工作流总览、执行约定
├── 版本说明.md                  # 版本、DSH/BISHENG 适配改动说明
└── references/
    ├── 00-common-methods.md     # 分段 / 合并 / JSON 修复 / 字数控制
    ├── 01-tender-prep.md        # Step01 招标文件准备
    ├── 02-bid-section-extraction.md  # Step02 多标段识别
    ├── 03-tender-analysis.md    # Step03 招标文件 18 项解析
    ├── 04-knowledge-base.md     # Step04 公司知识库
    ├── 05-global-facts.md       # Step05 全局事实变量
    ├── 06-outline-generation.md # Step06 技术方案目录
    ├── 07-content-generation.md # Step07 正文生成
    ├── 08-illustration.md       # Step08 配图规划与生成
    ├── 09-rejection-check.md    # Step09 废标检查 + 资质图片视觉核对 + 商务部分专项检查
    ├── 10-duplicate-check.md    # Step10 标书查重
    ├── 11-export.md             # Step11 导出（Markdown 汇总 + Word 生成 + 商务分册 + 排版自检）
    ├── 12-commercial-extraction.md    # Step12A 商务部分要求提取（格式/资格/评分/条款响应/报价 + 组成顺序）
    ├── 13-commercial-response.md      # Step13 商务响应文件生成（模板原文复制、材料原件复用、缺口占位、资质图片核对、偏离表、逐条响应承诺表）
    ├── 14-multi-section-workflow.md   # 横切：多标段分别出方案的编排
    ├── 15-environment-and-pitfalls.md # ⚠️ 横切：环境约束、已知陷阱、合规红线（动手前必读）
    ├── 16-ledger-first.md            # 🥇 横切：我方资料优先来源——公司招投标资料库七类台账（评估/技术/商务三阶段必做）
    ├── 17-commercial-outline.md      # Step12B 商务章节目录结构生成 + 商务任务清单（参照 06 的方法论改造）
    └── 18-commercial-consistency.md  # Step14 商务部分一致性检查（资格审查 / 响应文件清单 / 商务评分项 三向对照）
```

> 本版为 **DSH/BISHENG 环境适配版**：台账查询统一改为配套技能 `招投标资料查询`（只读、内嵌脚本与连接配置），
> 已移除 `bid-material-ledger` / `seafile-repo-token` 直连与 `company-kb-query`（Dify），工具映射见第四节与 `版本说明.md`。

> 📌 **`15-environment-and-pitfalls.md` 记录的是当前 DSH/BISHENG 环境的能力清单与踩坑结论**，
> 例如：字数统计口径、子任务/并行策略、Chrome + 本地 mermaid.min.js 渲染、
> python-docx 中文 `w:eastAsia` 字体、`mmx` 鉴权、`招投标资料查询` 只读使用、资质图片有效期只能靠视觉核对发现等。
> **每轮执行前先读一遍，可避免重复摸索。**

---

## 三、工作流（技术 11 步 + 商务 4 步）

| Step | 名称 | 产物 | 必需 |
|---|---|---|---|
| 01 | 招标文件准备 | `招标文件.md` | ✅ |
| 02 | 多标段识别 | `标段说明.md` | 多标段时 |
| 03 | 招标文件 18 项解析 | `项目概述.md` / `技术评分信息.md` / `招标解析结果.md` / `废标与无效标.md` / `响应文件要求.md` | ✅ |
| 04 | 素材准备（台账 / 工作区 / 用户提供） | `参考知识库/` | 可选 |
| 05 | 全局事实变量 | `全局事实.json` | ✅ |
| 06 | 技术方案目录 | `技术方案目录.md` / 4 个 JSON | ✅ |
| 07 | 正文生成 | `正文/*.md` / `正文编排/*.json` | ✅ |
| 08 | 配图规划与生成 | `配图计划.json` / `配图/` | 可选 |
| 09 | 废标项检查 | `废标检查报告.json` / `资质核对结果.json` | ✅ |
| 10 | 标书查重 | `查重报告.md` | 多份时 |
| 11 | 导出（技术 + 商务成册） | `技术方案.md` / `技术方案.docx` / `商务部分/商务响应文件.docx` | ✅ |
| **12A** | **商务部分要求提取** | `商务要求清单.md` / `商务格式清单.json`（含 `composition_order`）/ `服务要求清单.md` / `偏离基准清单.json` | 有商务部分时 |
| **12B** | **商务章节目录结构生成 + 任务清单** | `商务章节目录.md` / `商务章节结构.json` / `商务目录审核结果.json` / `商务任务清单.md` | 有商务部分时 |
| **13** | **商务响应文件生成** | `商务部分/`（投标函、法定代表人材料、资质台账、偏离表、响应承诺表等）+ `缺口与占位汇总.md` | 有商务部分时 |
| **14** | **商务部分一致性检查** | `商务一致性检查报告.md` / `商务一致性检查.json` | 有商务部分时 |

**实际执行顺序**（编号 ≠ 执行序，商务部分与解析成果紧密耦合）：

```
01 → 02 → 03 → 12A(商务提取) → 12B(商务目录与任务清单) → 04(知识库) → 05 → 06 → 07 → 08
   → 13(商务生成) → 14(一致性检查) → 09(废标检查) → 10 → 11(导出)
```

> 🥇 **横切：台账先行**。**评估（Step03/12）、技术撰写（Step06/07）、商务撰写（Step13）三处，
> 一律先用 `招投标资料查询` 查公司「招投标资料」库七类台账**，
> 规则见 `references/16-ledger-first.md`。

---

## 四、外部能力依赖

| 需求 | 使用 |
|---|---|
| 🥇 **我方资料检索（评估 / 技术 / 商务三阶段首选）** | **`招投标资料查询` → Seafile「招投标资料」库七类台账**（企业资质/人员资质/项目证明文件/招标文件/投标文件/技术方案/合同）：先查 `*清单.xlsx` → 再按文件名检索 → 最后下载原文；脚本与连接配置随该技能分发，无需另设环境变量；规则见 `references/16-ledger-first.md` |
| 文件读写 / Shell / Python | DSH 工具 `read` / `write` / `edit` / `apply_patch` / `bash`；`python3`（pypdf / openpyxl / python-docx / Pillow / matplotlib 等）；另有 `mcp__bisheng__bisheng_code_interpreter` |
| PDF / Word / Excel / PPT 读取 | `pypdf`；`bisheng-docx` / `bisheng-xlsx` / `bisheng-pptx` 技能（或直接 python-docx / openpyxl / python-pptx） |
| **Word 成品输出** | **`bisheng-docx` 技能 + `python-docx`**（中文字体须显式设 `w:eastAsia`） |
| PDF 版输出 / 页面核对 | `soffice --headless --convert-to pdf` 或 `office` 技能的文档转换；`pypdf` 可数页 |
| 台账未命中时的第二来源 | 工作区历史目录（`资质图片/`、历史标书）+ 用户直接提供 |
| **我方资质/证书/业绩检索** | 🥇 `招投标资料查询` 七类台账（①企业资质 ②人员资质 ③项目证明文件 ⑦合同）+ 🥈 工作区 `资质图片/` + 用户提供（填充 `资质材料台账.json`） |
| 公开资料检索 | `mcp__bisheng__web_search` / `web_fetch`（标准 / 政策 / 白皮书 / 标杆案例） |
| **资质 / 人员证书 / 社保证明**图片识别 | `read_image`（直接查看图片）**与** `mmx vision describe` 交叉验证 |
| Mermaid / HTML 配图渲染 | Google Chrome headless 或 `playwright`（Chrome 路径可用 `CHROME_PATH` 覆盖）；`mmdc` 不可用；本地 `assets/mermaid.min.js` |
| AI 配图生成 | `mmx-cli` 技能（MiniMax image-01，需先配置凭据） |
| 子任务 / 并行 | `subagent` / `subagent_fork` / `workflow`（可用性视运行时）；主 Agent 统一事实口径并复核；不可用时分批串行 |

---

## 五、核心设计原则

1. **一切以招标文件原文为准** —— 没写就写"没有提及"，绝不编造。
2. **全过程走文件** —— 每步产物落盘，下一步读文件，不靠对话记忆。
3. **关键节点先审后改** —— 先完整审核形成问题清单，再询问用户，得到答复才修改。
4. **提示词逐字复用** —— 各步提示词来自 OpenBidKit，已按本公司语境适配，不随意简化约束。
   （2026-10-04 对齐 **v2.30.11**，新增 `contentGenerationAgent` / `contentGenerationTaskFiles` /
   `aiImageStyles` / `piSubmissionPolicy` / `contentGenerationLayout` / `technicalPlanExport` 等来源）
5. **分段与合并** —— 长文档必须分段执行再合并，避免上下文超限导致信息丢失。
6. **数据安全** —— 我方资料只读；投标文件不外发。**🔒 Seafile 知识库（「招投标资料」库及七类台账）
   对任何渠道一律只读**：本技能**只使用其查询功能**，**任何渠道（含控制台）都不得上传、改名、移动、
   覆盖清单或删除**；写操作转归档技能/管理员处理。
7. **方案必须尽可能详细** —— 单节 ≥2500 字、核心章节 ≥3500 字、整册 ≥6 万字；必须写量化指标、
   流程步骤、职责分工、时限、验收标准；严禁空话凑字数；写完做篇幅自检。
8. **允许自主检索公开资料补充** —— 国标行标 / 政策文件 / 白皮书 / 标杆案例 / 技术文献；
   须改写为项目语境，标注名称与编号，**不得编造出处、不得整段照抄**。
9. **必须以完整 Word 版本交付** —— `技术方案.docx` 须含自动目录、页眉页脚、页码、
   图表编号与图注、章节层级样式；仅交付 Markdown 不视为完成。
10. **动手前先读 `15-environment-and-pitfalls.md`** —— 避免重复摸索已知问题与触碰合规红线。
11. **商务部分与技术部分同等对待** —— 四步不跳步：**12A 提取 → 12B 定目录结构 + 任务清单 →
    13 逐项生成 → 14 一致性检查**。章节目录**参照技术方案目录生成方式**制定，但**顺序与名称由
    招标文件"投标文件组成"章节锁定，不得自拟**；招标文件给定格式的**逐字原文复制**；
    台账/用户已有的证明材料**原件直接复用插入**（`<<IMG:路径|图注>>`）；缺失或数量不足的**`<<MISSING:...>>` 红色占位、
    一缺一页**；最后对照**资格审查要求 / 投标响应文件清单 / 商务评分项**做三向一致性检查，
    不通过不得交付。资质须"检索 → 核对 → 补充 → 视觉复核"四步走；
    偏离表严禁把负偏离写成无偏离；逐条响应承诺表须保持招标文件原条款顺序。
    **表格填报类（`template-fill`）按 `13-commercial-response.md` §3.12 的字段化流程执行**：
    待填字段/表格清单逐格填报，**表格逐行取同一条记录**、记录不足整行 `unresolved`，
    勾选项只从给定 `options` 原样选，**报价/金额/日期/无依据一律 `unresolved` 不编造不估算**，
    提交前做**字段级覆盖校验**（每字段/单元格必须且只能出现一次），`unresolved` 一律转为占位。
12. **不编造任何事实性内容** —— 企业名称、信用代码、人员姓名、证书编号、业绩数据、报价数值
    一律来自用户提供或台账查询结果，**没有就留 `【待填写：XX】` 占位并汇总交用户**。
13. **本技能是通用技能，不针对特定项目** —— 全部清单、格式、判定口径一律从当前招标文件
    **动态提取**，绝不套用其他项目的清单。不同招标文件差异极大（格式给定程度、有无偏离表、
    有无保证金、是否允许联合体、商务技术是否分册……），必须逐项确认实际情形后再执行。
14. 🥇 **我方资料一律先查七类台账**（管理员指示，2026-09-25）—— 在**招标文件评估（Step03/12）、
    技术部分撰写（Step06/07/08）、商务部分撰写（Step13）**三个阶段，**优先使用 `招投标资料查询`
    查询公司「招投标资料」库七类台账**，再考虑工作区历史目录、用户提供、公开检索；
    检索顺序固定为「先查 `*清单.xlsx` → 再按文件名检索 → 最后下载原文」，
    **清单未命中 ≠ 库里没有**；每项目建 `台账检索记录.md` 留痕。
    完整规则见 **`references/16-ledger-first.md`**。
15. **正文与配图的硬约束（2026-10-04 对齐 v2.30.11）** ——
    - **受限 HTML 规范**：正文**禁止 LaTeX**（`$...$`、`$$...$$`、`\(...\)`、`\[...\]`、`\frac` 等，
      公式用 Unicode + `<sup>`/`<sub>`）、**元素标签必须完整**（`img` 为 `figure` 直接子元素、
      `figure` 不嵌在段落/列表项/行内元素中）、**有序列表序号连续**；
    - **引用纪律**：**禁止生成没有实际依据的引用**；
    - **配图**：先查**配图类型对照表**选型、遵守**用户类型开关**、
      **AI 占比目标约 60%**（按本轮实际新增张数计）且**画面差异化**（画面类型/主体/视角景别/画面形式四维分散）、
      **画框比例** `data-yb-size` 是**排版画框不是生图尺寸**、`data-yb-fit` 用 `contain`/`cover`；
    - **任务文件机制**：批量提交/回填/修复**先写 `任务/` 文件再读 `程序清单/`**；
    - **提交校验与修复策略**：产出**先提交校验、不通过退回问题清单修复**；
      连续两轮无进展→换方法，仍无进展→最后一轮只做**最低目标修复**。

---

## 六、本技能相对 OpenBidKit 的差异

| 维度 | OpenBidKit | 本技能 |
|---|---|---|
| 形态 | Electron 桌面应用 | 编排式 Skill（无 GUI、不内置固化脚本） |
| 执行者 | Node.js 代码驱动 LLM | Agent 直接执行 |
| LLM | 用户自配（OpenAI 兼容） | 使用 Agent 自身能力 |
| 素材来源 | 内嵌文档解析 + 条目化 | 台账优先（`招投标资料查询`）+ 工作区历史资料 + 用户提供 + 公开检索 |
| **我方资料检索** | 无 | 🥇 **接公司「招投标资料」库七类台账**（`招投标资料查询`）：评估/技术/商务三阶段**优先查询**，可直接下载证明材料原件 |
| 视觉能力 | 无 | **新增资质图片视觉核对**（`read_image` + `mmx vision`） |
| 生图 | OpenAI 兼容图像 API | **MiniMax image-01**（`mmx-cli`） |
| **商务标** | main：**未实现（仅占位页）**；`商务标` 分支（**未并入**）有「商务模版填写」（字段化填报 + 机械校验） | **✅ 已实现且更全面**：Step12A 商务要求提取（含组成顺序）+ **Step12B 商务章节目录结构 + 任务清单** + Step13 商务响应文件生成（模板**逐字原文复制**、材料**原件复用**、缺口**红字占位一缺一页**、资质含图片核对、企业能力/业绩/人员表、技术偏离表、服务要求逐条响应承诺表、报价文件；**并借鉴 `商务标` 分支的 `template-fill` 字段化填报 §3.12**）+ **Step14 商务一致性检查** |
| **通用性** | 面向固定格式假设 | **招标文件驱动、动态提取**，可适应各路情形 |
| **正文生成架构** | 主 Agent + 并发子任务 + 工具链（pi-coding-agent） | **主 Agent 统筹 + 任务文件**；子任务并行视运行时可用性，不可用时由主 Agent 分批串行 |
| **配图体系** | 配图类型对照表 + AI 占比目标 + 画面差异化 + 9 种画面形式 + 画框比例/fit + 多图组布局 + 图片清单回填 | ✅ 已同步（`08-illustration.md`） |
| **提交校验** | 产出提交校验 + 修复策略（换方法 / 最低目标） | ✅ 已同步（`00-common-methods.md` §6，目录/全局事实/正文/模板共用） |
| **格式后检** | 导出后检测页/栏留白并补写 | ✅ 已同步（`11-export.md` §2.4.3） |
| 插件系统 | 有 | 无（不需要） |

---

## 七、快速使用

用户说"帮我做这个标" / "分析这份招标文件" / "生成技术方案" / "编商务标"时，Agent 会：

1. 读取 `SKILL.md` 掌握全局约定；
2. **先读 `references/15-environment-and-pitfalls.md`**（环境约束、已知陷阱、合规红线）
   与 `references/16-ledger-first.md`（七类台账优先）；
3. 按需读取当前步骤的 `references/*.md`（**不一次性全读**，控制上下文）；
4. 逐步执行，每步完成后汇报产物与下一步；
5. **商务部分按 `12 → 17 → 13 → 18` 推进**（要求提取 → 目录结构 + 任务清单 → 逐项生成 → 一致性检查），
   **不得跳过目录锁定与一致性检查**。
