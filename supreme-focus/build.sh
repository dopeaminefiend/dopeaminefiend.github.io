#!/bin/sh
# Packages the add-on for addons.mozilla.org. Output: ../releases/supreme-focus-<version>.zip
set -e
cd "$(dirname "$0")"
version=$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' manifest.json | head -1)
out="../releases/supreme-focus-$version.zip"
mkdir -p ../releases
rm -f "$out"
zip -X -q "$out" manifest.json content.css content.js icons/icon-*.png
echo "$out"
