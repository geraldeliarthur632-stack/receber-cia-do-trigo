import fs from 'node:fs';
import type {IncomingMessage, ServerResponse} from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

interface FirebaseAppletConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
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

function computeIsStoreOpenBySchedule(): boolean {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Sao_Paulo',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const parts = formatter.formatToParts(new Date());
    const weekday = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon';
    const hourRaw = Number(parts.find((p) => p.type === 'hour')?.value ?? '12');
    const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
    if (weekday === 'Sun') return false;
    const hour = hourRaw === 24 ? 0 : hourRaw;
    const mins = hour * 60 + minute;
    return (mins >= 420 && mins < 690) || (mins >= 760 && mins < 1080);
  } catch {
    return true;
  }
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

  const defaults = {
    acceptingOrders: true,
    manualStatusOverride: 'auto',
    deliveryFee: null as number | null,
    minOrderValue: 20,
    estimatedTimeText: '90–120 minutos',
    dailyNotice: '',
  };

  let settings: Record<string, unknown> = {...defaults};
  try {
    const firebaseConfig = loadFirebaseConfig();
    const url = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/storeSettings/main?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
    const response = await fetch(url);
    if (response.ok) {
      const data = (await response.json()) as {
        fields?: Record<string, Record<string, unknown>>;
      };
      settings = {
        ...defaults,
        ...parseFirestoreDocFields(data.fields),
      };
    }
  } catch {
    // Fallback to defaults if Firestore is unreachable
  }

  const override = settings.manualStatusOverride;
  const isOpen =
    override === 'open'
      ? true
      : override === 'closed'
        ? false
        : computeIsStoreOpenBySchedule();

  const enrichedSettings = {
    ...settings,
    isOpen,
  };

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.end(
    JSON.stringify({
      ok: true,
      ...enrichedSettings,
      settings: enrichedSettings,
    })
  );
}
