import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

async function files(root, prefix = "") {
  const entries = await readdir(join(root, prefix), { withFileTypes: true });
  const result = await Promise.all(
    entries.map((entry) => {
      const relative = prefix + entry.name;
      return entry.isDirectory() ? files(root, relative + "/") : [relative];
    }),
  );
  return result.flat();
}

const assets = (await files("dist")).filter((name) => name !== "sw.js").sort();
const hash = createHash("sha256");
for (const name of assets)
  hash.update(name).update(await readFile(join("dist", name)));
const version = hash.digest("hex").slice(0, 16);

await writeFile(
  "dist/sw.js",
  `
const ROOT = self.registration.scope;
const PREFIX = 'midnight-racer:' + ROOT + ':';
const CACHE = PREFIX + '${version}';
const INDEX = new URL('index.html', ROOT).href;
const ASSETS = ${JSON.stringify(assets)}.map((name) => new URL(name, ROOT).href);
const KNOWN = new Set(ASSETS);

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(ROOT)) return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).catch(async () => (await caches.open(CACHE)).match(INDEX)));
  } else if (KNOWN.has(event.request.url)) {
    event.respondWith(caches.open(CACHE).then(async (cache) => (await cache.match(event.request)) || fetch(event.request)));
  }
});
`,
);
console.log(`Offline shell ${version}: ${assets.length} assets.`);
