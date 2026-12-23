import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative paths, so the build also works inside the phone app.
  base: './',
  // One node_modules folder for the whole project.
  cacheDir: '../node_modules/.vite',
});
