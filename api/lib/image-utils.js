export const DALL_E_SIZES = new Set(['1024x1024', '1024x1792', '1792x1024']);

export function pickSize(width, height) {
  if (width > height * 1.2) return '1792x1024';
  if (height > width * 1.2) return '1024x1792';
  return '1024x1024';
}

export function parseDimensions(size) {
  const [width, height] = size.split('x').map(Number);
  return { width, height };
}

export function styleHintZh(style) {
  return style === 'natural' ? '，自然写实风格' : '，鲜明插画风格';
}

export function styleHintEn(style) {
  return style === 'natural'
    ? ', photorealistic, natural lighting, high quality'
    : ', vivid illustration, bold colors, artistic';
}

export function parseGenerateRequest(body) {
  const prompt = String(body.prompt || '').trim();
  if (!prompt || prompt.length > 1000) {
    throw new Error('描述不能为空且不超过 1000 字');
  }

  return {
    prompt,
    count: Math.min(4, Math.max(1, Number(body.count) || 1)),
    style: body.style === 'natural' ? 'natural' : 'vivid',
    size: DALL_E_SIZES.has(body.size)
      ? body.size
      : pickSize(Number(body.width) || 1080, Number(body.height) || 1080),
  };
}

export function readBody(req) {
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
