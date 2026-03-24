/**
 * METRO CONFIG
 *
 * 📚 LESSON: Metro is React Native's JavaScript bundler (like webpack for web).
 * This config adds NativeWind v4 support and path alias resolution.
 *
 * The withNativeWind wrapper enables Tailwind CSS class processing at build time.
 */

const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);

// Ensure Metro resolves the react-native export condition for packages like
// @firebase/auth that ship separate browser and react-native builds.
config.resolver.unstable_conditionNames = ["react-native", "require", "default"];

// Enable path aliases defined in tsconfig.json paths
config.resolver.alias = {
  "@": "./src",
  "@components": "./src/components",
  "@hooks": "./src/hooks",
  "@stores": "./src/stores",
  "@services": "./src/services",
  "@/types": "./src/types",
  "@utils": "./src/utils",
  "@config": "./src/config",
  "@theme": "./src/theme",
};

module.exports = withNativeWind(config, { input: "./global.css" });
