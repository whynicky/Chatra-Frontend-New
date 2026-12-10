#!/usr/bin/env bash
set -euo pipefail

DEMO_DIR="$(cd "$(dirname "$0")" && pwd)"
FRONT_DIR="$(cd "$DEMO_DIR/.." && pwd)"
CHATRA_ROOT="$(cd "$FRONT_DIR/.." && pwd)"
BACKEND_DIR="$CHATRA_ROOT/App-Backend-with-avatar"
PGDATA="/private/tmp/chatra-demo-pgdata"
PGLOG="/private/tmp/chatra-demo-postgres.log"
API_LOG="/private/tmp/chatra-demo-api.log"
WEB_LOG="/private/tmp/chatra-demo-nuxt.log"
API_PIDFILE="$DEMO_DIR/.cache/api.pid"
DATABASE_URL="postgresql://chatra_demo@127.0.0.1:55432/chatra_demo"
API_URL="${CHATRA_API_URL:-http://127.0.0.1:8000}"
WEB_URL="${CHATRA_BASE_URL:-http://127.0.0.1:3000}"
PYTHON="$BACKEND_DIR/venv/bin/python3"

export DATABASE_URL
export APP_ENV=development
export APP_BASE_URL="$API_URL"
export CORS_ORIGINS="http://localhost:3000,http://127.0.0.1:3000"
export UPLOAD_DIR="/private/tmp/chatra-demo-uploads"
export CHATRA_API_URL="$API_URL"
export CHATRA_BASE_URL="$WEB_URL"

mkdir -p "$DEMO_DIR/.cache" "$UPLOAD_DIR"
mkdir -p "$DEMO_DIR/remotion/public/captures"
rm -f "$DEMO_DIR/remotion/public/captures/scene-"*.webm "$DEMO_DIR/remotion/public/captures/page@"*.webm
rm -rf "$DEMO_DIR/remotion/public/captures-60"

# Close a previous demo API so its PostgreSQL pool does not keep the disposable
# database open during the rebuild. Refuse to stop an unrelated listener.
if curl --silent --fail "$API_URL/health" >/dev/null 2>&1; then
  API_PID=""
  if [[ -f "$API_PIDFILE" ]]; then API_PID="$(cat "$API_PIDFILE")"; fi
  if [[ -z "$API_PID" ]]; then
    API_PID="$(lsof -nP -tiTCP:8000 -sTCP:LISTEN | head -n 1 || true)"
    API_COMMAND="$(ps -p "$API_PID" -o command= 2>/dev/null || true)"
    case "$API_COMMAND" in
      *"App-Backend-with-avatar/venv/"*) ;;
      *) echo "Порт 8000 занят процессом, который не опознан как локальный Chatra API; база не изменена." >&2; exit 1 ;;
    esac
  fi
  if [[ -n "$API_PID" ]] && kill -0 "$API_PID" 2>/dev/null; then
    kill "$API_PID"
    for n in $(seq 1 20); do
      if ! kill -0 "$API_PID" 2>/dev/null; then break; fi
      sleep 1
    done
    if kill -0 "$API_PID" 2>/dev/null; then kill -9 "$API_PID"; fi
  fi
  rm -f "$API_PIDFILE"
fi

if ! pg_isready -h 127.0.0.1 -p 55432 -U chatra_demo >/dev/null 2>&1; then
  if [[ ! -f "$PGDATA/PG_VERSION" ]]; then
    mkdir -p "$PGDATA"
    initdb -D "$PGDATA" -U chatra_demo -A trust -E UTF8 --no-locale
  fi
  pg_ctl -D "$PGDATA" -o "-p 55432 -h 127.0.0.1" -l "$PGLOG" start
fi

for n in $(seq 1 25); do
  if pg_isready -h 127.0.0.1 -p 55432 -U chatra_demo >/dev/null 2>&1; then break; fi
  sleep 1
done
pg_isready -h 127.0.0.1 -p 55432 -U chatra_demo >/dev/null

# This database name and loopback port are hard-coded into the seed guard.
# Only the disposable demo database is recreated.
dropdb --if-exists --host=127.0.0.1 --port=55432 --username=chatra_demo chatra_demo
createdb --host=127.0.0.1 --port=55432 --username=chatra_demo chatra_demo
"$PYTHON" "$BACKEND_DIR/scripts/init_local_db.py"
"$PYTHON" "$BACKEND_DIR/scripts/demo_seed.py" --accounts-only

if ! curl --silent --fail "$API_URL/health" >/dev/null; then
  (
    cd "$BACKEND_DIR"
    nohup env DATABASE_URL="$DATABASE_URL" APP_ENV=development APP_BASE_URL="$API_URL" CORS_ORIGINS="$CORS_ORIGINS" UPLOAD_DIR="$UPLOAD_DIR" "$BACKEND_DIR/venv/bin/uvicorn" main:app --host 127.0.0.1 --port 8000 >"$API_LOG" 2>&1 </dev/null &
    echo $! >"$API_PIDFILE"
  )
fi

for n in $(seq 1 45); do
  if curl --silent --fail "$API_URL/health" >/dev/null; then break; fi
  sleep 1
done
curl --silent --fail "$API_URL/health" >/dev/null
curl --silent --fail "$API_URL/api/auth/csrf" >/dev/null

if ! curl --silent --fail "$WEB_URL/org" >/dev/null; then
  (cd "$FRONT_DIR" && nohup env NUXT_PUBLIC_API_BASE="$API_URL/api" npm run dev -- --host 127.0.0.1 --port 3000 >"$WEB_LOG" 2>&1 </dev/null & echo $! >"$DEMO_DIR/.cache/frontend.pid")
fi

for n in $(seq 1 60); do
  if curl --silent --fail "$WEB_URL/org" >/dev/null; then break; fi
  sleep 1
done
curl --silent --fail "$WEB_URL/org" >/dev/null

node "$DEMO_DIR/scripts/record.mjs"
node "$DEMO_DIR/scripts/normalize-captures.mjs"
node "$DEMO_DIR/scripts/synthesize.mjs"

if [[ ! -x "$DEMO_DIR/remotion/node_modules/.bin/remotion" ]]; then
  (cd "$DEMO_DIR/remotion" && npm install --no-audit --no-fund)
fi

(cd "$DEMO_DIR/remotion" && CHATRA_SITE_URL="${CHATRA_SITE_URL:-https://chatra.aican.cloud}" npm run render)

ffprobe -v error -show_entries format=duration -show_entries stream=codec_name,width,height,r_frame_rate,sample_rate -of json "$DEMO_DIR/final/chatra-demo.mp4"
echo "Видео: $DEMO_DIR/final/chatra-demo.mp4"
echo "Субтитры: $DEMO_DIR/chatra-demo.ru.srt"
