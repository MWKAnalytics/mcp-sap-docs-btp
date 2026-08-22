#!/bin/sh
set -e
( cd /app && node dist/src/streamable-http-server.js ) &
exec node /gw/server.js
