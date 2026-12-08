import { createServer } from "node:http";
import { readFile, mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { identify } from "./.agents/skills/plant-identify/scripts/identify.mjs";

const root = fileURLToPath(new URL(".", import.meta.url));
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg" };
const limit = 8 * 1024 * 1024;
let busy = false;

createServer(async (req, res) => {
  const reply = (status, payload) => res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" }).end(JSON.stringify(payload));
  const host = "127.0.0.1:8765";
  if (req.headers.host !== host) return reply(403, { error: "host" });
  if (req.method === "POST" && req.url === "/api/identify") {
    if (req.headers.origin !== `http://${host}`) return reply(403, { error: "origin" });
    if (req.headers["content-type"] !== "image/jpeg") return reply(415, { error: "image" });
    if (Number(req.headers["content-length"]) > limit) return reply(413, { error: "size" });
    if (busy) return reply(429, { error: "busy" });
    busy = true;
    let directory;
    try {
      const chunks = [];
      let length = 0;
      for await (const chunk of req) {
        length += chunk.length;
        if (length > limit) return reply(413, { error: "size" });
        chunks.push(chunk);
      }
      const photo = Buffer.concat(chunks);
      if (photo[0] !== 255 || photo[1] !== 216) return reply(400, { error: "image" });
      directory = await mkdtemp(join(tmpdir(), "plant-identify-"));
      const filename = join(directory, "photo.jpg");
      await writeFile(filename, photo);
      return reply(200, { matches: await identify(filename) });
    } catch (error) {
      console.error(error.stderr?.toString() || error.message);
      return reply(503, { error: error.code === "ENOENT" ? "model_missing" : "model_unavailable" });
    } finally {
      busy = false;
      if (directory) await rm(directory, { recursive: true, force: true }).catch(console.error);
    }
  }
  if (req.method !== "GET") return reply(405, { error: "method" });
  const path = req.url?.split("?")[0] === "/" ? "plant-identify.html" : req.url?.split("?")[0].slice(1);
  const type = mime[extname(path || "")];
  if (!type || !/^(?:assets\/)?[a-z0-9_-]+(?:\/[a-z0-9_-]+)*\.[a-z]+$/i.test(path)) return reply(404, { error: "not_found" });
  try {
    const data = await readFile(join(root, path));
    res.writeHead(200, { "Content-Type": type }).end(data);
  } catch {
    reply(404, { error: "not_found" });
  }
}).listen(8765, "127.0.0.1", () => console.log("http://127.0.0.1:8765/"));
