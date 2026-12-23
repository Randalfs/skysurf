#!/bin/sh
# Run once in every new copy of the game, before the first commit:  sh tools/setup.sh
cd "$(dirname "$0")/.." || exit 1
git config user.name Randalfs
git config user.email Randalfs@users.noreply.github.com
git config core.hooksPath tools/githooks
chmod +x tools/githooks/* 2>/dev/null
echo "Ready: commits are signed Randalfs without a private e-mail, and a commit with a key, a private address or a file over 10 MB is refused."
