---
name: 招投标资料查询
description: >-
  只读查询 Seafile「招投标资料」库的七类台账（企业资质、人员资质、项目证明文件、招标文件、投标文件、技术方案、合同）并下载原文。
  按单位、人员姓名、证书名称/编号、有效期（即将到期/已过期/长期）、项目、金额等检索：先查云端 Excel 清单，再核对云端文件名，必要时下载原件。
  服务器地址与只读 Repo-Token 已内置在 config/seafile.env。触发场景：查公司/企业资质、人员资质、谁有什么证书、哪些证书快到期、
  按证书编号查、查合同/招标文件/投标文件/技术方案/项目证明、下载资料原件、按单位或人员查招投标资料。
metadata:
  version: "1.0.1"
  requires:
    env:
      - SEAFILE_SERVER
      - SEAFILE_TOKEN
---

# 招投标七类台账：查询与原文获取（只读）

本技能把 Seafile「招投标资料」库里的七类台账查出来，并在需要时下载原文。**内置服务器地址与只读 Repo-Token**，通常不用再问用户要参数。

> **只读边界**：本技能只做查询与下载，**不含上传、改名、删除、归档**（内置 token 也是只读 `r`）。需要对资料库写入时，告知用户需另行提供读写 token 并使用归档技能，不要尝试绕过。

## 一、连接与配置

- 配置文件：`config/seafile.env`（`SEAFILE_SERVER`、`SEAFILE_TOKEN` 已内置，随包分发）。
- 加载规则：`scripts/lib.sh` 在环境变量未设置时自动读取该文件；**环境变量优先于内置配置**。
- 临时换服务器/令牌：`export SEAFILE_SERVER=... SEAFILE_TOKEN=...`，或用 `BID_MATERIAL_QUERY_CONFIG=/path/other.env` 指向另一份配置。
- 内置 token 为**只读权限（r）**：只能列目录、下载、读元数据；写操作会被拒绝（HTTP 403），属预期。
- **纪律**：不要把 `SEAFILE_TOKEN` 打印到回复、日志或命令行回显；不要在回复中复述令牌。

脚本都支持直接运行，非 2xx 响应会向 stderr 报错并返回非 0。

## 二、七类台账与清单路径

统一路径：`/<类别>/<类别>清单.xlsx`。

| 类别 | 清单路径 | 说明 |
|---|---|---|
| 企业资质 | `/企业资质/企业资质清单.xlsx` | 营业执照、认证证书、许可证、荣誉、软著等 |
| 人员资质 | `/人员资质/人员资质清单.xlsx` | 职称、注册类证书、职业资格、学历、身份证等 |
| 项目证明文件 | `/项目证明文件/项目证明文件清单.xlsx` | 中标/成交通知书、验收报告、检测报告、感谢信等 |
| 招标文件 | `/招标文件/招标文件清单.xlsx` | 业主发布的招标/采购/磋商文件本体 |
| 投标文件 | `/投标文件/投标文件清单.xlsx` | 本企业投标文件本体（含项目经理、成员名单） |
| 技术方案 | `/技术方案/技术方案清单.xlsx` | 直接接收或从投标文件按章节提取的方案 |
| 合同 | `/合同/合同清单.xlsx` | 合同、协议（不含模板/空白件） |

## 三、脚本

| 脚本 | 作用 |
|---|---|
| `scripts/repo-info.sh` | 验证连接、查看绑定库（repo_id、库名、文件数） |
| `scripts/list-dir.sh PATH [TYPE] [REC]` | 列目录；TYPE=`f`/`d`，REC=`0`/`1` |
| `scripts/recursive-walk.sh [OUT] [TYPE] [PATH...]` | 递归导出 JSONL 快照（文件名检索的事实依据） |
| `scripts/search.sh SNAPSHOT KEYWORD [--regex] [--path] [--min-size] [--max-size] [--ext] [--limit]` | 在快照上按文件名过滤 |
| `scripts/file-info.sh REMOTE_PATH` | 查单个文件元数据 |
| `scripts/download-file.sh REMOTE_PATH [LOCAL_PATH]` | 下载单个文件（含 `--retry 3`） |
| `scripts/ledger-query.py` | 读取本地 xlsx 清单并按条件筛选（单位/姓名/证书编号/关键字/有效期） |
| `scripts/lib.sh` | 共享助手（自动加载配置、鉴权、URL 编码等） |

