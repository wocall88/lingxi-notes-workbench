#!/usr/bin/env bash
# List items in a directory of the library bound to the Repo-Token.
#
# Usage:
#   list-dir.sh PATH [TYPE] [RECURSIVE]
#
# Arguments:
#   PATH       Library path. Defaults to "/" (root). No trailing slash.
#   TYPE       Optional. "f" = files only, "d" = dirs only. Default = both.
#   RECURSIVE  Optional. "1" = recursive, "0" = single-level. Default = 0.
#
# Examples:
#   list-dir.sh /
#   list-dir.sh /人员资质 f
#   list-dir.sh /人员资质 f 1

source "$(dirname "$0")/lib.sh"
require_env

PATH_ARG=$(norm_path "${1:-/}")
TYPE="${2:-}"
RECURSIVE="${3:-0}"

URL=$(rt_url "/dir/")
ARGS=(--data-urlencode "path=${PATH_ARG}" --data-urlencode "recursive=${RECURSIVE}")
[[ -n "$TYPE" ]] && ARGS+=(--data-urlencode "type=${TYPE}")

rt_get "$URL" "${ARGS[@]}" | pp_json
