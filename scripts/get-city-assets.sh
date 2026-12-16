#!/usr/bin/env bash
# Downloads the free threejsassets.com GLBs listed in src/scene/cityAssets.js
# into public/models/city/.
#
# Requires a free account + API key (Account -> Downloads on threejsassets.com):
#   TJA_API_KEY=TJA_xxxx bash scripts/get-city-assets.sh
# Free Asset License: commercial use, no attribution; do not redistribute files.
set -euo pipefail

OUT="$(dirname "$0")/../public/models/city"
mkdir -p "$OUT"

SLUGS=(
  apartment-block-01
  glass-skyscraper-01
  corner-store-01
  deco-hotel-three-bay
  deco-apartment-walkup
  snow-shop
  gingerbread-house
  pine-snow
  christmas-tree
  xvic-gaslamp-double
  snowman
  gift-box-stack
  market-stall
  metropolis-taxi-01
  plaza-bench-01
)

if [ -z "${TJA_API_KEY:-}" ]; then
  echo "No TJA_API_KEY set. Create a free account at https://threejsassets.com,"
  echo "generate a key under Account -> Downloads, then re-run:"
  echo "  TJA_API_KEY=TJA_xxxx bash scripts/get-city-assets.sh"
  echo "Or download each file manually from its asset page into public/models/city/."
  exit 1
fi

for slug in "${SLUGS[@]}"; do
  dest="$OUT/$slug.glb"
  if [ -s "$dest" ]; then
    echo "skip (exists): $slug.glb"
    continue
  fi
  echo "download: $slug.glb"
  curl -L --fail --silent --show-error \
    -H "Authorization: Bearer $TJA_API_KEY" \
    -o "$dest" \
    "https://threejsassets.com/api/v1/assets/$slug/download"
done

echo "Done. Files in $OUT - reload the app and the GLB city appears."
