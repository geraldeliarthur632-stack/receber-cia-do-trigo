import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type {Request, Response, NextFunction} from 'express';
import {createServer as createViteServer} from 'vite';

interface FirebaseAppletConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig {
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf8');
  return JSON.parse(raw) as FirebaseAppletConfig;
}

const firebaseConfig = loadFirebaseConfig();
const PORT = Number(process.env.PORT) || 3000;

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

type FirestoreFieldValue =
  | {stringValue: string}
  | {integerValue: string}
  | {doubleValue: number}
  | {booleanValue: boolean}
  | {nullValue: null}
  | {arrayValue: {values?: FirestoreFieldValue[]}}
  | {mapValue: {fields: Record<string, FirestoreFieldValue>}};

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

function fromFirestoreValue(val: Record<string, unknown> | undefined): unknown {
  if (!val) return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('nullValue' in val) return null;
  if ('timestampValue' in val) return val.timestampValue;
  if ('arrayValue' in val) {
    const arr = val.arrayValue as {values?: Array<Record<string, unknown>>};
    return (arr.values ?? []).map((v) => fromFirestoreValue(v));
  }
  if ('mapValue' in val) {
    const map = val.mapValue as {fields?: Record<string, Record<string, unknown>>};
    const obj: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(map.fields ?? {})) {
      obj[k] = fromFirestoreValue(v);
    }
    return obj;
  }
  return undefined;
}

function parseFirestoreDocFields(
  fields: Record<string, Record<string, unknown>> | undefined
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!fields) return out;
  for (const [k, v] of Object.entries(fields)) {
    out[k] = fromFirestoreValue(v);
  }
  return out;
}

function timingSafeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function isWebhookAuthorized(req: Request): boolean {
  const configuredToken = (process.env.APP_WEBHOOK_TOKEN ?? '').trim();
  if (!configuredToken) return true;

  const headerToken =
    typeof req.headers['x-webhook-token'] === 'string'
      ? req.headers['x-webhook-token'].trim()
      : '';
  const queryToken = typeof req.query.token === 'string' ? req.query.token.trim() : '';
  const provided = headerToken || queryToken;
  if (!provided) return false;
  return timingSafeEquals(provided, configuredToken);
}

interface NormalizedOrderResult {
  orderId: string;
  orderNumber: number;
  fields: Record<string, FirestoreFieldValue>;
}

function normalizeWebhookOrder(body: unknown): {
  error?: string;
  order?: NormalizedOrderResult;
} {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {error: 'Payload JSON inválido. Envie um objeto com os dados do pedido.'};
  }

  const raw = body as Record<string, unknown>;
  const deliveryModeRaw = typeof raw.deliveryMode === 'string' ? raw.deliveryMode.trim().toLowerCase() : '';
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

async function fetchStoreSettingsFromFirestore(): Promise<Record<string, unknown>> {
  const url = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/storeSettings/main?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
  const defaults = {
    acceptingOrders: true,
    manualStatusOverride: 'auto',
    deliveryFee: null,
    minOrderValue: 15,
    estimatedTimeText: '60–90 minutos',
    dailyNotice: '',
  };

  try {
    const res = await fetch(url);
    if (!res.ok) return defaults;
    const data = (await res.json()) as {
      fields?: Record<string, Record<string, unknown>>;
    };
    const parsed = parseFirestoreDocFields(data.fields);
    return {
      ...defaults,
      ...parsed,
    };
  } catch {
    return defaults;
  }
}

async function fetchMenuOverridesFromFirestore(): Promise<Record<string, unknown>> {
  const url = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents:runQuery?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        structuredQuery: {
          from: [{collectionId: 'menuOverrides'}],
          limit: 500,
        },
      }),
    });
    if (!res.ok) return {};
    const rows = (await res.json()) as Array<{
      document?: {
        name: string;
        fields?: Record<string, Record<string, unknown>>;
      };
    }>;
    const overrides: Record<string, unknown> = {};
    for (const row of rows ?? []) {
      const doc = row.document;
      if (!doc?.name) continue;
      const id = doc.name.split('/').pop() ?? '';
      if (id) {
        overrides[id] = parseFirestoreDocFields(doc.fields);
      }
    }
    return overrides;
  } catch {
    return {};
  }
}

function publicApiCors(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Webhook-Token, Authorization');
  res.setHeader('Access-Control-Max-Age', '86400');
  if (_req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  app.use('/api', publicApiCors);
  app.use(express.json({limit: '256kb'}));
  app.use(express.text({type: 'text/plain', limit: '256kb'}));
  app.use('/api', (req, _res, next) => {
    if (typeof req.body === 'string' && req.body.trim().startsWith('{')) {
      try {
        req.body = JSON.parse(req.body) as unknown;
      } catch {
        // Leave as string so validation returns a clear 400 error
      }
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'cia-do-trigo-receber-pedidos',
      timestamp: new Date().toISOString(),
    });
  });

  const handleWebhookInfo = (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'Central de Recebimento de Pedidos - Cia do Trigo',
      sourceApp: 'https://github.com/geraldeliarthur632-stack/Cia-do-Trigo',
      webhookPath: '/api/orders/webhook',
      method: 'POST',
      tokenRequired: Boolean((process.env.APP_WEBHOOK_TOKEN ?? '').trim()),
    });
  };

  app.get('/api/orders/webhook', handleWebhookInfo);
  app.get('/api/webhook/orders', handleWebhookInfo);

  const handleIncomingOrderWebhook = async (req: Request, res: Response) => {
    if (!isWebhookAuthorized(req)) {
      res.status(401).json({
        ok: false,
        error: 'Token de integração inválido ou ausente.',
      });
      return;
    }

    const {error, order} = normalizeWebhookOrder(req.body);
    if (error || !order) {
      res.status(400).json({
        ok: false,
        error: error ?? 'Pedido inválido.',
      });
      return;
    }

    try {
      await writeOrderToFirestore(order);
      res.status(201).json({
        ok: true,
        orderId: order.orderId,
        orderNumber: order.orderNumber,
        status: 'novo',
        channel: 'app',
      });
    } catch (err) {
      console.error('Erro ao gravar pedido do webhook no Firestore:', err);
      res.status(502).json({
        ok: false,
        error: 'Falha ao registrar o pedido no banco de dados.',
      });
    }
  };

  app.post('/api/orders/webhook', handleIncomingOrderWebhook);
  app.post('/api/webhook/orders', handleIncomingOrderWebhook);

  app.get('/api/store-status', async (_req, res) => {
    const settings = await fetchStoreSettingsFromFirestore();
    res.json({
      ok: true,
      settings,
    });
  });

  app.get('/api/catalog', async (_req, res) => {
    const overrides = await fetchMenuOverridesFromFirestore();
    res.json({
      ok: true,
      overrides,
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Cia do Trigo - Receber Pedidos rodando em http://0.0.0.0:${PORT}`);
  });
}

void startServer();
