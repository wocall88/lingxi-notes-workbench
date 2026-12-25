#!/usr/bin/env bash
# Download a file from the library to a local path.
#
# Usage:
#   download-file.sh REMOTE_PATH [LOCAL_PATH]
#
# Arguments:
#   REMOTE_PATH  Full path inside the library, e.g. /人员资质/xxx.pdf
#   LOCAL_PATH   Where to save the file. Defaults to the basename of
#                REMOTE_PATH in the current directory.

source "$(dirname "$0")/lib.sh"
require_env

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 REMOTE_PATH [LOCAL_PATH]" >&2
  exit 2
fi

REMOTE=$(norm_path "$1")
LOCAL="${2:-$(basename "$REMOTE")}"

log_info "Downloading '${REMOTE}' -> '${LOCAL}'"

DLINK_RESP=$(rt_get "$(rt_url '/download-link/')" \
  --data-urlencode "path=${REMOTE}")
# Response may be a bare JSON string ("https://...") or an object with a field.
DLINK=$(extract_link "$DLINK_RESP")
DLINK=${DLINK%/}

if [[ -z "$DLINK" ]]; then
  log_error "Failed to obtain download link. Response was:"
  echo "$DLINK_RESP" >&2
  exit 1
fi

curl -fSL --retry 3 --connect-timeout 15 -o "$LOCAL" \
  -H "Authorization: Token ${SEAFILE_TOKEN}" \
  "$DLINK"

log_info "Saved to ${LOCAL}"
