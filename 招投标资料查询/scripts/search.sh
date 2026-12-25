#!/usr/bin/env bash
# Search a JSONL snapshot (produced by recursive-walk.sh) for filenames.
#
# Usage:
#   search.sh SNAPSHOT KEYWORD [--regex] [--path PATH] [--min-size BYTES]
#                            [--max-size BYTES] [--ext EXT] [--limit N]
#
# Arguments:
#   SNAPSHOT   Path to the JSONL file produced by recursive-walk.sh
#   KEYWORD    Plain substring (case-insensitive) or regex pattern (--regex)
#
# Options:
#   --regex        Treat KEYWORD as a regular expression (otherwise substring)
#   --path PATH    Only match entries whose parent_dir starts with PATH
#   --min-size N   Minimum file size in bytes
#   --max-size N   Maximum file size in bytes
#   --ext EXT      Only entries whose name ends with .EXT (case-insensitive, no dot)
#   --limit N      Print at most N matching lines (default: unlimited)
#
# Examples:
#   search.sh repo_walk.jsonl 镇江
#   search.sh repo_walk.jsonl '资质' --path /企业资质
#   search.sh repo_walk.jsonl '^[0-9]{4}-' --regex
#   search.sh repo_walk.jsonl '' --ext pdf --min-size 1048576

set -euo pipefail

if [[ $# -lt 2 ]]; then
  echo "Usage: $0 SNAPSHOT KEYWORD [--regex] [--path PATH] [--min-size BYTES] [--max-size BYTES] [--ext EXT] [--limit N]" >&2
  exit 2
fi

SNAPSHOT="$1"
KEYWORD="$2"
shift 2

USE_REGEX=0
PATH_FILTER=""
MIN_SIZE=""
MAX_SIZE=""
EXT=""
LIMIT=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --regex)     USE_REGEX=1; shift ;;
    --path)      PATH_FILTER="$2"; shift 2 ;;
    --min-size)  MIN_SIZE="$2"; shift 2 ;;
    --max-size)  MAX_SIZE="$2"; shift 2 ;;
    --ext)       EXT="$2"; shift 2 ;;
    --limit)     LIMIT="$2"; shift 2 ;;
    *) echo "Unknown option: $1" >&2; exit 2 ;;
  esac
done

if [[ ! -r "$SNAPSHOT" ]]; then
  echo "ERROR: snapshot file not readable: $SNAPSHOT" >&2
  exit 2
fi

for n in "$MIN_SIZE" "$MAX_SIZE" "$LIMIT"; do
  if [[ -n "$n" && ! "$n" =~ ^[0-9]+$ ]]; then
    echo "ERROR: numeric option expected, got: $n" >&2
    exit 2
  fi
done

if command -v jq >/dev/null 2>&1; then
  TMP=$(mktemp)
  trap 'rm -f "$TMP"' EXIT

  # Note: all values are passed via --arg/--argjson. The filter is static,
  # so keyword text can never be interpreted as code (no eval).
  jq -c \
    --arg kw "$KEYWORD" \
    --argjson rx "$USE_REGEX" \
    --arg path "$PATH_FILTER" \
    --arg min "$MIN_SIZE" \
    --arg max "$MAX_SIZE" \
    --arg ext "$EXT" \
    '
    . as $it
    | ($it.name // "") as $name
    | (if $rx == 1 then ($name | test($kw))
       else ($name | ascii_downcase | contains($kw | ascii_downcase)) end) as $m0
    | (($path == "") or (($it.parent_dir // "") | startswith($path))) as $m1
    | (($min == "") or (($it.size // 0) >= ($min | tonumber))) as $m2
    | (($max == "") or (($it.size // 0) <= ($max | tonumber))) as $m3
    | (($ext == "") or ($name | ascii_downcase | endswith("." + ($ext | ascii_downcase)))) as $m4
    | select($m0 and $m1 and $m2 and $m3 and $m4)
    ' "$SNAPSHOT" > "$TMP"

  if [[ -n "$LIMIT" ]]; then
    head -n "$LIMIT" "$TMP"
  else
    cat "$TMP"
  fi
elif command -v python3 >/dev/null 2>&1; then
  echo "WARNING: jq not installed, falling back to python3." >&2
  python3 - "$SNAPSHOT" "$KEYWORD" "$USE_REGEX" "$PATH_FILTER" "$MIN_SIZE" "$MAX_SIZE" "$EXT" "$LIMIT" <<'PY'
import json, re, sys

snapshot, keyword, use_regex = sys.argv[1], sys.argv[2], sys.argv[3] == "1"
path_filter = sys.argv[4] or None
min_size    = int(sys.argv[5]) if sys.argv[5] else None
max_size    = int(sys.argv[6]) if sys.argv[6] else None
ext         = (sys.argv[7] or "").lower().lstrip(".") or None
limit       = int(sys.argv[8]) if sys.argv[8] else None

if use_regex:
    pat = re.compile(keyword)
    match = lambda s: bool(pat.search(s or ""))
else:
    kw = keyword.lower()
    match = lambda s: kw in (s or "").lower()

n = 0
with open(snapshot, "r", encoding="utf-8", errors="replace") as fh:
    for line in fh:
        line = line.strip()
        if not line:
            continue
        try:
            item = json.loads(line)
        except json.JSONDecodeError:
            continue
        name = item.get("name", "") or ""
        if not match(name):
            continue
        if path_filter and not (item.get("parent_dir", "") or "").startswith(path_filter):
            continue
        if ext and not name.lower().endswith("." + ext):
            continue
        size = item.get("size", 0) or 0
        if min_size is not None and size < min_size:
            continue
        if max_size is not None and size > max_size:
            continue
        print(json.dumps(item, ensure_ascii=False))
        n += 1
        if limit and n >= limit:
            break
PY
else
  echo "WARNING: neither jq nor python3 found; using grep. Only plain substring + --path are reliable." >&2
  if [[ $USE_REGEX -eq 1 ]]; then
    grep -E -i -- "$KEYWORD" "$SNAPSHOT" || true
  else
    grep -F -i -- "$KEYWORD" "$SNAPSHOT" || true
  fi \
    | { [[ -n "$PATH_FILTER" ]] && grep -F -- "$PATH_FILTER" || cat; }
fi
