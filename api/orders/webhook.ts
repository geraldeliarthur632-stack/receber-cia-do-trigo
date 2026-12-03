import crypto from 'node:crypto';
import fs from 'node:fs';
import type {IncomingMessage, ServerResponse} from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

interface FirebaseAppletConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
}

type FirestoreFieldValue =
  | {stringValue: string}
  | {integerValue: string}
  | {doubleValue: number}
  | {booleanValue: boolean}
  | {nullValue: null}
  | {arrayValue: {values?: FirestoreFieldValue[]}}
  | {mapValue: {fields: Record<string, FirestoreFieldValue>}};

interface NormalizedOrderResult {
  orderId: string;
  orderNumber: number;
  fields: Record<string, FirestoreFieldValue>;
}

function loadFirebaseConfig(): FirebaseAppletConfig {
  const dir = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(dir, '../firebase-applet-config.json'),
    path.resolve(dir, '../../firebase-applet-config.json'),
  ];
  for (const filePath of candidates) {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8')) as FirebaseAppletConfig;
    }
  }
  throw new Error('firebase-applet-config.json not found');
}

function sanitizeStr(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeId(value: unknown, fallback = 'item-avulso'): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned || fallback;
}

function generateOrderNumber(): number {
  const now = new Date();
  const base =
    (now.getHours() * 100 + now.getMinutes()) * 10 + (Math.floor(Math.random() * 9) + 1);
  return Math.max(100, Math.min(99999999, base));
}

function toFirestoreValue(val: unknown): FirestoreFieldValue {
  if (val === null || val === undefined) {
    return {nullValue: null};
  }
  if (typeof val === 'string') {
    return {stringValue: val};
  }
  if (typeof val === 'boolean') {
    return {booleanValue: val};
  }
  if (typeof val === 'number') {
    if (Number.isInteger(val)) {
      return {integerValue: String(val)};
    }
    return {doubleValue: val};
  }
  if (Array.isArray(val)) {
    return {
      arrayValue: {
        values: val.map((item) => toFirestoreValue(item)),
      },
    };
  }
  if (typeof val === 'object') {
    const fields: Record<string, FirestoreFieldValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return {mapValue: {fields}};
  }
  return {stringValue: String(val)};
}

function timingSafeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function isWebhookAuthorized(req: IncomingMessage): boolean {
  const configuredToken = (process.env.APP_WEBHOOK_TOKEN ?? '').trim();
  if (!configuredToken) return true;

  const headerVal = req.headers['x-webhook-token'];
  const headerToken = typeof headerVal === 'string' ? headerVal.trim() : '';
  let queryToken = '';
  try {
    const reqUrl = new URL(req.url ?? '/', 'http://localhost');
    queryToken = (reqUrl.searchParams.get('token') ?? '').trim();
  } catch {
    queryToken = '';
  }
  const provided = headerToken || queryToken;
  if (!provided) return false;
  return timingSafeEquals(provided, configuredToken);
}

