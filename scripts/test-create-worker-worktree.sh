#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
TARGET_SCRIPT="$SCRIPT_DIR/create-worker-worktree.sh"

TMP_ROOT=$(mktemp -d)
cleanup() {
  rm -rf -- "$TMP_ROOT"
}
trap cleanup EXIT

FAKE_HOME="$TMP_ROOT/home"
mkdir -p -- "$FAKE_HOME"
export HOME="$FAKE_HOME"

SETTINGS_FILE="$TMP_ROOT/antigravity-settings.json"
printf '{"trustedWorkspaces":[]}\n' > "$SETTINGS_FILE"
export ANTIGRAVITY_SETTINGS_FILE="$SETTINGS_FILE"

PRIMARY_REPO="$TMP_ROOT/repo"
git init -q -b main "$PRIMARY_REPO"
git -C "$PRIMARY_REPO" config user.name "Test Runner"
git -C "$PRIMARY_REPO" config user.email "test@example.com"
printf 'v1\n' > "$PRIMARY_REPO/README.md"
git -C "$PRIMARY_REPO" add README.md
git -C "$PRIMARY_REPO" commit -q -m "initial commit"

# Create a distinct base branch to verify --base selection
git -C "$PRIMARY_REPO" checkout -q -b release
printf 'release-only\n' > "$PRIMARY_REPO/release-marker.txt"
git -C "$PRIMARY_REPO" add release-marker.txt
git -C "$PRIMARY_REPO" commit -q -m "release marker"
git -C "$PRIMARY_REPO" checkout -q main

fail() {
  echo "FAIL: $*" >&2
  exit 1
}

assert_eq() {
  local actual="$1"
  local expected="$2"
  local msg="$3"
  if [[ "$actual" != "$expected" ]]; then
    fail "$msg (expected '$expected', got '$actual')"
  fi
}

assert_fails() {
  local msg="$1"
  shift
  if "$@" >/dev/null 2>&1; then
    fail "$msg (expected non-zero exit, got 0)"
  fi
}

cd "$PRIMARY_REPO"

# 1. Fresh worktree creation from explicit --base and --path
CUSTOM_WT="$TMP_ROOT/custom-wt"
OUT=$(bash "$TARGET_SCRIPT" --branch feat/explicit --base release --path "$CUSTOM_WT")
assert_eq "$OUT" "$CUSTOM_WT" "fresh creation prints worktree path"
[[ -d "$CUSTOM_WT" ]] || fail "custom worktree directory was not created"
assert_eq "$(git -C "$CUSTOM_WT" symbolic-ref --short HEAD)" "feat/explicit" "checked-out branch matches --branch"
[[ -f "$CUSTOM_WT/release-marker.txt" ]] || fail "worktree was not created from --base release"

# 2. Default --path derivation (../wt/<repo>-<branch> with / -> -)
EXPECTED_DEFAULT_WT="$TMP_ROOT/wt/repo-fix-slash-name"
OUT=$(bash "$TARGET_SCRIPT" --branch fix/slash-name)
assert_eq "$OUT" "$EXPECTED_DEFAULT_WT" "default path replaces slashes with hyphens"
[[ -d "$EXPECTED_DEFAULT_WT" ]] || fail "default worktree directory was not created"
assert_eq "$(git -C "$EXPECTED_DEFAULT_WT" symbolic-ref --short HEAD)" "fix/slash-name" "default worktree branch"

# 3. Idempotent reuse without resetting committed or uncommitted work
printf 'committed\n' > "$CUSTOM_WT/committed.txt"
git -C "$CUSTOM_WT" add committed.txt
git -C "$CUSTOM_WT" commit -q -m "worker commit"
printf 'keep-me\n' > "$CUSTOM_WT/dirty.txt"

