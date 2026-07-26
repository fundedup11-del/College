const nextConfig = require("eslint-config-next");

module.exports = [
  ...nextConfig,
  {
    files: ["**/*.{ts,tsx,js,jsx,mjs,mts,cts}"],
    rules: {
      "react/no-unescaped-entities": "off"
    }
  }
];