function normalizeWebhookOrder(body: unknown): {
  error?: string;
  order?: NormalizedOrderResult;
} {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {error: 'Payload JSON inválido. Envie um objeto com os dados do pedido.'};
  }

  const raw = body as Record<string, unknown>;
  const deliveryModeRaw =
    typeof raw.deliveryMode === 'string' ? raw.deliveryMode.trim().toLowerCase() : '';
  const deliveryMode: 'delivery' | 'retirada' | null =
    deliveryModeRaw === 'delivery'
      ? 'delivery'
      : deliveryModeRaw === 'retirada' || deliveryModeRaw === 'pickup' || deliveryModeRaw === 'balcao'
        ? 'retirada'
        : null;
  if (!deliveryMode) {
    return {error: "Campo 'deliveryMode' deve ser 'delivery' ou 'retirada'."};
  }

  const customerObj =
    raw.customer && typeof raw.customer === 'object' && !Array.isArray(raw.customer)
      ? (raw.customer as Record<string, unknown>)
      : {};
  const customerName =
    sanitizeStr(customerObj.name ?? raw.customerName, 120) ||
    (deliveryMode === 'retirada' ? 'Cliente' : '');
  if (!customerName) {
    return {error: 'Nome do cliente é obrigatório.'};
  }
  const customerPhone = sanitizeStr(customerObj.phone ?? raw.customerPhone, 32);

  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  if (rawItems.length === 0) {
    return {error: 'O pedido deve conter pelo menos 1 item.'};
  }

  const normalizedItems: Array<Record<string, unknown>> = [];
  for (let i = 0; i < Math.min(rawItems.length, 40); i++) {
    const it = rawItems[i];
    if (!it || typeof it !== 'object' || Array.isArray(it)) continue;
    const item = it as Record<string, unknown>;
    const name = sanitizeStr(item.name, 160);
    if (!name) continue;

    const rawQty = Number(item.quantity);
    const quantity = Number.isFinite(rawQty) ? Math.max(1, Math.min(200, Math.round(rawQty))) : 1;

    const rawUnitPrice = Number(item.unitPrice);
    const unitPrice = Number.isFinite(rawUnitPrice)
      ? Math.max(0, Math.min(50000, Number(rawUnitPrice.toFixed(2))))
      : 0;

    const computedLineTotal = Number((unitPrice * quantity).toFixed(2));
    const rawLineTotal = Number(item.lineTotal);
    const lineTotal = Number.isFinite(rawLineTotal)
      ? Math.max(0, Math.min(100000, Number(rawLineTotal.toFixed(2))))
      : computedLineTotal;

    const variantLabel = sanitizeStr(item.variantLabel, 120);
    const notes = sanitizeStr(item.notes, 240);
    const selectedOptions = Array.isArray(item.selectedOptions)
      ? item.selectedOptions
          .slice(0, 20)
          .map((opt) => sanitizeStr(opt, 120))
          .filter(Boolean)
      : [];

    normalizedItems.push({
      itemId: sanitizeId(item.itemId, `app-item-${i + 1}`),
      name,
      ...(variantLabel ? {variantLabel} : {}),
      ...(selectedOptions.length > 0 ? {selectedOptions} : {}),
      ...(notes ? {notes} : {}),
      quantity,
      unitPrice,
      lineTotal,
    });
  }

  if (normalizedItems.length === 0) {
    return {error: 'Nenhum item válido encontrado no pedido.'};
  }

  const addressObj =
    deliveryMode === 'delivery' &&
    raw.address &&
    typeof raw.address === 'object' &&
    !Array.isArray(raw.address)
      ? (raw.address as Record<string, unknown>)
      : null;

  const address =
    deliveryMode === 'delivery'
      ? {
          street: sanitizeStr(addressObj?.street, 120) || 'Endereço não informado',
          number: sanitizeStr(addressObj?.number, 30) || 'S/N',
          neighborhood: sanitizeStr(addressObj?.neighborhood, 120) || 'Centro',
          ...(sanitizeStr(addressObj?.complement, 120)
            ? {complement: sanitizeStr(addressObj?.complement, 120)}
            : {}),
        }
      : null;

  const paymentObj =
    raw.payment && typeof raw.payment === 'object' && !Array.isArray(raw.payment)
      ? (raw.payment as Record<string, unknown>)
      : {};
  const rawPayCat = sanitizeStr(paymentObj.category ?? raw.paymentCategory, 40);
  const paymentCategory: 'Pix' | 'Cartão' | 'Dinheiro' =
    rawPayCat === 'Cartão' || rawPayCat === 'Dinheiro' || rawPayCat === 'Pix'
      ? rawPayCat
      : /cart/i.test(rawPayCat)
        ? 'Cartão'
        : /dinheiro/i.test(rawPayCat)
          ? 'Dinheiro'
          : 'Pix';
  const paymentMethod =
    sanitizeStr(paymentObj.method ?? raw.paymentMethod, 60) || paymentCategory;
  const changeFor =
    paymentCategory === 'Dinheiro'
      ? sanitizeStr(paymentObj.changeFor ?? raw.changeFor, 60)
      : '';

  const computedSubtotal = Number(
    normalizedItems.reduce((sum, it) => sum + Number(it.lineTotal), 0).toFixed(2)
  );
  const rawSubtotal = Number(raw.subtotal);
  const subtotal = Number.isFinite(rawSubtotal)
    ? Math.max(0, Math.min(100000, Number(rawSubtotal.toFixed(2))))
    : computedSubtotal;

  let deliveryFee: number | null = null;
  if (deliveryMode === 'delivery' && raw.deliveryFee !== null && raw.deliveryFee !== undefined) {
    const parsedFee = Number(raw.deliveryFee);
    if (Number.isFinite(parsedFee) && parsedFee >= 0) {
      deliveryFee = Math.min(500, Number(parsedFee.toFixed(2)));
    }
  }

  const computedTotal =
    deliveryMode === 'delivery' && deliveryFee !== null
      ? Number((subtotal + deliveryFee).toFixed(2))
      : subtotal;
  const rawTotal = Number(raw.total);
  const total = Number.isFinite(rawTotal)
    ? Math.max(0, Math.min(100000, Number(rawTotal.toFixed(2))))
    : computedTotal;

  const phoneDigits = customerPhone.replace(/\D/g, '');
  const customerUid = sanitizeId(
    raw.customerUid ?? (phoneDigits.length >= 8 ? `app-${phoneDigits}` : 'app-cia-do-trigo'),
    'app-cia-do-trigo'
  );

  const orderId = `app-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const orderNumber = generateOrderNumber();

  const docPayload: Record<string, unknown> = {
    orderNumber,
    customerUid,
    customerName,
    customerPhone,
    channel: 'app',
    deliveryMode,
    address,
    items: normalizedItems,
    paymentCategory,
    paymentMethod,
    ...(changeFor ? {changeFor} : {}),
    subtotal,
    deliveryFee,
    total,
    notes: sanitizeStr(raw.notes, 500),
    status: 'novo',
  };

  const fields: Record<string, FirestoreFieldValue> = {};
  for (const [k, v] of Object.entries(docPayload)) {
    if (v !== undefined) {
      fields[k] = toFirestoreValue(v);
    }
  }

  return {
    order: {
      orderId,
      orderNumber,
      fields,
    },
  };
}

async function writeOrderToFirestore(order: NormalizedOrderResult): Promise<void> {
  const firebaseConfig = loadFirebaseConfig();
  const baseDocPath = `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/orders/${order.orderId}`;
  const commitUrl = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents:commit?key=${encodeURIComponent(firebaseConfig.apiKey)}`;

  const response = await fetch(commitUrl, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      writes: [
        {
          update: {
            name: baseDocPath,
            fields: order.fields,
          },
          currentDocument: {
            exists: false,
          },
          updateTransforms: [
            {
              fieldPath: 'createdAt',
              setToServerValue: 'REQUEST_TIME',
            },
            {
              fieldPath: 'updatedAt',
              setToServerValue: 'REQUEST_TIME',
            },
          ],
        },
      ],
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Firestore commit error (${response.status}): ${errorText}`);
  }
}

async function readRequestBody(req: IncomingMessage): Promise<unknown> {
  const preParsed = (req as IncomingMessage & {body?: unknown}).body;
  if (preParsed !== undefined) {
    if (typeof preParsed === 'string') {
      try {
        return JSON.parse(preParsed) as unknown;
      } catch {
        return preParsed;
      }
    }
    return preParsed;
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
    totalBytes += buf.length;
    if (totalBytes > 256 * 1024) {
      throw new Error('Payload too large');
    }
    chunks.push(buf);
  }
  const rawText = Buffer.concat(chunks).toString('utf8').trim();
  if (!rawText) return null;
  try {
    return JSON.parse(rawText) as unknown;
  } catch {
    return rawText;
  }
}

function sendJson(res: ServerResponse, statusCode: number, data: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

function setCorsHeaders(res: ServerResponse): void {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Webhook-Token, Authorization');
  res.setHeader('Access-Control-Max-Age', '86400');
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  setCorsHeaders(res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method === 'GET') {
    sendJson(res, 200, {
      ok: true,
      service: 'Central de Recebimento de Pedidos - Cia do Trigo',
      sourceApp: 'https://github.com/geraldeliarthur632-stack/Cia-do-Trigo',
      webhookPath: '/api/orders/webhook',
      method: 'POST',
      tokenRequired: Boolean((process.env.APP_WEBHOOK_TOKEN ?? '').trim()),
    });
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, {ok: false, error: 'Método não permitido. Use POST.'});
    return;
  }

  try {
    if (!isWebhookAuthorized(req)) {
      sendJson(res, 401, {
        ok: false,
        error: 'Token de integração inválido ou ausente.',
      });
      return;
    }

    const body = await readRequestBody(req);
    const {error, order} = normalizeWebhookOrder(body);
    if (error || !order) {
      sendJson(res, 400, {
        ok: false,
        error: error ?? 'Pedido inválido.',
      });
      return;
    }

    await writeOrderToFirestore(order);
    sendJson(res, 201, {
      ok: true,
      orderId: order.orderId,
      orderNumber: order.orderNumber,
      status: 'novo',
      channel: 'app',
    });
  } catch (err) {
    console.error('Erro no webhook Vercel:', err);
    sendJson(res, 502, {
      ok: false,
      error: 'Falha ao registrar o pedido no banco de dados.',
    });
  }
}
