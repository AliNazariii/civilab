import http from "node:http";
import path from "node:path";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const port = Number(process.env.PORT || 4173);
const root = fileURLToPath(
  new URL(
    process.env.SERVE_DIST || process.argv.includes("--dist")
      ? "../dist/"
      : "../",
    import.meta.url,
  ),
);
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".md": "text/plain",
  ".json": "application/json",
  ".csv": "text/csv",
  ".png": "image/png",
  ".woff2": "font/woff2",
};
http
  .createServer(async (req, res) => {
    try {
      const pathname = decodeURIComponent(
        new URL(req.url, "http://localhost").pathname,
      );
      const file = path.resolve(
        root,
        "." + pathname + (pathname.endsWith("/") ? "index.html" : ""),
      );
      if (
        !file.startsWith(root) ||
        path
          .relative(root, file)
          .split(path.sep)
          .some((part) => part.startsWith("."))
      )
        throw Error();
      const data = await readFile(file);
      res.writeHead(200, {
        "Content-Type":
          (types[path.extname(file)] || "application/octet-stream") +
          "; charset=utf-8",
      });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end("پرونده پیدا نشد");
    }
  })
  .listen(port, "127.0.0.1", () =>
    console.log("نشانی سیویلَب: http://127.0.0.1:" + port),
  );
