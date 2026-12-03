import {MENU_ITEMS} from '../data/menuData';
import {STORE_CONFIG} from '../data/storeConfig';
import {
  CartItem,
  CatalogRepository,
  MenuItem,
  OrderCheckoutData,
  OrderWebhookPayload,
  SavedCustomerProfile,
  StoreConfig,
} from '../types/store';

const CUSTOMER_PROFILE_STORAGE_KEY = 'cia_do_trigo_customer_profile_v1';

export function loadSavedCustomerProfile(): SavedCustomerProfile | null {
  try {
    const raw = window.localStorage.getItem(CUSTOMER_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedCustomerProfile>;
    return {
      customerName: parsed.customerName ?? '',
      customerPhone: parsed.customerPhone ?? '',
      street: parsed.street ?? '',
      number: parsed.number ?? '',
      neighborhood: parsed.neighborhood ?? '',
      complement: parsed.complement ?? '',
    };
  } catch {
    return null;
  }
}

export function saveCustomerProfile(profile: SavedCustomerProfile): void {
  try {
    window.localStorage.setItem(CUSTOMER_PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export function buildOrderWebhookPayload(
  items: CartItem[],
  checkout: OrderCheckoutData,
  subtotal: number,
  deliveryFee: number | null
): OrderWebhookPayload {
  const isDelivery = checkout.deliveryMode === 'delivery';
  const total = isDelivery && deliveryFee !== null ? subtotal + deliveryFee : subtotal;

  return {
    createdAt: new Date().toISOString(),
    storeName: STORE_CONFIG.companyName,
    deliveryMode: checkout.deliveryMode,
    customer: {
      name: checkout.customerName.trim(),
      phone: checkout.customerPhone.trim(),
    },
    address: isDelivery
      ? {
          street: checkout.street.trim(),
          number: checkout.number.trim(),
          neighborhood: checkout.neighborhood.trim(),
          complement: checkout.complement.trim(),
        }
      : null,
    items: items.map((item) => ({
      itemId: item.itemId,
      name: item.name,
      ...(item.variantLabel ? {variantLabel: item.variantLabel} : {}),
      ...(item.selectedOptions?.length ? {selectedOptions: item.selectedOptions} : {}),
      ...(item.itemNotes ? {notes: item.itemNotes} : {}),
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      lineTotal: Number((item.unitPrice * item.quantity).toFixed(2)),
    })),
    payment: {
      category: checkout.paymentCategory,
      method: checkout.paymentMethod || checkout.paymentCategory,
      ...(checkout.paymentCategory === 'Dinheiro' && checkout.changeFor.trim()
        ? {changeFor: checkout.changeFor.trim()}
        : {}),
    },
    subtotal: Number(subtotal.toFixed(2)),
    deliveryFee,
    total: Number(total.toFixed(2)),
    notes: checkout.notes.trim(),
  };
}

export async function sendOrderWebhookIfConfigured(payload: OrderWebhookPayload): Promise<void> {
  const webhookUrl = import.meta.env.VITE_ORDERS_WEBHOOK_URL as string | undefined;
  if (!webhookUrl || !webhookUrl.trim()) return;

  try {
    await fetch(webhookUrl.trim(), {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(payload),
      keepalive: true,
    });
  } catch {
    // Non-blocking fallback so WhatsApp checkout always succeeds
  }
}

export class StaticCatalogRepository implements CatalogRepository {
  async getStoreConfig(): Promise<StoreConfig> {
    return STORE_CONFIG;
  }

  async getMenuItems(): Promise<MenuItem[]> {
    return MENU_ITEMS;
  }
}

export const catalogRepository: CatalogRepository = new StaticCatalogRepository();

export function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function buildWhatsAppOrderMessage(
  items: CartItem[],
  checkout: OrderCheckoutData,
  subtotal: number,
  deliveryFee: number | null
): string {
  const lines = items.map((item) => {
    const details = [item.variantLabel, ...(item.selectedOptions ?? [])].filter(Boolean);
    const label = details.length > 0 ? `${item.name} (${details.join(' · ')})` : item.name;
    const baseLine = `- ${item.quantity}x ${label} — ${formatBRL(item.unitPrice * item.quantity)}`;
    return item.itemNotes ? `${baseLine}\n  Obs.: ${item.itemNotes}` : baseLine;
  });

  const isDelivery = checkout.deliveryMode === 'delivery';
  const total = isDelivery && deliveryFee !== null ? subtotal + deliveryFee : subtotal;

  const addressBlock = isDelivery
    ? [
        `${checkout.street}, nº ${checkout.number}`,
        `${checkout.neighborhood}${checkout.complement ? ` — ${checkout.complement}` : ''}`,
      ]
        .filter(Boolean)
        .join(', ')
    : 'Retirar no balcão (Av. Presidente Kennedy, 1480 - Centro, Palotina/PR)';

  const deliveryLabel = isDelivery ? 'Receber por delivery' : 'Retirar no balcão';
  const feeText = isDelivery
    ? deliveryFee !== null
      ? formatBRL(deliveryFee)
      : 'A confirmar conforme endereço'
    : 'Sem taxa (retirada)';

  const sections: string[] = [
    'Olá, Cia do Trigo! Gostaria de fazer um pedido.',
    '',
    'Pedido:',
    ...lines,
    '',
    `Subtotal: ${formatBRL(subtotal)}`,
    `Entrega: ${deliveryLabel}`,
    `Taxa de entrega: ${feeText}`,
  ];

  if (checkout.customerName.trim()) {
    sections.push(`Cliente: ${checkout.customerName.trim()}`);
  }
  if (checkout.customerPhone.trim()) {
    sections.push(`Telefone: ${checkout.customerPhone.trim()}`);
  }

  sections.push(`Endereço: ${addressBlock}`);

  const paymentSummary =
    checkout.paymentCategory === 'Dinheiro' && checkout.changeFor.trim()
      ? `Dinheiro (Troco para ${checkout.changeFor.trim()})`
      : checkout.paymentMethod || checkout.paymentCategory || 'A combinar';

  sections.push(`Pagamento: ${paymentSummary}`);
  sections.push(`Observações: ${checkout.notes.trim() || 'Nenhuma'}`);
  sections.push('');
  sections.push(
    `Total: ${formatBRL(total)}${isDelivery && deliveryFee === null ? ' (+ taxa de entrega a confirmar)' : ''}`
  );

  return sections.join('\n');
}

export function buildWhatsAppUrl(phoneE164: string, message: string): string {
  return `https://wa.me/${phoneE164}?text=${encodeURIComponent(message)}`;
}

export function buildCateringWhatsAppUrl(phoneE164: string, selectedTopics: string[], details?: string): string {
  const topicsText =
    selectedTopics.length > 0 ? selectedTopics.join(', ') : 'Bolos, doces, salgadinhos ou kits';
  const msg = [
    'Olá, Cia do Trigo! Gostaria de solicitar uma encomenda.',
    '',
    `Itens de interesse: ${topicsText}`,
    details?.trim() ? `Detalhes: ${details.trim()}` : 'Por favor, gostaria de consultar opções, valores e prazos.',
  ].join('\n');
  return buildWhatsAppUrl(phoneE164, msg);
}

export interface StoreStatusInfo {
  isOpen: boolean;
  statusLabel: 'Aberto agora' | 'Fechado no momento';
  detailText: string;
}

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function getCurrentStoreStatus(config: StoreConfig, now: Date = new Date()): StoreStatusInfo {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(now);
  const weekdayStr = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon';
  const hourStr = parts.find((p) => p.type === 'hour')?.value ?? '12';
  const minuteStr = parts.find((p) => p.type === 'minute')?.value ?? '00';

  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };

  const dayIndex = weekdayMap[weekdayStr] ?? 1;
  const hour = Number(hourStr) === 24 ? 0 : Number(hourStr);
  const minute = Number(minuteStr);
  const currentMinutes = hour * 60 + minute;

  const todaySchedule = config.openingHours.find((d) => d.dayIndex === dayIndex);

  if (!todaySchedule || todaySchedule.periods.length === 0) {
    return {
      isOpen: false,
      statusLabel: 'Fechado no momento',
      detailText: 'Abre segunda-feira às 07:00',
    };
  }

  for (const period of todaySchedule.periods) {
    const start = timeToMinutes(period.open);
    const end = timeToMinutes(period.close);
    if (currentMinutes >= start && currentMinutes < end) {
      return {
        isOpen: true,
        statusLabel: 'Aberto agora',
        detailText: `Atendimento até ${period.close}`,
      };
    }
  }

  const nextPeriodToday = todaySchedule.periods.find((p) => timeToMinutes(p.open) > currentMinutes);
  if (nextPeriodToday) {
    return {
      isOpen: false,
      statusLabel: 'Fechado no momento',
      detailText: `Abre hoje às ${nextPeriodToday.open}`,
    };
  }

  const nextDayLabel = dayIndex === 6 ? 'segunda-feira' : 'amanhã';
  return {
    isOpen: false,
    statusLabel: 'Fechado no momento',
    detailText: `Abre ${nextDayLabel} às 07:00`,
  };
}
