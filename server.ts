import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import categoriesHandler from './api/categories.ts';
import entityHandler from './api/entity.ts';
import questionsHandler from './api/questions.ts';
import rankingsHandler from './api/rankings.ts';
import type { ProxyRequest } from './api/_genrank.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function toQueryRecord(req: Request): ProxyRequest['query'] {
  const record: ProxyRequest['query'] = {};
  for (const [k, v] of Object.entries(req.query)) {
    if (typeof v === 'string') {
      record[k] = v;
    } else if (Array.isArray(v)) {
      record[k] = v.map((item) => String(item));
    }
  }
  return record;
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.get('/api/categories', async (req: Request, res: Response) => {
    await categoriesHandler({ method: req.method, query: toQueryRecord(req) }, res);
  });

  app.get('/api/rankings', async (req: Request, res: Response) => {
    await rankingsHandler({ method: req.method, query: toQueryRecord(req) }, res);
  });

  app.get('/api/questions', async (req: Request, res: Response) => {
    await questionsHandler({ method: req.method, query: toQueryRecord(req) }, res);
  });

  app.get('/api/entity', async (req: Request, res: Response) => {
    await entityHandler({ method: req.method, query: toQueryRecord(req) }, res);
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({
      ok: false,
      code: 'not_found',
      status: 404,
      message: '존재하지 않는 API 경로입니다.',
      hint: '지원 경로: /api/categories, /api/rankings, /api/questions, /api/entity',
    });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
