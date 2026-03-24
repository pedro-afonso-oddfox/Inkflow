#!/usr/bin/env node

/**
 * commit-with-tests.js — Run tests before committing
 *
 * Usage:
 *   npm run commit [git commit args...]
 *   node scripts/commit.js [git commit args...]
 *
 * Examples:
 *   npm run commit -m "Add new feature"
 *   npm run commit --amend --no-edit
 *
 * This script runs unit tests first, and only proceeds with the commit if tests pass.
 * For automatic testing on every commit, the pre-commit git hook is also set up.
 */

const { execSync, spawn } = require('child_process');
const path = require('path');

console.log('🔍 Running tests before commit...');

try {
  // Run unit tests
  execSync('npm test', {
    stdio: 'inherit',
    cwd: path.join(__dirname, '..')
  });

  console.log('✅ All tests passed! Proceeding with commit...');

  // Get commit arguments (skip 'node' and script name)
  const commitArgs = process.argv.slice(2);

  // Run git commit with the provided arguments
  const git = spawn('git', ['commit', ...commitArgs], {
    stdio: 'inherit',
    cwd: path.join(__dirname, '..')
  });

  git.on('close', (code) => {
    if (code === 0) {
      console.log('🎉 Commit successful!');
    } else {
      console.log('❌ Git commit failed!');
      process.exit(code);
    }
  });

  git.on('error', (error) => {
    console.error('❌ Error running git commit:', error);
    process.exit(1);
  });

} catch (error) {
  console.log('❌ Tests failed! Please fix the issues before committing.');
  console.log('');
  console.log('💡 Tips:');
  console.log('  - Run \'npm run test:watch\' to debug failing tests');
  console.log('  - Run \'npm run test:coverage\' to see coverage report');
  console.log('  - Check test output above for specific failures');
  console.log('  - To commit anyway (not recommended), use: git commit --no-verify');
  process.exit(1);
}