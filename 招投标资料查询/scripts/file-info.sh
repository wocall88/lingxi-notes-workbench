#!/usr/bin/env bash
# Get metadata of a single file inside the library.
# Usage: file-info.sh REMOTE_PATH
# Output: JSON with file id, size, mtime, etc.

source "$(dirname "$0")/lib.sh"
require_env

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 REMOTE_PATH" >&2
  exit 2
fi

REMOTE=$(norm_path "$1")

rt_get "$(rt_url '/file/')" \
  --data-urlencode "path=${REMOTE}" \
  | pp_json
