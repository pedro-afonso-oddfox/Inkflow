#!/usr/bin/env bash
# commit-with-tests.sh — Manual commit script that runs tests first.
#
# Usage:
#   ./scripts/commit-with-tests.sh [git commit args...]
#
# Examples:
#   ./scripts/commit-with-tests.sh -m "Add new feature"
#   ./scripts/commit-with-tests.sh --amend --no-edit
#
# How it works:
#   1. Runs unit tests (jest)
#   2. If tests pass, proceeds with git commit
#   3. If tests fail, prevents commit and shows failure message
#
# Prerequisites:
#   - Node.js and npm installed
#   - All dependencies installed (npm install)
#
# Note: For automatic testing on every commit, use the pre-commit git hook.
# This script is for manual use when you want to explicitly run tests before committing.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"

echo "🔍 Running tests before commit..."

# Change to project root
cd "${PROJECT_ROOT}"

# Run unit tests
if npm test; then
    echo "✅ All tests passed! Proceeding with commit..."
    # Run the actual git commit with all passed arguments
    git commit "$@"
    echo "🎉 Commit successful!"
else
    echo "❌ Tests failed! Please fix the issues before committing."
    echo ""
    echo "💡 Tips:"
    echo "  - Run 'npm run test:watch' to debug failing tests"
    echo "  - Run 'npm run test:coverage' to see coverage report"
    echo "  - Check test output above for specific failures"
    echo "  - To commit anyway (not recommended), use: git commit --no-verify"
    exit 1
fi