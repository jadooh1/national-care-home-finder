#!/usr/bin/env bash
# Validate the three supplied commercials. Does not regenerate or call HeyGen.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
MP4="$ROOT/mp4"
OUT="$ROOT/validation_report.md"
mkdir -p "$MP4"

need=(
  "nchf-family-acquisition.mp4"
  "nchf-owner-acquisition.mp4"
  "nchf-brand-awareness.mp4"
)

{
  echo "# MP4 validation report"
  echo
  echo "Generated: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo
} > "$OUT"

missing=0
for f in "${need[@]}"; do
  path="$MP4/$f"
  echo "## $f" >> "$OUT"
  if [[ ! -f "$path" ]]; then
    echo "- **Status:** MISSING" >> "$OUT"
    echo >> "$OUT"
    missing=1
    continue
  fi
  echo "- **Status:** present ($(du -h "$path" | awk '{print $1}'))" >> "$OUT"
  if command -v ffprobe >/dev/null 2>&1; then
    ffprobe -v error -show_entries format=duration,size,bit_rate:stream=index,codec_type,codec_name,width,height,avg_frame_rate,sample_rate,channels,bit_rate \
      -of json "$path" >> "$OUT" 2>&1 || echo "- ffprobe failed" >> "$OUT"
  else
    echo "- ffprobe not installed; file size only" >> "$OUT"
    ls -la "$path" >> "$OUT"
  fi
  # subtitle / caption tracks
  if command -v ffprobe >/dev/null 2>&1; then
    subs=$(ffprobe -v error -select_streams s -show_entries stream=index,codec_name -of csv=p=0 "$path" || true)
    if [[ -z "$subs" ]]; then
      echo "- **Subtitles/captions streams:** none embedded" >> "$OUT"
    else
      echo "- **Subtitles/captions streams:**" >> "$OUT"
      echo '```' >> "$OUT"
      echo "$subs" >> "$OUT"
      echo '```' >> "$OUT"
    fi
  fi
  echo >> "$OUT"
done

echo "## Destination URL checks (live)" >> "$OUT"
for url in \
  "https://www.nationalcarehomefinder.com" \
  "https://www.nationalcarehomefinder.com/washington" \
  "https://www.nationalcarehomefinder.com/owner?mode=login"
do
  code=$(curl -s -o /dev/null -w '%{http_code}' -L --max-time 20 "$url" || echo err)
  echo "- \`$url\` → HTTP $code" >> "$OUT"
done

echo >> "$OUT"
echo "## Manual branding / disclaimer gate" >> "$OUT"
echo "Watch each MP4 and confirm brand name, independence disclaimer (on-screen or in caption pack), and no DSHS/government affiliation claim. Checklist: \`prepublish_verification.md\`." >> "$OUT"

if [[ "$missing" -eq 1 ]]; then
  echo "MISSING_FILES" >&2
  exit 2
fi
echo "OK: wrote $OUT"
