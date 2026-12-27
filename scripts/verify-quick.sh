#!/usr/bin/env bash
set -euo pipefail

base=$(git merge-base HEAD origin/dev)
paths=$(mktemp)
trap 'rm -f "$paths"' EXIT
git diff --name-only --diff-filter=ACMRT -z "$base" -- > "$paths"
git ls-files --others --exclude-standard -z >> "$paths"

format=()
source=()
while IFS= read -r -d '' file; do
  [[ -f "$file" && ! -L "$file" ]] || continue
  case "$file" in
    *.ts|*.tsx|*.js|*.jsx|*.mjs|*.cjs|*.mts|*.cts)
      source+=("./$file")
      format+=("./$file") ;;
    *.css|*.html|*.json|*.jsonc|*.md|*.yaml|*.yml) format+=("./$file") ;;
  esac
done < "$paths"

if (( ${#format[@]} )); then
  bun fmt --check "${format[@]}"
fi
if (( ${#source[@]} )); then
  NODE_OPTIONS="${NODE_OPTIONS:-} --experimental-strip-types" node_modules/.bin/oxlint "${source[@]}"
fi
bun run typecheck
if (( ${#source[@]} )); then
  node_modules/.bin/vitest related --run --passWithNoTests "${source[@]}"
fi
