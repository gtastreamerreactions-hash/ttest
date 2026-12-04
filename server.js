const http = require("http");

const PORT = process.env.PORT || 10000;
const ORIGIN = "http://loaraibi.store:8880";

const server = http.createServer((req, res) => {
  const targetUrl = new URL(req.url, ORIGIN);
  const publicHost = req.headers["x-forwarded-host"] || req.headers.host;
  const proto = req.headers["x-forwarded-proto"] || "https";

  const options = {
    hostname: targetUrl.hostname,
    port: targetUrl.port || 8880,
    path: targetUrl.pathname + targetUrl.search,
    method: req.method,
    headers: {
      Host: `${targetUrl.hostname}:${targetUrl.port || 8880}`,
      "User-Agent": req.headers["user-agent"] || "VLC/3.0.20",
      "Accept-Encoding": "identity",
    },
  };

  const proxyReq = http.request(options, (proxyRes) => {
    const contentType = proxyRes.headers["content-type"] || "";
    const isPlaylist =
      targetUrl.pathname.includes("get.php") ||
      targetUrl.pathname.includes(".m3u") ||
      contentType.includes("mpegurl") ||
      contentType.includes("text");

    if (isPlaylist) {
      let body = "";
      proxyRes.setEncoding("utf8");
      proxyRes.on("data", (chunk) => (body += chunk));
      proxyRes.on("end", () => {
        const rewritten = body.replaceAll(
          ORIGIN,
          `${proto}://${publicHost}`
        );
        const headers = { ...proxyRes.headers };
        delete headers["content-length"];
        headers["access-control-allow-origin"] = "*";
        res.writeHead(proxyRes.statusCode || 200, headers);
        res.end(rewritten);
      });
    } else {
      const headers = { ...proxyRes.headers };
      headers["access-control-allow-origin"] = "*";
      res.writeHead(proxyRes.statusCode || 200, headers);
      proxyRes.pipe(res);
    }
  });

  proxyReq.on("error", (err) => {
    res.writeHead(502, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Erro ao conectar na origem: " + err.message);
  });

  proxyReq.end();
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Proxy rodando na porta ${PORT}`);
});
