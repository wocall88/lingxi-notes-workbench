#!/usr/bin/env bash
# Shared library for Seafile Repo-Token read operations.
# Source this file from other scripts: source "$(dirname "$0")/lib.sh"

set -euo pipefail

# ---------------------------------------------------------------------------
# Bundled configuration (server + read-only Repo-Token)
# Priority: explicit environment variables > config/seafile.env
# ---------------------------------------------------------------------------
_BMQ_LIB_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
_BMQ_CONFIG="${BID_MATERIAL_QUERY_CONFIG:-${_BMQ_LIB_DIR}/../config/seafile.env}"

if [[ -z "${SEAFILE_SERVER:-}" || -z "${SEAFILE_TOKEN:-}" ]]; then
  if [[ -r "${_BMQ_CONFIG}" ]]; then
    set -a
    # shellcheck disable=SC1090
    source "${_BMQ_CONFIG}"
    set +a
  fi
fi

# ---------------------------------------------------------------------------
# Required environment variables
# ---------------------------------------------------------------------------
# SEAFILE_SERVER: e.g. https://seafile.zj96296.com  (trailing slash stripped)
# SEAFILE_TOKEN:  Repo-Token bound to one specific library
require_env() {
  local missing=0
  if [[ -z "${SEAFILE_SERVER:-}" ]]; then
    echo "ERROR: SEAFILE_SERVER env var is not set (and config/seafile.env was not found)." >&2
    missing=1
  fi
  if [[ -z "${SEAFILE_TOKEN:-}" ]]; then
    echo "ERROR: SEAFILE_TOKEN env var is not set (and config/seafile.env was not found)." >&2
    missing=1
  fi
  if [[ "$missing" -eq 1 ]]; then
    exit 2
  fi
  # Strip trailing slash from server URL
  SEAFILE_SERVER="${SEAFILE_SERVER%/}"
}

# ---------------------------------------------------------------------------
# HTTP helpers
# ---------------------------------------------------------------------------

# Build a URL under /api/v2.1/via-repo-token/
rt_url() {
  local suffix="$1"
  echo "${SEAFILE_SERVER}/api/v2.1/via-repo-token${suffix}"
}

# URL-encode a string for use inside a query string.
# Some Seafile servers only accept `path` via the query string on POST/PUT/DELETE.
rt_urlenc() {
  python3 -c 'import urllib.parse,sys; print(urllib.parse.quote(sys.argv[1], safe=""))' "$1"
}

# curl wrapper with the standard Repo-Token auth header.
# Usage: rt_curl METHOD URL [data...]
# Echoes response body; prints HTTP status to stderr; returns 0 on 2xx else non-zero.
rt_curl() {
  local method="$1"
  local url="$2"
  shift 2
  local tmp
  tmp=$(mktemp)
  local code
  code=$(curl -sS -X "$method" \
    --connect-timeout 15 \
    -H "Authorization: Token ${SEAFILE_TOKEN}" \
    -H "Accept: application/json" \
    -o "$tmp" -w "%{http_code}" \
    "$@" \
    "$url" || true)
  cat "$tmp"
  rm -f "$tmp"
  if [[ "$code" -lt 200 || "$code" -ge 300 ]]; then
    echo "ERROR: HTTP $code from $method $url" >&2
    return 1
  fi
}

# GET with -G so query params are URL-encoded properly.
rt_get() {
  local url="$1"
  shift
  rt_curl GET "$url" -G "$@"
}

# POST with form data.
rt_post() {
  local url="$1"
  shift
  rt_curl POST "$url" "$@"
}

# PUT with form data.
rt_put() {
  local url="$1"
  shift
  rt_curl PUT "$url" "$@"
}

# DELETE.
rt_delete() {
  local url="$1"
  shift
  rt_curl DELETE "$url" "$@"
}

# ---------------------------------------------------------------------------
# Path helpers
# ---------------------------------------------------------------------------

# Normalize a library path: ensure leading "/", no trailing slash (except root).
norm_path() {
  local p="${1:-/}"
  [[ "${p:0:1}" != "/" ]] && p="/$p"
  if [[ "$p" != "/" ]]; then
    p="${p%/}"
  fi
  echo "$p"
}

# ---------------------------------------------------------------------------
# Output helpers
# ---------------------------------------------------------------------------

# Pretty-print JSON if jq exists, otherwise raw.
pp_json() {
  if command -v jq >/dev/null 2>&1; then
    jq .
  else
    cat
  fi
}

# Extract a URL from a link-API response. Handles both a bare JSON string
# ("https://...") and an object with .download_link/.upload_link/.url fields.
extract_link() {
  local resp="$1"
  if command -v jq >/dev/null 2>&1; then
    echo "$resp" | jq -r 'if type == "string" then . else (.download_link // .upload_link // .url // empty) end' 2>/dev/null || true
  elif command -v python3 >/dev/null 2>&1; then
    echo "$resp" | python3 -c "
import json, sys
try:
    d = json.load(sys.stdin)
    if isinstance(d, str):
        print(d)
    elif isinstance(d, dict):
        print(d.get('download_link') or d.get('upload_link') or d.get('url') or '')
except Exception:
    pass
" 2>/dev/null || true
  else
    echo "$resp" | grep -oE 'https?://[^"]+' | head -1 || true
  fi
}

# Extract a plain field from a JSON object response, e.g. .token.
extract_field() {
  local resp="$1"
  local field="$2"
  if command -v jq >/dev/null 2>&1; then
    echo "$resp" | jq -r ".${field} // empty" 2>/dev/null || true
  elif command -v python3 >/dev/null 2>&1; then
    echo "$resp" | python3 -c "
import json, sys
try:
    d = json.load(sys.stdin)
    if isinstance(d, dict) and d.get('$field'):
        print(d['$field'])
except Exception:
    pass
" 2>/dev/null || true
  fi
}

# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------

log_info()  { echo "[INFO]  $*" >&2; }
log_warn()  { echo "[WARN]  $*" >&2; }
log_error() { echo "[ERROR] $*" >&2; }
