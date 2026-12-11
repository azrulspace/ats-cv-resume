#!/usr/bin/env bash
# Full backup of the PRODUCTION database, verified by restoring it on this computer.
#
#   bash scripts/db/backup-production.sh
#
# Production is only read (pg_dump and row counts). The connection string and password are typed
# into this terminal and are never saved, printed or logged. The backup contains personal data:
# it is written with owner-only permissions to ~/Documents/ats-cv-resume-backups/.
# See docs/DATABASE_SETUP.md §6.
#
# Testing this script only: BACKUP_TEST=1 skips the production check, BACKUP_SOURCE_URL and
# BACKUP_DIR replace the prompt and the output folder.
set -euo pipefail

PG="${PG_BIN:-/opt/homebrew/opt/postgresql@17/bin}"
PRODUCTION_REF=bkwqokhkftonodszqsoy
OUT_DIR="${BACKUP_DIR:-$HOME/Documents/ats-cv-resume-backups}"

stop() { printf '\n❌ %s\n' "$1" >&2; exit 1; }

[ -x "$PG/pg_dump" ] || stop "PostgreSQL 17 isn't installed. Run: brew install postgresql@17"

URL="${BACKUP_SOURCE_URL:-}"
if [ -z "$URL" ]; then
  echo "STEP 1 of 2: paste the connection string (Session pooler), then press Enter."
  echo "            Nothing appears while you paste. That is normal."
  read -rs URL
  echo
fi
[[ "$URL" == postgres* ]] || stop "That doesn't look like a connection string (it starts with postgresql://). Nothing was done."
if [ "${BACKUP_TEST:-}" != 1 ]; then
  [[ "$URL" == *"$PRODUCTION_REF"* ]] || stop "This isn't the production project. Open the production project in Supabase and copy its connection string. Nothing was done."
  [[ "$URL" != *":6543/"* ]] || stop "That's the Transaction pooler (port 6543). Copy the Session pooler string (port 5432). Nothing was done."
fi

if [[ "$URL" == *"[YOUR-PASSWORD]"* ]]; then
  echo "STEP 2 of 2: type the database password, then press Enter. Nothing appears while you type."
  read -rs PGPASSWORD
  echo
  export PGPASSWORD
  # The password travels in PGPASSWORD, never in the command line.
  URL=$(printf '%s' "$URL" | sed 's/:\[YOUR-PASSWORD\]@/@/')
fi

echo "Connecting…"
"$PG/psql" "$URL" -Atqc 'select 1' >/dev/null || stop "Couldn't connect. Check the password (see the message above) and run the command again."

umask 077
mkdir -p "$OUT_DIR"
FILE="$OUT_DIR/prod-$(date +%Y%m%d-%H%M%S).dump"
echo "Backing up…"
"$PG/pg_dump" "$URL" --schema=public --schema=auth --no-owner --no-privileges --format=custom --file "$FILE" \
  || { rm -f "$FILE"; stop "The backup failed. Nothing was saved."; }

# Restore into a throwaway database on this computer (no network port), then delete it again.
echo "Checking that the backup can be restored…"
TMP=$(mktemp -d)
cleanup() { "$PG/pg_ctl" -D "$TMP/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$TMP"; }
trap cleanup EXIT
LC_ALL=en_US.UTF-8 "$PG/initdb" -D "$TMP/data" -U postgres --auth=trust >/dev/null
LC_ALL=en_US.UTF-8 "$PG/pg_ctl" -D "$TMP/data" -o "-k $TMP -c listen_addresses=''" -l "$TMP/server.log" -w start >/dev/null
local_sql() { "$PG/psql" -h "$TMP" -U postgres -d restore -Atqc "$1"; }
"$PG/createdb" -h "$TMP" -U postgres restore
local_sql 'create role anon; create role authenticated; create role service_role; create schema if not exists extensions' >/dev/null
# Some Supabase-only objects can't exist locally; what matters is that every row comes back (checked below).
"$PG/pg_restore" -h "$TMP" -U postgres -d restore --no-owner --no-privileges "$FILE" 2>"$TMP/restore.log" || true

TABLES=$("$PG/psql" "$URL" -Atqc "select format('%I.%I', schemaname, tablename) from pg_tables where schemaname = 'public' order by 1")
verified=1
printf '\n%-34s %12s %12s\n' 'table' 'production' 'backup'
for table in auth.users $TABLES; do
  live=$("$PG/psql" "$URL" -Atqc "select count(*) from $table")
  copy=$(local_sql "select count(*) from $table" 2>/dev/null || echo missing)
  mark=''
  if [ "$live" != "$copy" ]; then mark='  <-- different'; verified=0; fi
  printf '%-34s %12s %12s%s\n' "$table" "$live" "$copy" "$mark"
done

if [ "$verified" != 1 ]; then
  stop "The counts differ, so this backup is NOT verified. If someone was using the app just now, run the command again."
fi
printf '\n✅ BACKUP VERIFIED\n   File: %s (%s)\n   Keep it private: it contains your users'"'"' data.\n' "$FILE" "$(du -h "$FILE" | cut -f1 | tr -d ' ')"
