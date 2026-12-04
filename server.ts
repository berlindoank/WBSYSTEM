import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { attachSqlApiRoutes } from './server/sqlApi.cjs';

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '5mb' }));
  attachSqlApiRoutes(app, path.resolve(process.cwd(), 'data', 'timbangnusa.db'));

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TimbangNusa SQL server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
