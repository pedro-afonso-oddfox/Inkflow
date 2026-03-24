#!/usr/bin/env node

/**
 * run-e2e.js — Run E2E tests with proper setup and error handling
 *
 * Usage:
 *   npm run e2e:test:manual
 *   node scripts/run-e2e.js
 *
 * This script ensures all prerequisites are met before running E2E tests.
 */

const { execSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const projectRoot = path.join(__dirname, '..');

// Check if Android emulator is running
function checkEmulator() {
  try {
    const result = execSync('adb devices', { encoding: 'utf8' });
    return result.includes('device');
  } catch (error) {
    return false;
  }
}

// Check if APK exists
function checkApk() {
  const apkPath = path.join(projectRoot, 'android/app/build/outputs/apk/debug/app-debug.apk');
  return fs.existsSync(apkPath);
}

console.log('🧪 Preparing E2E tests...');

// Check prerequisites
if (!checkEmulator()) {
  console.error('❌ No Android emulator running!');
  console.error('   Please start an Android emulator first:');
  console.error('   - Open Android Studio → Tools → Device Manager');
  console.error('   - Start a device (Pixel_8 recommended)');
  process.exit(1);
}

if (!checkApk()) {
  console.error('❌ E2E APK not found!');
  console.error('   Please build the APK first:');
  console.error('   npm run e2e:build');
  process.exit(1);
}

console.log('✅ Prerequisites met. Running E2E tests...');
console.log('   This may take several minutes...\n');

// Run the E2E tests
const e2e = spawn('./scripts/run-e2e.sh', ['--configuration', 'android.emu.debug'], {
  stdio: 'inherit',
  cwd: projectRoot
});

e2e.on('close', (code) => {
  if (code === 0) {
    console.log('\n✅ E2E tests passed!');
  } else {
    console.log('\n❌ E2E tests failed!');
    process.exit(code);
  }
});

e2e.on('error', (error) => {
  console.error('\n❌ Error running E2E tests:', error);
  process.exit(1);
});