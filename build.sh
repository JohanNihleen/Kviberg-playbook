#!/bin/bash
# Bygger index.html från src/. Kör: bash build.sh
set -e; cd "$(dirname "$0")"
{ cat src/head.html; echo; cat src/extra.css; printf '</head>\n<body>\n'; cat src/splash.html; printf '<div id="root"><p class="boot">Laddar playbook…</p></div>\n<script id="app">\n'; cat src/app1.js src/acct.js src/video.js src/mention.js src/vfeed.js src/chat.js src/notif.js src/ex.js src/tr.js src/start.js src/tour.js src/app2.js; printf '</script>\n</body>\n</html>\n'; } > index.html
cat src/app1.js src/acct.js src/video.js src/mention.js src/vfeed.js src/chat.js src/notif.js src/ex.js src/tr.js src/start.js src/tour.js src/app2.js > /tmp/kv_all_check.js && node --check /tmp/kv_all_check.js && echo BUILD_OK
