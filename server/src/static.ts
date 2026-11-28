// Em produção, o servidor também serve os arquivos do cliente já compilado (client/dist).
import { createReadStream, existsSync, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { dirname, extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const clientDist = normalize(join(dirname(fileURLToPath(import.meta.url)), "../../client/dist"));

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".wasm": "application/wasm",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

/** Serve o cliente já compilado (só existe depois de `npm run build`). */
export function serveStatic(req: IncomingMessage, res: ServerResponse): void {
  let urlPath = "/";
  try {
    urlPath = decodeURIComponent((req.url ?? "/").split("?")[0] ?? "/");
  } catch {
    res.writeHead(400).end();
    return;
  }
  let file = normalize(join(clientDist, urlPath));
  if (!existsSync(clientDist) || (file !== clientDist && !file.startsWith(clientDist + sep))) {
    res.writeHead(404).end("Não encontrado");
    return;
  }
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(clientDist, "index.html");
  res.writeHead(200, { "Content-Type": MIME[extname(file)] ?? "application/octet-stream" });
  createReadStream(file).pipe(res);
}