## 四、标准查询流程（三级检索）

先设两个变量（`SKILL_DIR` 换成技能所在目录）：

```bash
SKILL_DIR=/path/to/招投标资料查询
WORK=/tmp/招投标资料查询 && mkdir -p "$WORK"
```

### 第 0 步：验证连接（可选）

```bash
bash "$SKILL_DIR/scripts/repo-info.sh"
```

### 第 1 级：查 Excel 清单（首选、最便宜）

```bash
# 下载需要的清单
bash "$SKILL_DIR/scripts/download-file.sh" "/人员资质/人员资质清单.xlsx" "$WORK/人员资质清单.xlsx"

# 查询（示例：镇江分公司 + 安全相关）
python3 "$SKILL_DIR/scripts/ledger-query.py" --xlsx "$WORK/人员资质清单.xlsx" \
  --category 人员资质 --unit 镇江分公司 --keyword 信息安全

# 查某人证书
python3 "$SKILL_DIR/scripts/ledger-query.py" --xlsx "$WORK/人员资质清单.xlsx" --person 殷新宇

# 查某类证书 / 编号
python3 "$SKILL_DIR/scripts/ledger-query.py" --xlsx "$WORK/人员资质清单.xlsx" --cert CNITSEC

# 90 天内到期（含已过期）与只看已过期
python3 "$SKILL_DIR/scripts/ledger-query.py" --xlsx "$WORK/人员资质清单.xlsx" \
  --expiry-within 90 --include-expired
python3 "$SKILL_DIR/scripts/ledger-query.py" --xlsx "$WORK/人员资质清单.xlsx" --expired

# 机器可读
python3 "$SKILL_DIR/scripts/ledger-query.py" --xlsx "$WORK/人员资质清单.xlsx" \
  --unit 镇江分公司 --json
```

`ledger-query.py` 参数说明：

| 参数 | 说明 |
|---|---|
| `--xlsx` | 必填，本地清单路径 |
| `--category` | 输出标注用的类别名 |
| `--keyword` | 全列子串匹配（不区分大小写） |
| `--unit` | 匹配「单位/主体/甲方/乙方」类列（人员资质会同时匹配归档主体与所属单位） |
| `--person` | 匹配置「姓名/项目经理/成员名单」列 |
| `--cert` | 匹配「证书编号/合同编号/项目编号」列 |
| `--expiry-within N` | 有效期在未来 N 天内（仅合法日期；配合 `--include-expired` 含已过期） |
| `--expired` | 只看已过期（按运行当日日期） |
| `--json` | 输出 JSON（含命中数、全部字段） |
| `--max-rows N` | 最多输出 N 行（0=不限） |
| `--list-columns` | 只列出清单列名 |

### 第 2 级：按云端文件名检索（兜底，必做）

**清单未命中不能直接回答“没有”**——清单可能漏登记或滞后。此时必须落到云端目录检索：

```bash
# 小规模：直接列目录
bash "$SKILL_DIR/scripts/list-dir.sh" /人员资质 f
bash "$SKILL_DIR/scripts/list-dir.sh" /人员资质 f 1

# 中等规模：先拉快照再过滤
bash "$SKILL_DIR/scripts/recursive-walk.sh" "$WORK/snap.jsonl" f /人员资质 /合同 /企业资质
bash "$SKILL_DIR/scripts/search.sh" "$WORK/snap.jsonl" 镇江 --limit 100
bash "$SKILL_DIR/scripts/search.sh" "$WORK/snap.jsonl" '资质|证书' --regex --path /企业资质
bash "$SKILL_DIR/scripts/search.sh" "$WORK/snap.jsonl" '' --ext pdf --min-size 1048576
```

