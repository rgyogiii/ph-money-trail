#!/usr/bin/env bash
# Runs the jobs of `.github/workflows/ci.yml` on this computer.
#
#   bun run ci                  every step
#   bun run ci checks secrets   only the named steps
#
# The steps are: checks, tests, build, public-rules, secrets.
# The `pre-push` hook in `.githooks/` runs this script, so a failed step stops the push.
# The repository is public: a secret that reaches GitHub is public at once, so the scan runs before the push.
#
# It must run on bash 3.2, the version that macOS ships.
set -uo pipefail

# GitHub sets this variable. Vitest then fails on a leftover `.only`.
export CI=true

ALL_STEPS="checks tests build public-rules secrets"
# The version and the SHA-256 sums that the workflow pins. The sums come from `gitleaks_8.30.1_checksums.txt` of the release.
GITLEAKS_VERSION=8.30.1
GITLEAKS_SHA256_DARWIN_X64=dfe101a4db2255fc85120ac7f3d25e4342c3c20cf749f2c20a18081af1952709
GITLEAKS_SHA256_DARWIN_ARM64=b40ab0ae55c505963e365f271a8d3846efbc170aa17f2607f13df610a9aeb6a5
GITLEAKS_SHA256_LINUX_X64=551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb

ROOT=$(git rev-parse --show-toplevel) || exit 2
cd "$ROOT" || exit 2

STEPS="${*:-$ALL_STEPS}"
for step in $STEPS; do
  case " $ALL_STEPS " in
    *" $step "*) ;;
    *) echo "Unknown step: $step. The steps are: $ALL_STEPS" >&2; exit 2 ;;
  esac
done

step_checks() {
  bun run lint && bun run typecheck
}

step_tests() {
  bun run test
}

step_build() {
  bun run build
}

step_public_rules() {
  bash scripts/public-rules.sh
}

# Downloads the pinned gitleaks into `.tools/`, which git ignores, and checks its SHA-256 sum before the first run.
install_gitleaks() {
  local platform sum archive
  case "$(uname -s)-$(uname -m)" in
    Darwin-x86_64) platform=darwin_x64; sum=$GITLEAKS_SHA256_DARWIN_X64 ;;
    Darwin-arm64) platform=darwin_arm64; sum=$GITLEAKS_SHA256_DARWIN_ARM64 ;;
    Linux-x86_64) platform=linux_x64; sum=$GITLEAKS_SHA256_LINUX_X64 ;;
    *) echo "No pinned gitleaks for $(uname -s)-$(uname -m)." >&2; return 1 ;;
  esac
  GITLEAKS_DIR="$ROOT/.tools/gitleaks-$GITLEAKS_VERSION"
  GITLEAKS="$GITLEAKS_DIR/gitleaks"
  if [ -x "$GITLEAKS" ]; then return 0; fi
  mkdir -p "$GITLEAKS_DIR" || return 1
  archive="$GITLEAKS_DIR/gitleaks.tar.gz"
  curl --fail --silent --show-error --location --retry 3 --output "$archive" \
    "https://github.com/gitleaks/gitleaks/releases/download/v${GITLEAKS_VERSION}/gitleaks_${GITLEAKS_VERSION}_${platform}.tar.gz" || return 1
  if ! echo "$sum  $archive" | shasum -a 256 --check --status; then
    echo "The SHA-256 sum of the gitleaks download is wrong. The file is removed." >&2
    rm -f "$archive"
    return 1
  fi
  tar -xzf "$archive" -C "$GITLEAKS_DIR" gitleaks || return 1
  rm -f "$archive"
}

step_secrets() {
  install_gitleaks || return 1
  # A repository with no commit has no history to scan.
  if ! git rev-parse --verify --quiet HEAD >/dev/null; then return 0; fi
  # `--redact` keeps a found secret out of the output.
  "$GITLEAKS" git --config .gitleaks.toml --redact --no-banner
}

FAILED=""
for step in $STEPS; do
  echo
  echo "== $step"
  case "$step" in
    checks) step_checks ;;
    tests) step_tests ;;
    build) step_build ;;
    public-rules) step_public_rules ;;
    secrets) step_secrets ;;
  esac
  if [ $? -ne 0 ]; then FAILED="$FAILED $step"; fi
done

echo
if [ -n "$FAILED" ]; then
  echo "FAILED:$FAILED"
  exit 1
fi
echo "PASSED: $STEPS"
