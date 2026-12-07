/* global __dirname */
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "dist");
http
  .createServer((req, res) => {
    if (req.url.startsWith("/api/")) {
      const proxy = http.request(
        {
          hostname: "127.0.0.1",
          port: 8000,
          path: req.url,
          method: req.method,
          headers: { ...req.headers, host: "127.0.0.1:8000" },
        },
        (upstream) => {
          res.writeHead(upstream.statusCode, upstream.headers);
          upstream.pipe(res);
        },
      );
      proxy.on("error", () => {
        res.writeHead(502, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({ detail: "Start the Django backend on port 8000." }),
        );
      });
      req.pipe(proxy);
      return;
    }
    let file;
    try {
      file = path.resolve(
        root,
        "." + decodeURIComponent(req.url.split("?")[0]),
      );
    } catch {
      res.writeHead(400);
      res.end();
      return;
    }
    if (file !== root && !file.startsWith(root + path.sep)) {
      res.writeHead(403);
      res.end();
      return;
    }
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory())
      file = path.join(root, "index.html");
    const mime =
      {
        ".html": "text/html",
        ".js": "text/javascript",
        ".css": "text/css",
        ".png": "image/png",
        ".ttf": "font/ttf",
        ".ico": "image/x-icon",
      }[path.extname(file)] || "application/octet-stream";
    const stream = fs.createReadStream(file);
    stream.on("error", () => {
      if (!res.headersSent) res.writeHead(503, { "Retry-After": "2" });
      res.end("Preview is rebuilding. Refresh in a moment.");
    });
    stream.on("open", () => {
      res.writeHead(200, { "Content-Type": mime, "Cache-Control": "no-store" });
      stream.pipe(res);
    });
  })
  .listen(5174, "127.0.0.1", () =>
    console.log("Native web preview: http://127.0.0.1:5174"),
  );