- **第 1 级命中后**，也要顺手用第 2 级确认该文件确实在云端（名称需完全匹配，注意全角/半角括号与空格差异）。
- 大库：逐顶层目录调用 `recursive-walk.sh` 追加到同一快照；每次加超时（如 `timeout 120`）以便断点续跑。
- 同一会话可复用快照，但**写入/改名后必须重建**。

### 第 3 级：下载原文

```bash
# 用清单/目录里的完整文件名（含 MD5 后缀），不要凭记忆拼名字
bash "$SKILL_DIR/scripts/download-file.sh" \
  "/人员资质/<完整文件名>.pdf" "$WORK/<完整文件名>.pdf"
```

- 同一材料多版本时，默认给清单指向的版本（最新版本），并说明另一版本在备注中声明的文件名。
- 交付时说明：所属台账、关键字段（编号/有效期/金额等）、是否为当前有效版本、本地保存路径。

## 五、查询口径（务必遵守）

1. **单位两列**：人员资质清单有「单位（归档主体）」与「所属单位（人员实际归属）」两列；两列可能不一致（如证书无工作单位栏时按上传批次归口），回答时要区分并如实呈现。
2. **有效期至**只有三种值：`YYYY-MM-DD`、`长期`、`未识别`（证书本体无有效期按 `长期`）。到期判断以运行当日日期为准。
3. **占位词两分**：`未识别` = 材料上有该项但读不到/未确认；`无` = 材料上没有该项（不适用）。两者都不得隐藏或改成空白。
4. **多版本共用一行**：同一材料多个版本（水印版/原版/不同格式）可能共用一个清单行，另一版本文件名写在 `备注` 列。云端多出文件 ≠ 漏登记。
5. **投标文件清单有重复列**：`行业划分` 出现两次；脚本已按「列名#2」处理，不要按裸列号定位。同名两列同值，读表时按列名读即可。
6. **文件名末尾 MD5 是文件自身 MD5**；下载时用完整文件名。
7. **清单与云端定向核对**：
   - 清单有、云端无 = 0；
   - 云端有、清单无 = 0（注：锁文件 `清单锁.lock`、清单 `.xlsx` 自身、以及备注声明的另一版本不计入差异）。
8. **不篡改**：只读技能不修改云端与清单；发现清单缺陷（漏登记、MD5 不符、后缀错配、归属矛盾）时，在回答中如实指出并给建议，不自行改动。

## 六、输出要求

- 给出**命中数 + 来源台账 + 命中行完整字段**（不要只列文件名）。
- `未识别` 字段如实呈现，并说明“该字段在材料中未识别”。
- 命中 0 时要说明「已查哪些台账、用什么条件」，并说明是否已做第 2 级云端兜底。
- 给结论性统计（如「共 N 件、有效 M 件、已过期 X 件、字段未识别 Y 件」）。
- 发现归属/字段矛盾时单独标注为「待核」，不要静默取一个。

## 七、常见失败与处理

| 现象 | 原因/处理 |
|---|---|
| `HTTP 401` | 令牌失效或换服务器；请用户重新提供只读 Repo-Token |
| `HTTP 403` | 令牌只读，写操作被拒（本技能不应有写操作） |
| `HTTP 400 path invalid` | 部分服务器要求 path 走 query string；本包脚本已按此实现 |
| 清单查不到 | 执行第 2 级云端文件名检索；仍无再回复“没有” |
| `jq` 缺失 | `search.sh` 自动回退 python3；`list-dir` 输出不美化但可用 |
| 文件名含中文引号/括号 | shell 中给路径加双引号；批量处理用 Python `subprocess([...])` |
| 大库递归超时 | 逐顶层目录 walk + `timeout`，可断点续跑 |

## 八、参考资料

| 文件 | 内容 |
|---|---|
| `references/ledger-structure.md` | 七类边界、七份清单列表头、命名规则、占位词与有效期口径 |
| `references/retrieval.md` | 三级检索细则、自然语言查询计划、输出纪律 |
| `references/known-issues.md` | 清单/命名/文件处理的已知坑与校验点 |
| `版本说明.md` | 版本、来源（合并自两个技能）、安装与打包说明 |
