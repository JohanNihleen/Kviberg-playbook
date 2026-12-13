#!/bin/bash
# Bygger webbappen och kopierar den till www/ som Capacitor paketerar in i apparna.
set -e; cd "$(dirname "$0")"
bash ../build.sh
rm -rf www && mkdir -p www
cp ../index.html ../logo.png ../apple-touch-icon.png ../icon-192.png ../icon-512.png ../login.jpg ../manifest.webmanifest www/
cp -R ../logos ../3d www/
echo "WWW_OK"
