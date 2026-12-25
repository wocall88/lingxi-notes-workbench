#!/usr/bin/env bash
# Recursively walk one or more directories and dump every entry's metadata
# into a JSON-Lines snapshot file (one JSON object per line).
#
# Usage:
#   recursive-walk.sh [OUTPUT_FILE] [TYPE] [PATH...]
#
# Arguments:
#   OUTPUT_FILE  Where to append JSONL records. Default: ./repo_walk.jsonl
#   TYPE         "f" (files only) or "d" (dirs only). Default: "f".
#   PATH...      One or more paths to walk. Default: "/" (root).
#
# Examples:
#   recursive-walk.sh
#   recursive-walk.sh all.jsonl
#   recursive-walk.sh all.jsonl f / /archive
#   recursive-walk.sh docs.jsonl f /docs /reports
#   recursive-walk.sh docs.jsonl /docs            # TYPE omitted, defaults to f
#
# Notes:
# - Each call appends to OUTPUT_FILE; delete it first for a fresh snapshot.
# - For large libraries, walk one top-level directory per call (resumable).

source "$(dirname "$0")/lib.sh"
require_env

OUT="${1:-./repo_walk.jsonl}"
shift || true

TYPE="f"
if [[ $# -gt 0 && ( "$1" == "f" || "$1" == "d" ) ]]; then
  TYPE="$1"
  shift
fi

PATHS=("$@")
[[ ${#PATHS[@]} -eq 0 ]] && PATHS=("/")

touch "$OUT"

for p in "${PATHS[@]}"; do
  P=$(norm_path "$p")
  URL=$(rt_url "/dir/")
  log_info "Walking ${P} -> ${OUT}"

  BODY=$(rt_get "$URL" \
    --data-urlencode "path=${P}" \
    --data-urlencode "recursive=1" \
    --data-urlencode "type=${TYPE}")

  if command -v jq >/dev/null 2>&1; then
    printf '%s\n' "$BODY" | jq -c '.dirent_list[]? // empty' >> "$OUT"
  elif command -v python3 >/dev/null 2>&1; then
    printf '%s' "$BODY" | python3 -c '
import json, sys
try:
    d = json.loads(sys.stdin.read())
except Exception:
    sys.exit(0)
for item in d.get("dirent_list", []) or []:
    print(json.dumps(item, ensure_ascii=False))
' >> "$OUT"
  else
    log_warn "Neither jq nor python3 found; writing raw JSON (snapshot will not be valid JSONL)"
    printf '%s\n' "$BODY" >> "$OUT"
  fi

  sleep 0.2  # be polite to the server
done

COUNT=$(wc -l < "$OUT" | tr -d ' ')
log_info "Done. ${COUNT} records in ${OUT}"
