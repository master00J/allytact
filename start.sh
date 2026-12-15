#!/bin/bash
# Start van de online Allytact-bot op een Pterodactyl-server (startcommando: bash start.sh).
# Installeert de bibliotheken alleen als package-lock.json is gewijzigd en start dan bot.js.
# De instellingen staan in .env naast bot.js; zie bot.env.example.
cd /home/container 2>/dev/null || cd "$(dirname "$0")" || exit 1
lock=$(sha256sum package-lock.json | cut -d' ' -f1)
if [ ! -d node_modules ] || [ "$(cat node_modules/.allytact-lock 2>/dev/null)" != "$lock" ]; then
  echo "Allytact-bot: bibliotheken installeren..."
  npm ci --omit=dev --no-audit --no-fund || exit 1
  echo "$lock" > node_modules/.allytact-lock
fi
exec node bot.js
