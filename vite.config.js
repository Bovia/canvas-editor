import { defineConfig, loadEnv } from 'vite';
import { buildAiStatus, resolveAiProvider } from './api/lib/ai-config.js';
import { generateWithPollinations } from './api/lib/pollinations.js';
import { mockGradientImages } from './api/lib/mock.js';
import { parseGenerateRequest } from './api/lib/image-utils.js';

/** 本地开发时模拟 /api 路由 */
function aiDevApiPlugin(mode) {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    name: 'ai-dev-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url?.split('?')[0];

        if (url === '/api/ai-status') {
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(buildAiStatus(env)));
          return;
        }

        if (url === '/api/generate-image' && req.method === 'POST') {
          let body = '';
          req.on('data', c => { body += c; });
          req.on('end', async () => {
            res.setHeader('Content-Type', 'application/json');
            try {
              const parsed = JSON.parse(body || '{}');
              const providerInfo = resolveAiProvider(env);

              if (!providerInfo.available) {
                res.statusCode = 503;
                res.end(JSON.stringify({
                  error: 'AI 服务未配置',
                  hint: '设置 OPENAI_API_KEY，或移除 AI_DISABLED 以启用免费 Pollinations',
                }));
                return;
              }

              let request;
              try {
                request = parseGenerateRequest(parsed);
              } catch (e) {
                res.statusCode = 400;
                res.end(JSON.stringify({ error: e.message }));
                return;
              }

              if (providerInfo.provider === 'openai') {
                const mod = await import('./api/generate-image.js');
                await mod.default(req, res);
                return;
              }

              if (providerInfo.provider === 'mock') {
                res.statusCode = 200;
                res.end(JSON.stringify({
                  images: mockGradientImages(request.count),
                  size: request.size,
                  provider: 'mock',
                  mock: true,
                }));
                return;
              }

              const result = await generateWithPollinations(request);
              res.statusCode = 200;
              res.end(JSON.stringify(result));
            } catch (e) {
              res.statusCode = 502;
              res.end(JSON.stringify({ error: e.message || '生成失败，请稍后重试' }));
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
