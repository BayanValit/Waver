// Dev watch: one initial build (esbuild + locales injection, exactly like
// `npm run build`), then a rebuild on every change under widget-src/
// (code.tsx or a locale JSON). No extra dependencies: esbuild's own JS
// API + fs.watch on widget-src/ (ui.html is an OUTPUT of the injection —
// watching it would loop). The old `npm run build -- --watch` was broken
// twice: npm appends the flag to the END of the whole script, so it landed
// on inject-locales.cjs (which ignores it) and never reached esbuild.
'use strict';
const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');
const esbuild = require('esbuild');

const root = path.resolve(__dirname, '..');
const entry = path.join(root, 'widget-src', 'code.tsx');
const outfile = path.join(root, 'dist', 'code.js');

let busy = false;
let pending = false;
let timer = null;

async function build() {
  if (busy) {
    pending = true; // a save fires several fs events — coalesce them
    return;
  }
  busy = true;
  try {
    await esbuild.build({
      entryPoints: [entry],
      bundle: true,
      outfile: outfile,
      target: 'es6',
      logLevel: 'info',
    });
    // locales injection — the same one-shot script as `npm run build`
    execFileSync(process.execPath, [path.join(root, 'scripts', 'inject-locales.cjs')], { stdio: 'inherit' });
  } catch (e) {
    // esbuild prints the error itself; anything else (the injection exit) —
    // surface it and keep watching
    if (e && e.message && String(e.message).indexOf('with exit code') === -1) console.error(e.message || e);
  } finally {
    busy = false;
    if (pending) {
      pending = false;
      build();
    }
  }
}

build().then(() => {
  console.log('Watching for changes in widget-src/ … (Ctrl+C to stop)');
  fs.watch(path.join(root, 'widget-src'), { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(build, 80);
  });
});