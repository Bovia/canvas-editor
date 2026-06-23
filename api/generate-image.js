const DALL_E_SIZES = new Set(['1024x1024', '1024x1792', '1792x1024']);

function pickSize(width, height) {
  if (width > height * 1.2) return '1792x1024';
  if (height > width * 1.2) return '1024x1792';
  return '1024x1024';
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => { data += chunk; });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

/** POST /api/generate-image — OpenAI DALL·E 代理，Key 仅存服务端 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    res.status(503).json({
      error: 'AI 服务未配置',
      hint: '请在 Vercel 项目环境变量中设置 OPENAI_API_KEY',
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

  const prompt = String(body.prompt || '').trim();
  if (!prompt || prompt.length > 1000) {
    res.status(400).json({ error: '描述不能为空且不超过 1000 字' });
    return;
  }

  const count = Math.min(4, Math.max(1, Number(body.count) || 1));
  const style = body.style === 'natural' ? 'natural' : 'vivid';
  const size = DALL_E_SIZES.has(body.size)
    ? body.size
    : pickSize(Number(body.width) || 1080, Number(body.height) || 1080);

  const styleHint = style === 'natural'
    ? '，自然写实风格'
    : '，鲜明插画风格';

  try {
    const images = [];

    for (let i = 0; i < count; i += 1) {
      const response = await fetch('https://api.openai.com/v1/images/generations', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'dall-e-3',
          prompt: prompt + styleHint,
          n: 1,
          size,
          response_format: 'b64_json',
          quality: 'standard',
        }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        const msg = err.error?.message || `OpenAI API 错误 (${response.status})`;
        res.status(response.status >= 500 ? 502 : 400).json({ error: msg });
        return;
      }

      const data = await response.json();
      const b64 = data.data?.[0]?.b64_json;
      if (b64) {
        images.push({ dataUrl: `data:image/png;base64,${b64}` });
      }
    }

    if (!images.length) {
      res.status(502).json({ error: '未收到生成结果，请重试' });
      return;
    }

    res.status(200).json({ images, size });
  } catch (e) {
    res.status(502).json({ error: e.message || '生成失败，请稍后重试' });
  }
}
