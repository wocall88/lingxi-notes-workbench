#!/usr/bin/env python3
"""只读查询七类招投标台账（云端 Excel 清单）中的行。

用法示例：
  python3 ledger-query.py --xlsx /tmp/bidq/人员资质清单.xlsx --unit 镇江分公司 --keyword CISP
  python3 ledger-query.py --xlsx /tmp/bidq/人员资质清单.xlsx --person 殷新宇
  python3 ledger-query.py --xlsx /tmp/bidq/人员资质清单.xlsx --expiry-within 90 --include-expired
  python3 ledger-query.py --xlsx /tmp/bidq/企业资质清单.xlsx --cert CNITSEC --json

本脚本只读取本地 xlsx，不访问网络；需先下载清单文件。
"""

import argparse
import datetime
import json
import sys

try:
    import openpyxl
except ImportError:
    print("ERROR: 需要 openpyxl（pip install openpyxl）", file=sys.stderr)
    sys.exit(2)


DATE_FORMATS = ("%Y-%m-%d", "%Y/%m/%d", "%Y.%m.%d", "%Y年%m月%d日")
NON_DATE_VALUES = {"", "长期", "长期有效", "未识别", "无"}


def header_label(header, seen):
    """重复表头按「列名#2」命名，避免按位置/字典覆盖串列。"""
    if header in seen:
        seen[header] += 1
        return f"{header}#{seen[header]}"
    seen[header] = 1
    return header


def load_rows(xlsx_path):
    wb = openpyxl.load_workbook(xlsx_path, data_only=True)
    ws = wb[wb.sheetnames[0]]
    raw = list(ws.iter_rows(values_only=True))
    if not raw:
        return [], []

    seen = {}
    headers = []
    for cell in raw[0]:
        text = "" if cell is None else str(cell).strip()
        headers.append(header_label(text, seen))

    rows = []
    for values in raw[1:]:
        cells = list(values) + [None] * (len(headers) - len(values))
        if all(c is None or str(c).strip() == "" for c in cells):
            continue
        rows.append({headers[i]: cells[i] for i in range(len(headers))})
    return headers, rows


def to_text(value):
    if value is None:
        return ""
    if isinstance(value, datetime.datetime):
        return value.date().isoformat()
    if isinstance(value, datetime.date):
        return value.isoformat()
    return str(value)


def parse_date(value):
    if value is None:
        return None
    if isinstance(value, datetime.datetime):
        return value.date()
    if isinstance(value, datetime.date):
        return value
    text = str(value).strip()
    if text in NON_DATE_VALUES:
        return None
    for fmt in DATE_FORMATS:
        try:
            return datetime.datetime.strptime(text, fmt).date()
        except ValueError:
            continue
    return None


def row_text(row):
    return " ".join(to_text(v) for v in row.values())


def any_col_match(row, predicate):
    return any(predicate(header) and to_text(value).strip() != ""
               for header, value in row.items())


