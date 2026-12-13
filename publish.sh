#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
repo=alainfinck/massivit-studio
gh auth status --hostname github.com
if ! gh repo view "$repo" >/dev/null 2>&1; then
 gh repo create "$repo" --public --description "Forma Studio · Independent Massivit 1800 configurator · FR / EN"
fi
git push -u origin main
if ! gh api "repos/$repo/pages" --jq .html_url 2>/dev/null; then
 gh api -X POST "repos/$repo/pages" -f 'source[branch]=main' -f 'source[path]=/' --jq .html_url
fi
