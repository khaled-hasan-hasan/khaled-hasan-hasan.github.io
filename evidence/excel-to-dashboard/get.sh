#!/bin/bash
# Downloads the public files into files/ and checks that they are the ones I used.
cd "$(dirname "$0")" && mkdir -p files
tail -n +2 files.csv | while IFS=, read -r name source sha _; do
  [ -s "files/$name" ] || curl -sSfL -o "files/$name" "$source" || { echo "could not download $name"; continue; }
  echo "$sha  files/$name"
done | sha256sum --check --quiet - && echo "All files are the same as mine."
