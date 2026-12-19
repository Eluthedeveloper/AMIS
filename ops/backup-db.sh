#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
mkdir -p backups
timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
file="backups/bva-${timestamp}.sql.gz"

docker compose exec -T db sh -c \
  'exec mysqldump --single-transaction --quick --routines --triggers --events -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"' \
  | gzip > "$file"

find backups -type f -name 'bva-*.sql.gz' -mtime +14 -delete
printf 'Wrote %s\n' "$file"
