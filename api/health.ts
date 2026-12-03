import type {IncomingMessage, ServerResponse} from 'node:http';

function setCorsHeaders(res: ServerResponse): void {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Webhook-Token, Authorization');
  res.setHeader('Access-Control-Max-Age', '86400');
}

export default function handler(req: IncomingMessage, res: ServerResponse): void {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(
    JSON.stringify({
      ok: true,
      service: 'cia-do-trigo-receber-pedidos',
      timestamp: new Date().toISOString(),
    })
  );
}