OUT=$(bash "$TARGET_SCRIPT" --branch feat/explicit --base release --path "$CUSTOM_WT")
assert_eq "$OUT" "$CUSTOM_WT" "idempotent reuse prints same worktree path"
[[ -f "$CUSTOM_WT/committed.txt" ]] || fail "idempotent reuse lost committed file"
assert_eq "$(cat "$CUSTOM_WT/dirty.txt")" "keep-me" "idempotent reuse modified or reset uncommitted file"

# Verify Antigravity settings recorded each worktree once (deduplicated)
node - "$SETTINGS_FILE" "$CUSTOM_WT" "$EXPECTED_DEFAULT_WT" <<'NODE'
const fs = require('node:fs');
const [settingsPath, customWt, defaultWt] = process.argv.slice(2);
const settings = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
const list = settings.trustedWorkspaces;
if (!Array.isArray(list)) {
  throw new Error('trustedWorkspaces is not an array');
}
const countCustom = list.filter((p) => p === customWt).length;
const countDefault = list.filter((p) => p === defaultWt).length;
if (countCustom !== 1) {
  throw new Error(`expected customWt once in trustedWorkspaces, got ${countCustom}`);
}
if (countDefault !== 1) {
  throw new Error(`expected defaultWt once in trustedWorkspaces, got ${countDefault}`);
}
NODE

# 4. Reject conflicting non-git directory without clobbering it
OCCUPIED_DIR="$TMP_ROOT/occupied"
mkdir -p -- "$OCCUPIED_DIR"
printf 'do-not-clobber\n' > "$OCCUPIED_DIR/important.txt"
assert_fails "non-git directory conflict should fail" \
  bash "$TARGET_SCRIPT" --branch feat/occupied --path "$OCCUPIED_DIR"
assert_eq "$(cat "$OCCUPIED_DIR/important.txt")" "do-not-clobber" "conflicting directory contents were altered"

# 5. Reject conflicting path when existing worktree is on a different branch
assert_fails "existing worktree on different branch should fail" \
  bash "$TARGET_SCRIPT" --branch feat/other-branch --path "$CUSTOM_WT"
assert_eq "$(git -C "$CUSTOM_WT" symbolic-ref --short HEAD)" "feat/explicit" "conflicting request changed branch"
assert_eq "$(cat "$CUSTOM_WT/dirty.txt")" "keep-me" "conflicting request altered dirty file"

# 6. Reject conflicting branch when branch already exists at another path
ANOTHER_PATH="$TMP_ROOT/another-path"
assert_fails "branch already exists at another path should fail" \
  bash "$TARGET_SCRIPT" --branch feat/explicit --path "$ANOTHER_PATH"
[[ ! -e "$ANOTHER_PATH" ]] || fail "conflicting branch request created directory at $ANOTHER_PATH"

# 7. Reject nested worktree path inside an existing checkout
assert_fails "nested worktree inside primary checkout should fail" \
  bash "$TARGET_SCRIPT" --branch feat/nested-primary --path "$PRIMARY_REPO/nested-wt"
[[ ! -e "$PRIMARY_REPO/nested-wt" ]] || fail "nested worktree created inside primary checkout"

assert_fails "nested worktree inside secondary checkout should fail" \
  bash "$TARGET_SCRIPT" --branch feat/nested-secondary --path "$CUSTOM_WT/nested-wt"
[[ ! -e "$CUSTOM_WT/nested-wt" ]] || fail "nested worktree created inside secondary checkout"

# 8. Reject missing --branch and non-existent --base
assert_fails "missing --branch should fail" \
  bash "$TARGET_SCRIPT"

BAD_BASE_WT="$TMP_ROOT/bad-base-wt"
assert_fails "non-existent --base should fail" \
  bash "$TARGET_SCRIPT" --branch feat/bad-base --base refs/heads/does-not-exist --path "$BAD_BASE_WT"
[[ ! -e "$BAD_BASE_WT" ]] || fail "bad-base request created directory"

echo "PASS: all create-worker-worktree regression tests passed"
