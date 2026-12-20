// Injects the locale dictionaries into ui.html at the
// <script id="locales-data"></script> marker.
//
// The single source of truth for strings is widget-src/locales/*.json
// (any number of dictionaries); the generated block inside ui.html must
// not be edited by hand — `npm run build` regenerates it.
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const dir = path.join(root, 'widget-src', 'locales');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
if (!files.length) {
  console.error('Locales: no *.json dictionaries in widget-src/locales/');
  process.exit(1);
}
const locales = {};
for (const f of files) locales[f.replace(/\.json$/, '')] = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));

// every dictionary must carry the same key set
const codes = Object.keys(locales);
const baseKeys = Object.keys(locales[codes[0]]).sort();
for (const code of codes) {
  const keys = Object.keys(locales[code]);
  const missing = baseKeys.filter((k) => keys.indexOf(k) === -1);
  const extra = keys.filter((k) => baseKeys.indexOf(k) === -1);
  if (missing.length || extra.length) {
    console.error('Locales: key mismatch in ' + code + '.json');
    console.error('  missing: ' + JSON.stringify(missing));
    console.error('  extra:   ' + JSON.stringify(extra));
    process.exit(1);
  }
}

const data = 'window.__LOCALES__ = ' + JSON.stringify(locales) + ';';
const htmlPath = path.join(root, 'ui.html');
const html = fs.readFileSync(htmlPath, 'utf8');
const marker = /<script id="locales-data">[\s\S]*?<\/script>/;
if (!marker.test(html)) {
  console.error('Locales: marker <script id="locales-data"></script> not found in ui.html');
  process.exit(1);
}
fs.writeFileSync(htmlPath, html.replace(marker, '<script id="locales-data">' + data + '</script>'));
console.log('Locales: injected ' + baseKeys.length + ' keys (' + codes.join(', ') + ') into ui.html');
