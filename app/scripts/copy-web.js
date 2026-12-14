// Builds www/ for the app:
//   www/index.html  - launcher: opens the live website, or the bundled copy when offline
//   www/site/       - copy of the website bundled inside the app (offline fallback)
const fs = require('fs'), path = require('path');
const site = path.resolve(__dirname, '..', '..');
const app = path.resolve(__dirname, '..');
const www = path.join(app, 'www');
const include = ['index.html', 'products.html', 'styles.css', 'main.js', 'cart.js', 'products.js', 'whatsapp.js', 'sw.js', 'manifest.webmanifest', 'assets'];
fs.rmSync(www, { recursive: true, force: true });
for (const item of include) fs.cpSync(path.join(site, item), path.join(www, 'site', item), { recursive: true });
fs.copyFileSync(path.join(app, 'launcher', 'index.html'), path.join(www, 'index.html'));
console.log('Built', www);
