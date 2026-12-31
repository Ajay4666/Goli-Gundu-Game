// npm run build : src/ becomes game.js, game.css and the pictures and letters in assets/ (each with a new name when it changes, so browsers may keep it for ever).
// npm run watch : the same again after every change.
import { rmSync } from 'fs'; import { context, build } from 'esbuild';
const watch = process.argv.includes('--watch'), o = { entryPoints: ['src/main.js'], bundle: true, minify: !watch, format: 'iife', outfile: 'game.js', loader: { '.woff2': 'file', '.woff': 'file', '.webp': 'file' }, assetNames: 'assets/[name]-[hash]', logLevel: 'info' };
rmSync('assets', { recursive: true, force: true }); if (watch) await (await context(o)).watch(); else await build(o);
