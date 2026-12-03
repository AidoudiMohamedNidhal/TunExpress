import { build, context } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const dist = path.join(root, 'dist');
await mkdir(path.join(dist, 'assets'), { recursive: true });
const html = (await readFile(path.join(root, 'index.html'), 'utf8')).replace('<script type="module" src="/src/main.jsx"></script>', '<link rel="stylesheet" href="/assets/app.css"/><script type="module" src="/assets/app.js"></script>');
await writeFile(path.join(dist, 'index.html'), html);
const watch = process.argv.includes('--watch');
const options = { entryPoints: [path.join(root, 'src/main.jsx')], bundle: true, minify: !watch, sourcemap: watch, format: 'esm', target: ['es2022'], outfile: path.join(dist, 'assets/app.js'), logLevel: 'info', define: { 'process.env.NODE_ENV': JSON.stringify(watch ? 'development' : 'production') } };
if (watch) {
  const compiler = await context(options);
  await compiler.watch();
  console.log('Interface reconstruite à chaque modification. Rechargez le navigateur sur http://127.0.0.1:4000.');
} else await build(options);