def main():
    ap = argparse.ArgumentParser(description="只读查询招投标 Excel 台账")
    ap.add_argument("--xlsx", required=True, help="本地清单 xlsx 路径")
    ap.add_argument("--category", default="", help="台账类别名（仅用于输出标注）")
    ap.add_argument("--keyword", default="", help="全列关键字（不区分大小写，子串匹配）")
    ap.add_argument("--unit", default="", help="单位/主体关键字（匹配单位、甲方、乙方、招标/投标主体等列）")
    ap.add_argument("--person", default="", help="人员关键字（匹配姓名、项目经理、成员名单列）")
    ap.add_argument("--cert", default="", help="证书/合同/项目编号关键字（匹配相应编号列）")
    ap.add_argument("--expiry-within", type=int, default=None, metavar="DAYS",
                    help="有效期在 N 天内到期（仅对合法日期的『有效期至』生效）")
    ap.add_argument("--include-expired", action="store_true",
                    help="配合 --expiry-within，一并包含已过期行")
    ap.add_argument("--expired", action="store_true", help="只看已过期行（按当前日期）")
    ap.add_argument("--json", action="store_true", help="输出 JSON")
    ap.add_argument("--max-rows", type=int, default=0, help="最多输出多少行（0=不限）")
    ap.add_argument("--list-columns", action="store_true", help="只打印列名")
    args = ap.parse_args()

    try:
        headers, rows = load_rows(args.xlsx)
    except Exception as exc:
        print(f"ERROR: 无法读取 xlsx: {exc}", file=sys.stderr)
        sys.exit(2)

    if args.list_columns:
        print("\n".join(headers))
        return

    today = datetime.date.today()
    expiry_col = "有效期至" if "有效期至" in headers else None

    if args.expiry_within is not None and expiry_col is None:
        print("ERROR: 本清单没有『有效期至』列，不能使用 --expiry-within。", file=sys.stderr)
        sys.exit(2)
    if args.expired and expiry_col is None:
        print("ERROR: 本清单没有『有效期至』列，不能使用 --expired。", file=sys.stderr)
        sys.exit(2)

    kw = args.keyword.lower()
    unit = args.unit.lower()
    person = args.person.lower()
    cert = args.cert.lower()

    def is_unit_col(h):
        return any(k in h for k in ("单位", "主体", "甲方", "乙方"))

    def is_person_col(h):
        return any(k in h for k in ("姓名", "项目经理", "成员名单"))

    def is_cert_col(h):
        return any(k in h for k in ("证书编号", "合同编号", "项目编号"))

    matched = []
    for row in rows:
        if kw and kw not in row_text(row).lower():
            continue
        if unit and not any_col_match(
                row, lambda h: is_unit_col(h) and unit in to_text(row.get(h, "")).lower()):
            continue
        if person and not any_col_match(
                row, lambda h: is_person_col(h) and person in to_text(row.get(h, "")).lower()):
            continue
        if cert and not any_col_match(
                row, lambda h: is_cert_col(h) and cert in to_text(row.get(h, "")).lower()):
            continue

        if expiry_col is not None and (args.expiry_within is not None or args.expired):
            expiry = parse_date(row.get(expiry_col))
            if expiry is None:
                continue
            if args.expired:
                if expiry >= today:
                    continue
            elif args.expiry_within is not None:
                if expiry < today:
                    if not args.include_expired:
                        continue
                elif (expiry - today).days > args.expiry_within:
                    continue

        matched.append(row)

    if args.max_rows and args.max_rows > 0:
        shown = matched[: args.max_rows]
    else:
        shown = matched

    if args.json:
        payload = {
            "source": args.xlsx,
            "category": args.category,
            "total_rows": len(rows),
            "matched_rows": len(matched),
            "shown_rows": len(shown),
            "filters": {
                "keyword": args.keyword,
                "unit": args.unit,
                "person": args.person,
                "cert": args.cert,
                "expiry_within": args.expiry_within,
                "include_expired": args.include_expired,
                "expired": args.expired,
            },
            "rows": [{h: to_text(r.get(h, "")) for h in headers} for r in shown],
        }
        print(json.dumps(payload, ensure_ascii=False, indent=2))
        return

    scope = args.category or args.xlsx
    print(f"台账: {scope}")
    print(f"总行数: {len(rows)}  命中: {len(matched)}  输出: {len(shown)}")
    if args.expiry_within is not None:
        print(f"有效期筛选: 未来 {args.expiry_within} 天内到期"
              + ("（含已过期）" if args.include_expired else "")
              + f"  基准日期: {today.isoformat()}")
    if args.expired:
        print(f"有效期筛选: 已过期  基准日期: {today.isoformat()}")

    for idx, row in enumerate(shown, start=1):
        print(f"\n--- 命中 #{idx} ---")
        for header in headers:
            print(f"{header}: {to_text(row.get(header, ''))}")


if __name__ == "__main__":
    main()
