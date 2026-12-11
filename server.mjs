import http from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import compression from "compression";
import { scramjetPath } from "@mercuryworkshop/scramjet/path";
import { server as wisp } from "@mercuryworkshop/wisp-js/server";

const require = createRequire(import.meta.url);
const { version } = require("./package.json");

// Web traffic only needs TCP. Keep loopback/private-network blocks at their defaults.
wisp.options.allow_udp_streams = false;

// A bad upstream socket should be logged, not take down the whole free instance.
process.on("uncaughtException", error => console.error("uncaught exception:", error));
process.on("unhandledRejection", error => console.error("unhandled rejection:", error));
const dirOf = specifier => path.dirname(require.resolve(specifier));
const app = express();
const port = Number(process.env.PORT || 8080);
const publicPath = fileURLToPath(new URL("./public/", import.meta.url));

app.disable("x-powered-by");
app.use(compression());
app.get("/health", (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json({ status: "ok", app: "orbit", version });
});

app.use((_req, res, next) => {
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
  next();
});

const immutableStatic = { maxAge: "7d", immutable: true, etag: true };
app.use("/scram/", express.static(scramjetPath, immutableStatic));
app.use("/utils/", express.static(dirOf("@mercuryworkshop/scramjet-utils"), immutableStatic));
app.use("/controller/", express.static(dirOf("@mercuryworkshop/scramjet-controller"), immutableStatic));
app.use("/libcurl/", express.static(dirOf("@mercuryworkshop/libcurl-transport"), immutableStatic));
app.use(express.static(publicPath, { maxAge: 0, etag: true, setHeaders(res, file) {
  res.setHeader("Cache-Control", "no-cache");
} }));

const server = http.createServer(app);
server.on("upgrade", (req, socket, head) => {
  const pathname = new URL(req.url ?? "/", "http://localhost").pathname;
  if (pathname === "/wisp/") {
    req.url = pathname;
    wisp.routeRequest(req, socket, head);
    return;
  }
  socket.end();
});

server.listen(port, "0.0.0.0", () => {
  console.log(`Orbit running at http://localhost:${port}`);
});
