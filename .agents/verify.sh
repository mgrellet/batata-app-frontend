#!/usr/bin/env bash
# Run the project's checks. The exit code decides, never the agent's opinion.
#   0  every step configured and passing
#   1  at least one step failed
#   2  nothing failed, but at least one step is not configured (not a pass)
# Run from anywhere: bash .agents/verify.sh

# ---- Configure the steps here: step <name> "<command>" ("" = not configured) ----
steps() {
  step lint  "npm run lint"
  step types "npx tsc -b"
  step test  "npx vitest run"
}
# Examples:
#   Python:  step lint "ruff check ."   step types "mypy ."            step test "pytest -q"
#   Node/TS: step lint "npm run lint"   step types "npx tsc --noEmit"  step test "npx vitest run"
#   Maven:   step test "mvn -q test"
# Worth adding: step audit "npm audit"   step secrets "gitleaks detect"   step build "..."
# --------------------------------------------------------------------------------

cd "$(dirname "$0")/.." || exit 1

failed=""
missing=""

step() {
  local name="$1" cmd="$2"
  if [ -z "$cmd" ]; then
    echo "[NOT CONFIGURED] $name"
    missing="$missing $name"
    return
  fi
  echo "[RUN] $name: $cmd"
  local start=$SECONDS
  bash -c "$cmd"
  local code=$?
  local secs=$((SECONDS - start))
  if [ $code -eq 0 ]; then
    echo "[PASS] $name (${secs}s)"
  else
    echo "[FAIL exit $code] $name (${secs}s)"
    failed="$failed $name"
  fi
}

steps

echo
if [ -n "$failed" ]; then
  echo "verify: FAILED:$failed"
  exit 1
fi
if [ -n "$missing" ]; then
  echo "verify: INCOMPLETE, not configured:$missing"
  echo "verify: this is not a pass. Configure the steps at the top of .agents/verify.sh."
  exit 2
fi
echo "verify: PASSED"
exit 0
