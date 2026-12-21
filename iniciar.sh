#!/usr/bin/env sh
cd "$(dirname "$0")"
command -v node >/dev/null 2>&1 || { echo "Falta o Node.js (18+): https://nodejs.org"; exit 1; }
( sleep 1; (command -v open >/dev/null && open http://localhost:4321) || (command -v xdg-open >/dev/null && xdg-open http://localhost:4321) ) >/dev/null 2>&1 &
exec node server.js
