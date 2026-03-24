/**
 * BABEL CONFIG
 *
 * 📚 LESSON: Babel transforms your modern JS/TS code into something
 * React Native's JavaScript engine can understand.
 *
 * Key plugins here:
 * - babel-preset-expo: core RN + TypeScript support
 * - module-resolver: enables @components/... path aliases
 * - react-native-reanimated/plugin: MUST be last — it patches async worklets
 *
 * NativeWind v4 no longer needs a babel plugin — it works via metro.config.js.
 */
module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      ["babel-preset-expo", { jsxImportSource: "nativewind" }],
    ],
    plugins: [
      [
        "module-resolver",
        {
          root: ["./"],
          alias: {
            "@": "./src",
            "@components": "./src/components",
            "@hooks": "./src/hooks",
            "@stores": "./src/stores",
            "@services": "./src/services",
            "@/types": "./src/types",
            "@utils": "./src/utils",
            "@config": "./src/config",
            "@theme": "./src/theme",
          },
        },
      ],
      // reanimated/plugin must always be LAST
      "react-native-reanimated/plugin",
    ],
  };
};
