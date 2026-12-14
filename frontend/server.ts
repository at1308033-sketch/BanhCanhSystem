import express from "express";
import path from "path";
import { installCsrfDemo } from './csrf-demo-server';

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  const csrfDemoMode = installCsrfDemo(app);

  app.get("/health", (_req, res) => {
    res.status(200).json({ status: "ok" });
  });

  app.get("/runtime-config.js", (_req, res) => {
    const apiUrl = process.env.VITE_API_URL || process.env.API_URL || "";
    const csrfDemoStorage = csrfDemoMode ? 'database' : undefined;
    const payload = JSON.stringify({ apiUrl, csrfDemoMode, csrfDemoStorage }).replace(/</g, "\\u003c");
    res.setHeader("Content-Type", "application/javascript; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.send(`window.__APP_CONFIG__ = ${payload};\n`);
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, ...(csrfDemoMode ? { hmr: false } : {}) },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const host = csrfDemoMode ? '127.0.0.1' : '0.0.0.0';
  app.listen(PORT, host, () => {
    console.log(`Server running on http://${host}:${PORT}`);
  });
}

startServer();
