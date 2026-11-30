// Post-processes `expo export -p web` output (dist/) for static hosting on GitHub Pages:
//  - cross-origin isolation via coi-serviceworker (expo-sqlite on web needs SharedArrayBuffer,
//    and GitHub Pages cannot set COOP/COEP headers)
//  - web app manifest so the app can be added to the phone's home screen
//  - 404.html SPA fallback and .nojekyll (so the _expo folder is served)
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dist = 'dist';
const base = (process.env.EXPO_BASE_URL ?? '').replace(/\/$/, '');

copyFileSync('node_modules/coi-serviceworker/coi-serviceworker.min.js', join(dist, 'coi-serviceworker.js'));
copyFileSync('assets/icon.png', join(dist, 'icon.png'));

writeFileSync(join(dist, 'manifest.json'), JSON.stringify({
  name: 'Babaalvás',
  short_name: 'Babaalvás',
  lang: 'hu',
  start_url: `${base}/`,
  scope: `${base}/`,
  display: 'standalone',
  background_color: '#F6F3FB',
  theme_color: '#8E7CC3',
  icons: [{ src: `${base}/icon.png`, sizes: '1024x1024', type: 'image/png', purpose: 'any' }],
}, null, 2));

const indexPath = join(dist, 'index.html');
let html = readFileSync(indexPath, 'utf8');
const head = [
  `<script src="${base}/coi-serviceworker.js"></script>`,
  `<link rel="manifest" href="${base}/manifest.json">`,
  `<meta name="theme-color" content="#8E7CC3">`,
  `<meta name="apple-mobile-web-app-capable" content="yes">`,
  `<meta name="mobile-web-app-capable" content="yes">`,
  `<meta name="apple-mobile-web-app-title" content="Babaalvás">`,
  `<link rel="apple-touch-icon" href="${base}/icon.png">`,
].join('\n    ');
html = html.replace(/<head>/i, `<head>\n    ${head}`);
html = html.replace(/<html([^>]*)lang="[^"]*"/i, '<html$1lang="hu"');
writeFileSync(indexPath, html);
writeFileSync(join(dist, '404.html'), html);
writeFileSync(join(dist, '.nojekyll'), '');
console.log(`Web build post-processed for base "${base || '/'}"`);
