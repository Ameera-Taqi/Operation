#!/bin/zsh
# Usage: manifest.sh <project-root> <output-dir>
# Writes a reproducible, path-relative inventory of a project tree.
set -euo pipefail
root=${1:?root}; out=${2:?out}
mkdir -p "$out"
cd "$root"
export LC_ALL=C

find . -type f -print0 | sort -z | xargs -0 shasum -a 256 > "$out/files.sha256"
find . -print0 | sort -z | xargs -0 stat -f '%HT|%Lp|%N' > "$out/modes.txt"
find . -type f -print0 | sort -z | xargs -0 stat -f '%z|%m|%N' > "$out/sizes-mtimes.txt"
find . -type l -print0 | sort -z | while IFS= read -r -d '' l; do
  printf '%s -> %s\n' "$l" "$(readlink "$l")"
done > "$out/symlinks.txt"
{
  echo "root=$root"
  echo "generated=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo "files=$(find . -type f | wc -l | tr -d ' ')"
  echo "dirs=$(find . -type d | wc -l | tr -d ' ')"
  echo "symlinks=$(find . -type l | wc -l | tr -d ' ')"
  echo "bytes=$(find . -type f -print0 | xargs -0 stat -f '%z' | awk '{s+=$1} END {print s}')"
  echo "du=$(du -sk . | cut -f1)K"
} > "$out/counts.txt"

if [ -d .git ]; then
  {
    echo "HEAD=$(git rev-parse HEAD)"
    echo "branch=$(git symbolic-ref --short HEAD 2>/dev/null || echo detached)"
    echo "--- tags"; git for-each-ref --format='%(refname) %(objectname) %(*objectname)' refs/tags
    echo "--- refs"; git for-each-ref --format='%(refname) %(objectname)'
    echo "--- log"; git log --all --format='%H %P | %an | %ad | %s' --date=iso-strict
    echo "--- status"; git status --porcelain=v1 --untracked-files=all
    echo "--- remotes"; git remote -v
    echo "--- worktrees"; git worktree list
  } > "$out/git-state.txt"
  git fsck --full --strict > "$out/git-fsck.txt" 2>&1 && echo "fsck=ok" >> "$out/counts.txt" || echo "fsck=FAILED" >> "$out/counts.txt"
fi
echo "manifest written to $out"
cat "$out/counts.txt"
