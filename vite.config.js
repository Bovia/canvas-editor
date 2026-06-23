import { defineConfig, loadEnv } from 'vite';

/** 本地开发时模拟 /api 路由（无 OPENAI_API_KEY 时返回 mock 渐变图） */
function aiDevApiPlugin(mode) {
  const env = loadEnv(mode, process.cwd(), '');
  const hasKey = Boolean(env.OPENAI_API_KEY);

  function mockGradient(count) {
    const hues = [220, 280, 30, 160];
    return Array.from({ length: count }, (_, i) => {
      const h = hues[i % hues.length];
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="hsl(${h},70%,55%)"/><stop offset="100%" stop-color="hsl(${(h + 40) % 360},65%,40%)"/></linearGradient></defs><rect width="512" height="512" fill="url(#g)"/></svg>`;
      const b64 = Buffer.from(svg).toString('base64');
      return { dataUrl: `data:image/svg+xml;base64,${b64}` };
    });
  }

  return {
    name: 'ai-dev-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url?.split('?')[0];

        if (url === '/api/ai-status') {
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            available: hasKey || env.AI_DEV_MOCK === '1',
            provider: hasKey ? 'openai' : 'mock',
            dailyLimit: 10,
            mock: !hasKey && env.AI_DEV_MOCK === '1',
          }));
          return;
        }

        if (url === '/api/generate-image' && req.method === 'POST') {
          let body = '';
          req.on('data', c => { body += c; });
          req.on('end', async () => {
            res.setHeader('Content-Type', 'application/json');
            try {
              const parsed = JSON.parse(body || '{}');
              const count = Math.min(4, Math.max(1, Number(parsed.count) || 1));

              if (hasKey) {
                const mod = await import('../api/generate-image.js');
                await mod.default(req, res);
                return;
              }

              if (env.AI_DEV_MOCK !== '1') {
                res.statusCode = 503;
                res.end(JSON.stringify({
                  error: 'AI 服务未配置',
                  hint: '设置 OPENAI_API_KEY 或 AI_DEV_MOCK=1 启用本地 mock',
                }));
                return;
              }

              res.statusCode = 200;
              res.end(JSON.stringify({ images: mockGradient(count), size: '1024x1024', mock: true }));
            } catch (e) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: e.message }));
            }
          });
          return;
        }

        next();
      });
    },
  };
}

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [aiDevApiPlugin(mode)],
  server: {
    port: 5174,
    open: true,
  },
}));
