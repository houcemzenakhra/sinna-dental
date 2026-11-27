#!/bin/sh
# Nightly logical backup at 02:00 Algiers time (01:00 UTC), kept BACKUP_KEEP_DAYS days.
# With BACKUP_PASSPHRASE set, dumps are encrypted with AES-256 (openssl) before touching the disk.
set -eu
apk add --no-cache openssl >/dev/null 2>&1 || true
while true; do
  now=$(date -u +%H%M)
  if [ "$now" = "0100" ] || [ ! -f /backups/.first-run-done ]; then
    f="/backups/sinna-$(date -u +%Y%m%d-%H%M).dump"
    if [ -n "${BACKUP_PASSPHRASE:-}" ]; then
      pg_dump -Fc | openssl enc -aes-256-cbc -pbkdf2 -salt -pass env:BACKUP_PASSPHRASE -out "$f.enc"
    else
      pg_dump -Fc -f "$f"
    fi
    touch /backups/.first-run-done
    find /backups -name 'sinna-*.dump*' -mtime +"${BACKUP_KEEP_DAYS:-14}" -delete
    echo "backup written: $f"
    sleep 61
  fi
  sleep 30
done
