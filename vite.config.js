import { download } from "./product-fetch.js";
import { defineConfig, loadEnv } from "vite";
export default defineConfig(({ mode }) => {
  const { VIBECODE_KEY } = loadEnv(mode, process.cwd(), "VIBECODE_");
  return {
    server: { cors: false },
    plugins: [
      {
        name: "local-stylist",
        configureServer(server) {
          server.middlewares.use("/api", async (req, res, next) => {
            if (!["/style", "/product"].includes(req.url)) return next();
            if (
              req.method !== "POST" ||
              req.headers.origin !== "http://localhost:1420" ||
              req.headers.host !== "localhost:1420" ||
              req.headers["content-type"] !== "application/json"
            )
              return res.writeHead(403).end();

            try {
              let raw = "";
              req.setEncoding("utf8");
              for await (const part of req) {
                raw += part;
                if (raw.length > 16000000) return res.writeHead(413).end();
              }
              if (req.url === "/product") {
                const { url, image } = JSON.parse(raw);
                const data = await download(
                  url,
                  image,
                  AbortSignal.timeout(12000),
                );
                res.setHeader("Content-Type", "application/json");
                return res.end(JSON.stringify(data));
              }
              if (!VIBECODE_KEY) return res.writeHead(503).end();
              const { input, search } = JSON.parse(raw);
              const response = await fetch(
                "https://vibecode.moe/v1/responses",
                {
                  method: "POST",
                  headers: {
                    Authorization: "Bearer " + VIBECODE_KEY,
                    "Content-Type": "application/json",
                  },
                  body: JSON.stringify({
                    input,
                    model: "gpt-5.6-sol",
                    store: false,
                    tools: search ? [{ type: "web_search" }] : [],
                  }),
                  signal: AbortSignal.timeout(90000),
                },
              );
              if (!response.ok)
                return res
                  .writeHead(
                    [401, 402, 403, 413, 429, 504].includes(response.status)
                      ? response.status
                      : 502,
                  )
                  .end();
              const data = await response.json();
              const answer = data.output?.findLast((o) => o.type === "message")
                ?.content?.[0]?.text;
              if (!answer) throw Error();
              res.setHeader("Content-Type", "text/plain; charset=utf-8");
              res.end(answer);
            } catch (error) {
              res.writeHead(error.name === "TimeoutError" ? 504 : 502).end();
            }
          });
        },
      },
    ],
  };
});
