import { buildAiStatus } from './lib/ai-config.js';

/** GET /api/ai-status — 检查 AI 服务是否可用（不暴露 Key） */
export default function handler(req, res) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  res.status(200).json(buildAiStatus(process.env));
}
