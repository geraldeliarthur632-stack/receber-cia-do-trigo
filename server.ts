import path from 'node:path';
import express from 'express';
import {createServer as createViteServer} from 'vite';
import {attachApiRoutes} from './src/serverApi.ts';

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  attachApiRoutes(app);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Cia do Trigo - Receber Pedidos rodando em http://0.0.0.0:${PORT}`);
  });
}

void startServer();
