#!/usr/bin/env bash
# LOCAL DB ONLY. Seeds (or with `remove`, deletes) the multi-month PED used to check the calendar navigation.
# Re-runnable. Only touches rows with the fixed ids ca1e*.
set -euo pipefail
cd "$(dirname "$0")/.."/..
docker inspect pzn-postgres >/dev/null 2>&1 || { echo "pzn-postgres is not running (neptive/dev/stack.sh up)"; exit 1; }
VAR=()
[ "${1:-}" = remove ] && VAR=(-v remove=1)
docker exec -i pzn-postgres psql -U postiz-app -d "${PZN_DB:-postiz-db}" -v ON_ERROR_STOP=1 -P pager=off "${VAR[@]}" < neptive/dev/seed-calendar.sql
echo "agency view:  http://localhost:4200/agency/fd131113-859b-4d55-9567-4c4d4ce68352/ped"
