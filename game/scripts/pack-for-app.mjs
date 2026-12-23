// Packs the whole game into one HTML page and stores it in the phone app.
// The app then needs no internet and no web server. Run with: npm run pack-game
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const target = fileURLToPath(new URL('../../phone/gameHtml.ts', import.meta.url));

const result = await build({
  root,
  logLevel: 'warn',
  build: {
    write: false,
    assetsInlineLimit: Infinity,
    chunkSizeWarningLimit: 5000,
    rolldownOptions: { output: { codeSplitting: false } },
  },
});

const files = new Map((Array.isArray(result) ? result[0] : result).output.map((file) => [file.fileName, file]));
const page = files.get('index.html');
if (!page) throw new Error('The build made no index.html');

const textOf = (path) => {
  const file = files.get(path.replace(/^\.\//, ''));
  if (!file) throw new Error(`The page asks for ${path}, but the build did not make it`);
  return String(file.type === 'chunk' ? file.code : file.source);
};

const html = String(page.source)
  .replace(/\s*<link rel="icon"[^>]*>/, '')
  .replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_, path) => `<style>${textOf(path)}</style>`)
  .replace(
    /<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g,
    (_, path) => `<script type="module">${textOf(path).replaceAll('</script', '<\\/script')}</script>`,
  );

const leftover = html.match(/(?:src|href)="\.\/[^"]*"/);
if (leftover) throw new Error(`Still points at another file: ${leftover[0]}`);

writeFileSync(
  target,
  `// Made by "npm run pack-game". Do not edit by hand.\nexport default ${JSON.stringify(html)};\n`,
);
console.log(`Game packed into the app: ${(html.length / 1024).toFixed(0)} KB`);
