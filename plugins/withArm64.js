const {
  withAppBuildGradle,
  withGradleProperties,
} = require("@expo/config-plugins");

module.exports = function withArm64(config) {
  config = withAppBuildGradle(config, (config) => {
    let contents = config.modResults.contents;

    if (!contents.includes('abiFilters "arm64-v8a"')) {
      contents = contents.replace(
        /defaultConfig\s*\{/,
        `defaultConfig {
          ndk {
            abiFilters "arm64-v8a"
          }
        `
      );
    }

    config.modResults.contents = contents;
    return config;
  });

  config = withGradleProperties(config, (config) => {
    const properties = config.modResults;

    const existing = properties.find(
      (item) =>
        item.type === "property" &&
        item.key === "reactNativeArchitectures"
    );

    if (existing) {
      existing.value = "arm64-v8a";
    } else {
      properties.push({
        type: "property",
        key: "reactNativeArchitectures",
        value: "arm64-v8a",
      });
    }

    return config;
  });

  return config;
};