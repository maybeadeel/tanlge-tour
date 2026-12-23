// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'phone/gameHtml.ts'],
  },
  {
    // "import gsap from 'gsap'" is how the makers of GSAP want it.
    files: ['game/**'],
    rules: { 'import/no-named-as-default': 'off' },
  },
]);
