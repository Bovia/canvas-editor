import { resolveAiProvider } from './lib/ai-config.js';
import { generateWithOpenAI } from './lib/openai.js';
import { generateWithPollinations } from './lib/pollinations.js';
import { mockGradientImages } from './lib/mock.js';
import { parseGenerateRequest, readBody } from './lib/image-utils.js';

/** POST /api/generate-image — 服务端代理（OpenAI / Pollinations / mock） */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const providerInfo = resolveAiProvider(process.env);
  if (!providerInfo.available) {
    res.status(503).json({
      error: 'AI 服务未配置',
      hint: '设置 OPENAI_API_KEY，或移除 AI_DISABLED 以启用免费 Pollinations',
    });
    return;
  }

  let body;
  try {
    body = await readBody(req);
  } catch {
    res.status(400).json({ error: '无效的 JSON 请求体' });
    return;
  }

  let request;
  try {
    request = parseGenerateRequest(body);
  } catch (e) {
    res.status(400).json({ error: e.message });
    return;
  }

  try {
    let result;

    if (providerInfo.provider === 'openai') {
      result = await generateWithOpenAI(request, process.env.OPENAI_API_KEY);
    } else if (providerInfo.provider === 'pollinations') {
      result = await generateWithPollinations(request);
    } else {
      result = {
        images: mockGradientImages(request.count),
        size: request.size,
        provider: 'mock',
        mock: true,
      };
    }

    res.status(200).json(result);
  } catch (e) {
    res.status(e.status || 502).json({ error: e.message || '生成失败，请稍后重试' });
  }
}
