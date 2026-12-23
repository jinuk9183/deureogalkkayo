import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import categoriesHandler from './api/categories.ts';
import citationsHandler from './api/citations.ts';
import entityHandler from './api/entity.ts';
import graphHandler from './api/graph.ts';
import historyHandler from './api/history.ts';
import matrixHandler from './api/matrix.ts';
import questionResultsHandler from './api/question-results.ts';
import questionsHandler from './api/questions.ts';
import rankingsHandler from './api/rankings.ts';
import runsHandler from './api/runs.ts';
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

function getCliArg(flag: string): string | undefined {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === flag && i + 1 < args.length) return args[i + 1];
    if (arg.startsWith(`${flag}=`)) return arg.slice(flag.length + 1);
  }
  return undefined;
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((_req: Request, res: Response, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  const portArg = Number(getCliArg('--port'));
  const portEnv = Number(process.env.PORT);
  const port =
    Number.isInteger(portArg) && portArg > 0 && portArg < 65536
      ? portArg
      : Number.isInteger(portEnv) && portEnv > 0 && portEnv < 65536
        ? portEnv
        : 3000;
  const host = getCliArg('--host') || process.env.HOST || '0.0.0.0';
  const isProd = process.env.NODE_ENV === 'production';

  app.get('/api/runs', async (req: Request, res: Response) => {
    await runsHandler({ method: req.method, query: toQueryRecord(req) }, res);
  });

  app.get('/api/categories', async (req: Request, res: Response) => {
    await categoriesHandler({ method: req.method, query: toQueryRecord(req) }, res);
  });

  app.get('/api/rankings', async (req: Request, res: Response) => {
    await rankingsHandler({ method: req.method, query: toQueryRecord(req) }, res);
  });

  app.get('/api/questions', async (req: Request, res: Response) => {
    await questionsHandler({ method: req.method, query: toQueryRecord(req) }, res);
  });

  app.get('/api/matrix', async (req: Request, res: Response) => {
    await matrixHandler({ method: req.method, query: toQueryRecord(req) }, res);
  });

  app.get('/api/question-results', async (req: Request, res: Response) => {
    await questionResultsHandler({ method: req.method, query: toQueryRecord(req) }, res);
  });

  app.get('/api/citations', async (req: Request, res: Response) => {
    await citationsHandler({ method: req.method, query: toQueryRecord(req) }, res);
  });

  app.get('/api/history', async (req: Request, res: Response) => {
    await historyHandler({ method: req.method, query: toQueryRecord(req) }, res);
  });

  app.get('/api/graph', async (req: Request, res: Response) => {
    await graphHandler({ method: req.method, query: toQueryRecord(req) }, res);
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
      hint: '지원 경로: /api/runs, /api/categories, /api/rankings, /api/citations, /api/history, /api/graph, /api/questions, /api/matrix, /api/question-results, /api/entity',
    });
  });

  const CAR_ALIASES: Record<string, string> = {
    'tesla-model-y': 'tesla-modely',
  };

  const ITEM_ALIASES: Record<string, string> = {
    'stokke-yoyo3': 'stroller-yoyo3',
    'stokke-yoyo2': 'stroller-yoyo2',
    'bugaboo-dragonfly': 'stroller-dragonfly',
    'bugaboo-fox5': 'stroller-fox5',
    'bugaboo-butterfly': 'stroller-butterfly',
    'cybex-priam': 'stroller-priam',
    'joolz-aer-plus': 'stroller-joolz-aer-plus',
  };

  if (isProd) {
    // Handle canonical redirects for car/item aliases identically to vercel.json
    app.get('/car/:slug', (req: Request, res: Response, next) => {
      const slug = req.params.slug;
      const target = CAR_ALIASES[slug];
      if (target) {
        res.redirect(301, `/car/${target}`);
        return;
      }
      next();
    });
    app.get('/item/:slug', (req: Request, res: Response, next) => {
      const slug = req.params.slug;
      const target = ITEM_ALIASES[slug];
      if (target) {
        res.redirect(301, `/item/${target}`);
        return;
      }
      next();
    });
  }

  if (!isProd) {
    app.use((req: Request, res: Response, next) => {
      const p = req.path;
      if (
        p === '/server.ts' ||
        p.startsWith('/.env') ||
        p.startsWith('/.git') ||
        p === '/bun.lock' ||
        p === '/vercel.json' ||
        p.startsWith('/scripts/')
      ) {
        res.status(404).end();
        return;
      }
      next();
    });
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ...(hmrDisabled ? { hmr: false, watch: null } : {}),
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false, dotfiles: 'deny' }));
    app.get('*', (req: Request, res: Response) => {
      // Safely check if a prerendered route exists inside distDir
      const rel = req.path.replace(/^\/+|\/+$/g, '');
      if (rel && !rel.includes('..')) {
        const candidate = path.resolve(distDir, rel, 'index.html');
        if (candidate.startsWith(distDir + path.sep) && fs.existsSync(candidate)) {
          res.sendFile(candidate);
          return;
        }
      }
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const server = app.listen(port, host, () => {
    console.log(`Server listening on http://localhost:${port}`);
  });
  server.on('error', (err) => {
    console.error(`Failed to bind ${host}:${port}:`, err);
    process.exit(1);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
