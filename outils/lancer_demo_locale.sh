#!/usr/bin/env bash
# Plan B de démonstration : lance l'appli en MODE DÉMONSTRATION sur votre ordinateur, sans internet ni Supabase.
# Utilisation : bash outils/lancer_demo_locale.sh   puis ouvrir http://localhost:8080
set -e
DIR="$(cd "$(dirname "$0")/.." && pwd)"; TMP="$(mktemp -d)"; PORT="${PORT:-8080}"
cp "$DIR"/index.html "$DIR"/app.js "$DIR"/style.css "$DIR"/logo.png "$DIR"/favicon.png "$TMP"/
printf 'window.AQUA_CONFIG={SUPABASE_URL:"",SUPABASE_ANON_KEY:""};\n' > "$TMP/config.js"
echo "Démonstration locale : http://localhost:$PORT   (Ctrl+C pour arrêter)"
cd "$TMP" && exec python3 -m http.server "$PORT" --bind 127.0.0.1
