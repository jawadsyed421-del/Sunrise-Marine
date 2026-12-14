# Sunrise Marine

Website for Sunrise Marine, ship chandlers at Ferry Wharf, Mumbai.

- Website: the files in this folder. Every push to `main` publishes them to GitHub Pages (`.github/workflows/pages.yml`).
- It is installable as an app straight from the browser (PWA: `manifest.webmanifest`, `sw.js`).
- Android / iOS app: see [app/README.md](app/README.md). The app loads the live website, so website updates reach the app automatically.

Local preview: `node tools/serve.js` then open http://localhost:5173
