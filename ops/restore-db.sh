#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -ne 1 ]; then
  printf 'Usage: %s <backup.sql.gz>\n' "$0" >&2
  exit 1
fi

cd "$(dirname "$0")/.."
gunzip -c "$1" | docker compose exec -T db sh -c \
  'exec mysql -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"'
printf 'Restored %s\n' "$1"
