/**
 * Renders the app icon, Android adaptive icon layers, splash image, favicon and
 * notification icon from one SVG mark. The PNGs are committed, so you only need
 * this if you change the design.
 *
 *   node scripts/generate-icons.mjs
 *
 * Needs Playwright with Chromium available (`npm i -D playwright && npx playwright install chromium`).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'assets', 'images');
const brandDir = join(root, 'assets', 'brand');

const DEFS = `
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#6D28D9"/>
    <stop offset="0.5" stop-color="#C026D3"/>
    <stop offset="1" stop-color="#EF4444"/>
  </linearGradient>
  <linearGradient id="ringGrad" gradientUnits="userSpaceOnUse" x1="512" y1="100" x2="512" y2="980">
    <stop offset="0" stop-color="#A78BFA"/>
    <stop offset="0.5" stop-color="#D946EF"/>
    <stop offset="1" stop-color="#EF4444"/>
  </linearGradient>
  <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
    <stop offset="0" stop-color="#5B21B6" stop-opacity="0.55"/>
    <stop offset="0.7" stop-color="#2A1748" stop-opacity="0.25"/>
    <stop offset="1" stop-color="#0B0A10" stop-opacity="0"/>
  </radialGradient>`;

const BLACK = '#0B0A10';

/** The figure: arms up in a stretch, drawn in a 1024 box. */
function figure(color = '#fff') {
  return `
  <g fill="none" stroke="${color}" stroke-width="74" stroke-linecap="round" stroke-linejoin="round">
    <path d="M318 286 L512 474 L706 286"/>
    <path d="M512 474 L512 650"/>
    <path d="M404 842 L512 650 L620 842"/>
  </g>
  <circle cx="512" cy="282" r="74" fill="${color}"/>`;
}

/** A progress ring around the figure, echoing the in-app rings. */
function ring(stroke = 'url(#ringGrad)', track = 'rgba(255,255,255,0.12)') {
  const r = 420;
  const c = 2 * Math.PI * r;
  return `
  <circle cx="512" cy="540" r="${r}" fill="none" stroke="${track}" stroke-width="44"/>
  <circle cx="512" cy="540" r="${r}" fill="none" stroke="${stroke}" stroke-width="44" stroke-linecap="round"
    stroke-dasharray="${(c * 0.74).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 512 540)"/>`;
}

const svg = (size, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024"><defs>${DEFS}</defs>${body}</svg>`;

/** Shrinks content about the centre (for safe zones). */
const scaled = (s, body) => `<g transform="translate(512 512) scale(${s}) translate(-512 -512)">${body}</g>`;

const markFull = `${ring()}${figure()}`;
const blackTile = (rx = 0) =>
  `<rect width="1024" height="1024" rx="${rx}" fill="${BLACK}"/><rect width="1024" height="1024" rx="${rx}" fill="url(#glow)"/>`;

const specs = [
  {
    file: 'icon.png',
    size: 1024,
    svg: svg(1024, `${blackTile()}${scaled(0.78, markFull)}`),
  },
  {
    file: 'android-icon-background.png',
    size: 1024,
    svg: svg(1024, blackTile()),
  },
  {
    // Android masks the outer third; keep the mark inside the 66% safe circle.
    file: 'android-icon-foreground.png',
    size: 1024,
    transparent: true,
    svg: svg(1024, scaled(0.56, markFull)),
  },
  {
    file: 'android-icon-monochrome.png',
    size: 1024,
    transparent: true,
    svg: svg(1024, scaled(0.56, `${ring('#fff', 'rgba(255,255,255,0.35)')}${figure()}`)),
  },
  {
    // Shown centred on the black splash background.
    file: 'splash-icon.png',
    size: 512,
    transparent: true,
    svg: svg(512, scaled(0.92, markFull)),
  },
  {
    file: 'favicon.png',
    size: 64,
    transparent: true,
    svg: svg(64, `<rect width="1024" height="1024" rx="230" fill="url(#bg)"/>${scaled(0.9, figure())}`),
  },
  {
    // Android status-bar icon: a white silhouette on transparent.
    file: 'notification-icon.png',
    size: 96,
    transparent: true,
    svg: svg(96, scaled(0.92, figure())),
  },
];

mkdirSync(out, { recursive: true });
mkdirSync(brandDir, { recursive: true });
writeFileSync(join(brandDir, 'icon.svg'), specs[0].svg);
writeFileSync(join(brandDir, 'mark.svg'), svg(1024, markFull));

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const spec of specs) {
  await page.setViewportSize({ width: spec.size, height: spec.size });
  await page.setContent(
    `<!doctype html><html><head><style>html,body{margin:0;padding:0;background:transparent}svg{display:block}</style></head><body>${spec.svg}</body></html>`,
  );
  await page.screenshot({ path: join(out, spec.file), omitBackground: !!spec.transparent, clip: { x: 0, y: 0, width: spec.size, height: spec.size } });
  console.log(`wrote assets/images/${spec.file} (${spec.size}px)`);
}
await browser.close();
