#!/usr/bin/env bash
set -eu

python -m uvicorn app.main:app --app-dir /app/optimizer --host 127.0.0.1 --port 8000 --workers 1 &
optimizer=$!
api=''
shutdown() {
  kill "$optimizer" ${api:+"$api"} 2>/dev/null || true
  wait || true
}
trap shutdown EXIT
trap 'exit 0' TERM INT

for attempt in {1..60}; do
  kill -0 "$optimizer"
  if python -c 'from urllib.request import urlopen; urlopen("http://127.0.0.1:8000/health", timeout=1)' 2>/dev/null; then
    break
  fi
  if [[ "$attempt" == 60 ]]; then exit 1; fi
  sleep 1
done

node /app/backend/src/server.js &
api=$!
wait -n "$api" "$optimizer"
exit 1
