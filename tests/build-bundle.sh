#!/bin/sh
# 테스트용 번들(tests/app.bundle.js)을 다시 만든다. (node는 워크스페이스 런타임에 있다)
set -e
cd "$(dirname "$0")/.."
PATH=/workspace/.runtime/node-v22.11.0-linux-x64/bin:$PATH
DEFINE='--define:import.meta.env={"MODE":"development","DEV":true,"PROD":false,"VITE_SUPABASE_URL":"https://stub.test","VITE_SUPABASE_PUBLISHABLE_KEY":"stub"}'
node_modules/.bin/esbuild src/main.js \
  --bundle \
  --format=esm \
  --loader:.png=dataurl \
  --loader:.css=empty \
  --alias:@supabase/supabase-js=./tests/supabase-stub.js \
  "$DEFINE" \
  --outfile=tests/app.bundle.js
