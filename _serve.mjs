import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const files = {
  "/": "work-orders-preview.html",
  "/work-orders": "work-orders-preview.html",
  "/maintenance": "maintenance-preview.html",
};

http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  const file = files[url.pathname] || (url.pathname === "/maintenance.html" ? "maintenance-preview.html" : null);
  if (!file) {
    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not found");
    return;
  }
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(fs.readFileSync(path.join(root, file)));
}).listen(8081, () => console.log("http://localhost:8081/maintenance"));
