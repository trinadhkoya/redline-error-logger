#!/usr/bin/env bash
# Builds the zip that goes to the Chrome Web Store: only the files the extension needs.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="${1:-redline.zip}"
rm -f "$OUT"
zip -q -r "$OUT" manifest.json background.js bridge.js inject.js export.js noise.js popup.html popup.js redact.js report-template.html viewer.html viewer.js sandbox.html sandbox.js icons -x "*.DS_Store"
echo "Built $OUT ($(unzip -Z1 "$OUT" | wc -l | tr -d ' ') entries, version $(unzip -p "$OUT" manifest.json | grep -m1 '"version"' | sed 's/[^0-9.]//g'))"
