#!/usr/bin/env bash
# Re-compress the 3D models for the website.
#
#   bash scripts/compress-models.sh [originals-folder] [only-this-file.glb]
#
# Reads the full-quality .glb files from the originals folder (default:
# ../model-originals, next to this project) and writes small web versions to
# public/models/ with the same sub-folders:
#   textures shrunk to max 2048 px  ->  textures turned into JPEG  ->  Draco meshes
#
# Never feed it files that are already in public/models (that would compress
# twice and lose quality), and never switch textures to WebP: iPhone Safari
# shows WebP-textured models black / blown-out white.
#
# After running it, bump MODELS_VERSION in src/loader/gltf.js so phones and
# browsers drop their cached old copies.
set -euo pipefail

cd "$(dirname "$0")/.."
SRC="${1:-../model-originals}"
ONLY="${2:-}"
OUT="public/models"
GT="npx -y @gltf-transform/cli@4.5.1"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

if [ ! -d "$SRC" ]; then
  echo "Originals folder not found: $SRC" >&2
  exit 1
fi

cd "$SRC"
find . -name '*.glb' | sort | while read -r f; do
  rel="${f#./}"
  if [ -n "$ONLY" ] && [ "$rel" != "$ONLY" ] && [ "$(basename "$rel")" != "$ONLY" ]; then continue; fi
  dest="$OLDPWD/$OUT/$rel"
  mkdir -p "$(dirname "$dest")"
  echo "-> $rel"
  $GT resize "$f" "$TMP/a.glb" --width 2048 --height 2048 >/dev/null
  # normal / roughness / occlusion / emissive maps: any format -> JPEG
  # ("[nmoe]*Texture" = normal, metallicRoughness, occlusion, emissive; a
  #  {a,b,c} list doesn't work here, the CLI splits it at the commas)
  $GT jpeg "$TMP/a.glb" "$TMP/b.glb" --quality 86 --formats "*" --slots "[nmoe]*Texture" >/dev/null
  # colour maps: re-encode the JPEGs (PNG colour maps keep their transparency)
  $GT jpeg "$TMP/b.glb" "$TMP/c.glb" --quality 86 >/dev/null
  $GT draco "$TMP/c.glb" "$dest" >/dev/null
  echo "   $(du -h "$f" | cut -f1) -> $(du -h "$dest" | cut -f1)"
done
echo "Done. Now bump MODELS_VERSION in src/loader/gltf.js."
