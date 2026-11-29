import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";

const root = resolve("dist");
const mime = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".html": "text/html",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};
createServer(async (request, response) => {
  const route = new URL(request.url, "http://localhost").pathname;
  const prefix = "/midnight-racer/";
  const relative = route.startsWith(prefix) ? route.slice(prefix.length) : null;
  const path = resolve(root, relative || "index.html");
  try {
    if (relative === null || !path.startsWith(root + sep))
      throw new Error("Not found");
    const bytes = await readFile(path);
    response.writeHead(200, {
      "Content-Type": mime[extname(path)] ?? "application/octet-stream",
    });
    response.end(bytes);
  } catch {
    response.writeHead(404).end();
  }
}).listen(4173, "127.0.0.1", () => {
  console.log(
    "Midnight Racer is ready at http://127.0.0.1:4173/midnight-racer/",
  );
});
