#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -lt 1 ]; then
  echo "Usage: $0 <image-path> [description]" >&2
  exit 1
fi

IMAGE_PATH="$1"
DESCRIPTION="${2:-Visual evidence screenshot}"

if [ ! -f "$IMAGE_PATH" ]; then
  echo "Error: file not found: $IMAGE_PATH" >&2
  exit 1
fi

FILENAME="$(basename "$IMAGE_PATH")"
WORK_DIR="$(mktemp -d /tmp/gist-upload.XXXXXX)"
trap 'rm -rf "$WORK_DIR"' EXIT

printf '%s\n' "$DESCRIPTION" > "$WORK_DIR/README.md"
GIST_URL="$(gh gist create "$WORK_DIR/README.md" --desc "$DESCRIPTION")"
GIST_ID="${GIST_URL##*/}"
OWNER="$(gh api user -q .login)"

GIT_SSH_COMMAND="ssh -o StrictHostKeyChecking=accept-new" \
  gh gist clone "$GIST_ID" "$WORK_DIR/repo" >/dev/null 2>&1

cp "$IMAGE_PATH" "$WORK_DIR/repo/$FILENAME"
(
  cd "$WORK_DIR/repo"
  git add "$FILENAME" >/dev/null
  git commit -m "Add visual evidence: $FILENAME" >/dev/null
  GIT_SSH_COMMAND="ssh -o StrictHostKeyChecking=accept-new" git push >/dev/null 2>&1
)

printf 'https://gist.githubusercontent.com/%s/%s/raw/%s\n' "$OWNER" "$GIST_ID" "$FILENAME"
