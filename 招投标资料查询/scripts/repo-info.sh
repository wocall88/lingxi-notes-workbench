#!/usr/bin/env bash
# Get library (repository) information bound to the Repo-Token.
# Usage: repo-info.sh
# Output: JSON with repo_id, repo_name, size, file_count, last_modified, etc.

source "$(dirname "$0")/lib.sh"
require_env

rt_get "$(rt_url '/repo-info/')" | pp_json
