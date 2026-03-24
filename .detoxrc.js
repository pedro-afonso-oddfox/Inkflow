/** @type {import('detox/src/configuration/Configuration').DetoxConfig} */
module.exports = {
  testRunner: {
    args: {
      $0: 'jest',
      config: 'e2e/jest.config.js',
    },
    jest: {
      setupTimeout: 120_000,
    },
  },
  apps: {
    'android.debug': {
      type: 'android.apk',
      binaryPath: 'android/app/build/outputs/apk/debug/app-debug.apk',
      build:
        'cd android && ./gradlew :app:assembleDebug :app:assembleAndroidTest -DtestBuildType=debug',
      reversePorts: [8081],
      // Firestore and Auth emulator connections are long-lived (streaming/long-poll).
      // Detox's NetworkIdlingResource would wait forever for them to complete.
      // Blacklisting these URL patterns lets Detox proceed normally.
      launchArgs: {
        detoxURLBlacklist: JSON.stringify([
          '.*\\/google\\.firestore\\..*\\/Listen.*',
          '.*10\\.0\\.2\\.2:9099.*',
          '.*10\\.0\\.2\\.2:8080.*',
        ]),
      },
    },
  },
  devices: {
    emulator: {
      type: 'android.emulator',
      device: { avdName: process.env.DETOX_AVD_NAME || 'Pixel_8' },
    },
  },
  configurations: {
    'android.emu.debug': {
      device: 'emulator',
      app: 'android.debug',
    },
  },
};
