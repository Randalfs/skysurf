#!/bin/sh
# Stamp a new build id into index.html and version.json (run before each push).
cd "$(dirname "$0")/.." && B=$(date +%Y%m%d%H%M%S)
sed -i '' "s|<meta name=\"build\" content=\"[^\"]*\">|<meta name=\"build\" content=\"$B\">|" index.html
printf '{"build":"%s"}\n' "$B" > version.json && echo "$B"
