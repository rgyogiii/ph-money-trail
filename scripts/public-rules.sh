#!/usr/bin/env bash
# The rules of a public repository that a check can enforce.
#
# 1. `LICENSE` and `NOTICE` exist. Without a licence file, nobody may reuse the code.
# 2. No tracked file sits in a folder that holds data: the downloads in `pipeline/.cache/`, the results in
#    `pipeline/out/`, or a copy of the results in `web/public/data/` or `web/dist/`. The results name real companies,
#    and the repository holds no generated flag about a named company.
#    The folder `pipeline/private/` holds the list of withheld contractors, whose numbers can be matched with names.
# 3. The manifest of fingerprints, `data/manifest.json`, is the only output of the build that git tracks.
#
# It must run on bash 3.2, the version that macOS ships.
set -uo pipefail

ROOT=$(git rev-parse --show-toplevel) || exit 2
cd "$ROOT" || exit 2

FAILED=0

for file in LICENSE NOTICE; do
  if [ ! -s "$file" ]; then
    echo "Missing file: $file"
    FAILED=1
  fi
done

# A file that was committed and later removed stays public in the history, so each rule reads the tracked files
# and every commit that this checkout holds.
for folder in pipeline/.cache pipeline/out pipeline/private web/public/data web/dist; do
  tracked=$(git ls-files -- "$folder")
  if [ -n "$tracked" ]; then
    echo "Tracked files in $folder, which holds data and must stay out of git:"
    echo "$tracked" | head -20
    FAILED=1
  fi
  past=$(git log --all --format= --name-only -- "$folder" | sort -u)
  if [ -n "$past" ]; then
    echo "The history holds files in $folder, which holds data and must stay out of git:"
    echo "$past" | head -20
    FAILED=1
  fi
done

ALLOWED='^data/(manifest\.json|manifest\.json\.ots|README\.md)$'
extra=$(git ls-files -- data | grep -v -E "$ALLOWED")
if [ -n "$extra" ]; then
  echo "Tracked files in data/ other than the manifest:"
  echo "$extra" | head -20
  FAILED=1
fi
past=$(git log --all --format= --name-only -- data | sort -u | grep -v -E "$ALLOWED")
if [ -n "$past" ]; then
  echo "The history holds files in data/ other than the manifest:"
  echo "$past" | head -20
  FAILED=1
fi

if [ "$FAILED" -ne 0 ]; then exit 1; fi
echo "The public rules hold."
